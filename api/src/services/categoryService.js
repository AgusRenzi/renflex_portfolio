import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/httpError.js';

export const slugify = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'categoria';

export function listCategories({ includeInactive = false } = {}) {
  return prisma.category.findMany({
    where: includeInactive ? {} : { active: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { products: { where: { active: true } } } } },
  });
}

async function uniqueSlug(name, exceptId) {
  const base = slugify(name);
  let slug = base;
  for (let i = 2; ; i += 1) {
    const found = await prisma.category.findUnique({ where: { slug } });
    if (!found || found.id === exceptId) return slug;
    slug = `${base}-${i}`;
  }
}

export async function createCategory({ name, sortOrder }) {
  const last = await prisma.category.aggregate({ _max: { sortOrder: true } });
  return prisma.category.create({
    data: { name, slug: await uniqueSlug(name), sortOrder: sortOrder ?? (last._max.sortOrder ?? 0) + 1 },
  });
}

export async function updateCategory(id, data) {
  const next = { ...data };
  if (data.name) next.slug = await uniqueSlug(data.name, id);
  return prisma.category.update({ where: { id }, data: next });
}

export async function deleteCategory(id) {
  const count = await prisma.product.count({ where: { categoryId: id } });
  if (count) throw new HttpError(409, `Tiene ${count} producto${count === 1 ? '' : 's'}. Movelos a otra categoría u ocultala.`);
  await prisma.category.delete({ where: { id } });
}
