import { prisma } from '../lib/prisma.js';
import { HttpError, notFound } from '../lib/httpError.js';
import { toBoth } from '../lib/money.js';
import { groupUnits } from './statsCalc.js';
import { recomputePurchase, recomputeSale } from './settlement.js';

/** Recalcula product.stock (unidades IN_STOCK) de los productos tocados. */
export async function recountStock(db, productIds) {
  for (const productId of new Set(productIds.filter(Boolean))) {
    const stock = await db.unit.count({ where: { productId, status: 'IN_STOCK' } });
    await db.product.update({ where: { id: productId }, data: { stock } });
  }
}

const productSelect = {
  id: true,
  name: true,
  capacity: true,
  color: true,
  condition: true,
  batteryHealth: true,
  priceUsd: true,
  imageUrl: true,
  active: true,
  category: { select: { id: true, name: true } },
};

/** Stock agrupado: mismo producto + mismo costo + mismo precio = una fila. */
export async function listStock() {
  const units = await prisma.unit.findMany({
    where: { status: 'IN_STOCK' },
    orderBy: { createdAt: 'asc' },
    include: { product: { select: productSelect }, purchase: { select: { id: true, date: true, supplier: true, kind: true } } },
  });
  const groups = groupUnits(units).map((g) => ({
    ...g,
    units: units
      .filter((u) => g.unitIds.includes(u.id))
      .map((u) => ({ id: u.id, serial: u.serial, note: u.note, createdAt: u.createdAt, purchase: u.purchase, costArs: u.costArs })),
  }));
  return groups.sort((a, b) => a.product.name.localeCompare(b.product.name) || (a.costUsd ?? 0) - (b.costUsd ?? 0));
}

export async function updateUnit(id, { cost, currency, rate, listPriceUsd, serial, note }) {
  const unit = await prisma.unit.findUnique({ where: { id } });
  if (!unit) throw notFound('Unidad');
  const data = { serial, note, listPriceUsd };
  if (cost === null) Object.assign(data, { costUsd: null, costArs: null });
  else if (cost !== undefined) {
    const c = toBoth(cost, currency, rate);
    Object.assign(data, { costUsd: c.usd, costArs: c.ars });
  }
  return prisma.$transaction(async (tx) => {
    const updated = await tx.unit.update({ where: { id }, data });
    // El costo en pesos real sale de los pagos de su compra (y cambia la ganancia si ya se vendió)
    if (unit.purchaseId) await recomputePurchase(tx, unit.purchaseId);
    else if (unit.status === 'SOLD') {
      const item = await tx.saleItem.findUnique({ where: { unitId: id } });
      if (item) await recomputeSale(tx, item.saleId);
    }
    return updated;
  });
}

/** Quita una unidad del stock (rota, perdida, devuelta al proveedor). */
export async function deleteUnit(id) {
  const unit = await prisma.unit.findUnique({ where: { id } });
  if (!unit) throw notFound('Unidad');
  if (unit.status === 'SOLD') throw new HttpError(409, 'Esa unidad ya se vendió: borrá la venta primero.');
  if (unit.status === 'GIVEN') throw new HttpError(409, 'Esa unidad se le dio a un proveedor: borrá ese pago primero.');
  await prisma.$transaction(async (tx) => {
    await tx.unit.delete({ where: { id } });
    await recomputePurchase(tx, unit.purchaseId);
    await recountStock(tx, [unit.productId]);
  });
}
