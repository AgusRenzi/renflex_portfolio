import { prisma } from '../lib/prisma.js';
import { HttpError, notFound } from '../lib/httpError.js';

const order = [{ featured: 'desc' }, { createdAt: 'desc' }];
const withCategory = { category: { select: { id: true, name: true, slug: true } } };
const withSupplier = { ...withCategory, supplier: { select: { id: true, name: true } } };

// Un producto del proveedor no se tiene en la mano: está disponible mientras esté activo
export const isAvailable = (p) => p.fromSupplier || p.stock > 0;

/** Lo que ve el público: sin proveedor ni costo. */
export function toPublic(p) {
  const { supplierId, supplier, costUsd, fromSupplier, ...rest } = p;
  return fromSupplier ? { ...rest, stock: Math.max(1, rest.stock), stockLabel: 'Disponible' } : rest;
}

export function listProducts({ category, condition, featured } = {}) {
  return prisma.product.findMany({
    where: { active: true, category: category ? { slug: category, active: true } : { active: true }, condition, featured },
    orderBy: order,
    include: withCategory,
  });
}

export async function getProduct(id, { includeInactive = false } = {}) {
  const product = await prisma.product.findUnique({ where: { id }, include: withCategory });
  if (!product || (!product.active && !includeInactive)) throw notFound('Producto');
  return product;
}

export function listAllProducts({ includeInactive = false } = {}) {
  return prisma.product.findMany({
    where: includeInactive ? {} : { active: true },
    orderBy: [{ active: 'desc' }, ...order],
    include: withSupplier,
  });
}

export function createProduct(data) {
  return prisma.product.create({ data, include: withSupplier });
}

export function updateProduct(id, data) {
  return prisma.product.update({ where: { id }, data, include: withSupplier });
}

// Baja lógica: el producto queda en la base pero no se muestra
export function deactivateProduct(id) {
  return prisma.product.update({ where: { id }, data: { active: false }, include: withCategory });
}

// Borrado definitivo: solo si nunca tuvo unidades (compras o ventas)
export async function deleteProduct(id) {
  const units = await prisma.unit.count({ where: { productId: id } });
  if (units) throw new HttpError(409, 'Tiene compras o ventas registradas. Dalo de baja para ocultarlo.');
  return prisma.product.delete({ where: { id } });
}

export function productLabel(p) {
  return [p.name, p.capacity, p.color].filter(Boolean).join(' ');
}

/** Varias unidades: "3× Funda, iPhone 15 128 GB" */
export function unitsLabel(products) {
  const counts = new Map();
  for (const p of products) {
    const k = productLabel(p);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return [...counts].map(([k, n]) => (n > 1 ? `${n}× ${k}` : k)).join(', ');
}
