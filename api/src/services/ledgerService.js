// Gastos y retiros de los socios: movimientos simples con su cotización.
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/httpError.js';
import { toBoth } from '../lib/money.js';

function withAmounts(data, current) {
  const { amount, ...rest } = data;
  const currency = data.currency ?? current?.currency;
  const rate = data.rate ?? current?.rate;
  // Si cambia el monto, la moneda o la cotización, se recalculan las dos monedas
  if (amount === undefined && data.currency === undefined && data.rate === undefined) return rest;
  const base = amount ?? (currency === 'USD' ? current.amountUsd : current.amountArs);
  const both = toBoth(base, currency, rate);
  return { ...rest, amountUsd: both.usd, amountArs: both.ars };
}

// ── Gastos ──────────────────────────────────────────────────
export function listExpenses({ from, to } = {}) {
  return prisma.expense.findMany({ where: { date: { gte: from, lte: to } }, orderBy: [{ date: 'desc' }, { id: 'desc' }] });
}

export async function expenseCategories() {
  const rows = await prisma.expense.groupBy({ by: ['category'], _count: true, orderBy: { _count: { category: 'desc' } } });
  const used = rows.map((r) => r.category);
  const suggested = ['Nafta', 'Publicidad', 'Envíos', 'Fundas y accesorios de regalo', 'Repuestos', 'Comisiones', 'Otros'];
  return [...new Set([...used, ...suggested])];
}

export const createExpense = (data) => prisma.expense.create({ data: withAmounts(data) });

export async function updateExpense(id, data) {
  const current = await prisma.expense.findUniqueOrThrow({ where: { id } });
  return prisma.expense.update({ where: { id }, data: withAmounts(data, current) });
}

export const deleteExpense = (id) => prisma.expense.delete({ where: { id } });

// ── Retiros ─────────────────────────────────────────────────
const partnerSelect = { partner: { select: { id: true, name: true } } };

async function checkPartner(partnerId) {
  if (!partnerId) return;
  const p = await prisma.user.findUnique({ where: { id: partnerId } });
  if (!p || p.role !== 'ADMIN') throw new HttpError(400, 'Revisá los datos enviados', { partnerId: 'Elegí uno de los socios' });
}

export function listWithdrawals({ from, to } = {}) {
  return prisma.withdrawal.findMany({ where: { date: { gte: from, lte: to } }, orderBy: [{ date: 'desc' }, { id: 'desc' }], include: partnerSelect });
}

export async function createWithdrawal(data) {
  await checkPartner(data.partnerId);
  return prisma.withdrawal.create({ data: withAmounts(data), include: partnerSelect });
}

export async function updateWithdrawal(id, data) {
  await checkPartner(data.partnerId);
  const current = await prisma.withdrawal.findUniqueOrThrow({ where: { id } });
  return prisma.withdrawal.update({ where: { id }, data: withAmounts(data, current), include: partnerSelect });
}

export const deleteWithdrawal = (id) => prisma.withdrawal.delete({ where: { id } });

export function listPartners() {
  return prisma.user.findMany({ where: { role: 'ADMIN', active: true }, select: { id: true, name: true, sharePct: true }, orderBy: { id: 'asc' } });
}
