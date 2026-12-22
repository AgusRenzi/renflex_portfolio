import { prisma } from '../lib/prisma.js';
import { computeStats, monthKey } from './statsCalc.js';
import { listPartners } from './ledgerService.js';
import { productLabel } from './productService.js';
import { purchaseDebt } from './settlement.js';

// Período: de "AAAA-MM" a "AAAA-MM". Por defecto, los últimos 6 meses.
export function resolveRange({ from, to } = {}) {
  const now = new Date();
  const end = to ?? monthKey(now);
  const start = from ?? monthKey(new Date(now.getFullYear(), now.getMonth() - 5, 1));
  const [fy, fm] = start.split('-').map(Number);
  const [ty, tm] = end.split('-').map(Number);
  return { from: start, to: end, fromDate: new Date(fy, fm - 1, 1), toDate: new Date(ty, tm, 0, 23, 59, 59, 999) };
}

export async function getStats(query) {
  const range = resolveRange(query);
  const date = { gte: range.fromDate, lte: range.toDate };
  const [sales, purchases, expenses, withdrawals, partners, stockUnits] = await Promise.all([
    prisma.sale.findMany({ where: { date }, include: { items: { include: { product: { select: { name: true, capacity: true, color: true } } } } } }),
    prisma.purchase.findMany({ where: { date }, include: { units: { select: { givenIn: { select: { id: true } } } } } }),
    prisma.expense.findMany({ where: { date } }),
    prisma.withdrawal.findMany({ where: { date } }),
    listPartners(),
    prisma.unit.findMany({ where: { status: 'IN_STOCK' }, select: { costUsd: true, listPriceUsd: true, product: { select: { priceUsd: true } } } }),
  ]);

  // Lo que falta cobrar y pagar hoy (de cualquier fecha), por moneda
  const [openSales, openPurchases] = await Promise.all([
    prisma.sale.findMany({ select: { balanceCurrency: true, balanceAmount: true, collectedAmount: true } }),
    prisma.purchase.findMany({ where: { kind: 'PURCHASE' }, select: { currency: true, rate: true, totalUsd: true, paidAmount: true, debtCurrency: true, debtAmount: true } }),
  ]);
  const pending = { toCollect: { USD: 0, ARS: 0 }, toPay: { USD: 0, ARS: 0 } };
  for (const s of openSales) pending.toCollect[s.balanceCurrency] += Math.max(0, s.balanceAmount - s.collectedAmount);
  for (const p of openPurchases) {
    const d = purchaseDebt(p);
    pending.toPay[d.currency] += d.balance;
  }
  for (const k of ['toCollect', 'toPay']) for (const c of ['USD', 'ARS']) pending[k][c] = Math.round(pending[k][c] * 100) / 100;

  return {
    range: { from: range.from, to: range.to },
    pending,
    ...computeStats({
      from: range.from,
      to: range.to,
      sales: sales.map((s) => ({ ...s, items: s.items.map((i) => ({ ...i, productName: i.product ? productLabel(i.product) : i.description })) })),
      // Canje que se le dio al proveedor: no es una compra, es un medio de pago
      purchases: purchases.map(({ units, ...p }) => ({ ...p, givenToSupplier: p.kind === 'TRADE_IN' && units.length > 0 && units.every((u) => u.givenIn) })),
      expenses,
      withdrawals,
      partners,
      stockUnits: stockUnits.map((u) => ({ costUsd: u.costUsd, listPriceUsd: u.listPriceUsd ?? u.product.priceUsd })),
    }),
  };
}
