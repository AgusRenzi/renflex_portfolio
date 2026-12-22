// Pagos y cobros: quién les debe a ustedes y a quién le deben ustedes, con el
// detalle de cada deuda (qué venta o qué compra la generó).
import { prisma } from '../lib/prisma.js';
import { round2 } from '../lib/money.js';
import { purchaseDebt } from './settlement.js';
import { unitsLabel } from './productService.js';

const addTo = (o, currency, n) => {
  o[currency] = round2(o[currency] + n);
};
const sortByOwed = (a, b) => b.owed.USD + b.owed.ARS / 1000 - (a.owed.USD + a.owed.ARS / 1000);

export async function getMoneyOverview() {
  // ── Me deben: ventas con saldo, agrupadas por cliente ──
  const sales = await prisma.sale.findMany({
    orderBy: [{ date: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      date: true,
      customerId: true,
      customerName: true,
      customerPhone: true,
      balanceCurrency: true,
      balanceAmount: true,
      collectedAmount: true,
      paymentPlan: true,
      items: { select: { description: true } },
      payments: { orderBy: { date: 'desc' }, take: 1, select: { date: true } },
    },
  });
  const customers = new Map();
  const toCollect = { USD: 0, ARS: 0 };
  for (const s of sales) {
    const balance = round2(s.balanceAmount - s.collectedAmount);
    if (balance <= 0.009) continue;
    const key = s.customerId ? `c:${s.customerId}` : `n:${(s.customerName ?? 'Sin nombre').toLowerCase()}`;
    const c = customers.get(key) ?? { key, customerId: s.customerId, name: s.customerName ?? 'Sin nombre', phone: s.customerPhone, owed: { USD: 0, ARS: 0 }, sales: [] };
    c.phone ||= s.customerPhone;
    addTo(c.owed, s.balanceCurrency, balance);
    addTo(toCollect, s.balanceCurrency, balance);
    c.sales.push({
      id: s.id,
      date: s.date,
      description: s.items.map((i) => i.description).join(', '),
      currency: s.balanceCurrency,
      agreed: s.balanceAmount,
      collected: s.collectedAmount,
      balance,
      plan: s.paymentPlan,
      lastPayment: s.payments[0]?.date ?? null,
    });
    customers.set(key, c);
  }

  // ── Debo: compras con saldo, agrupadas por proveedor, con la venta que las generó ──
  const purchases = await prisma.purchase.findMany({
    where: { kind: 'PURCHASE' },
    orderBy: [{ date: 'asc' }, { id: 'asc' }],
    include: {
      supplierRef: { select: { id: true, name: true, phone: true, note: true } },
      units: { select: { product: { select: { name: true, capacity: true, color: true } } } },
    },
  });
  const linked = await prisma.sale.findMany({
    where: { linkedPurchaseId: { in: purchases.map((p) => p.id) } },
    select: { id: true, date: true, linkedPurchaseId: true, customerName: true },
  });
  const saleOf = new Map(linked.map((s) => [s.linkedPurchaseId, s]));
  const suppliers = new Map();
  const toPay = { USD: 0, ARS: 0 };
  for (const p of purchases) {
    const d = purchaseDebt(p);
    if (d.balance <= 0.009) continue;
    const key = p.supplierId ? `s:${p.supplierId}` : `n:${(p.supplier ?? 'Sin proveedor').toLowerCase()}`;
    const s = suppliers.get(key) ?? {
      key,
      supplier: p.supplierRef ?? null, // null: proveedor escrito a mano (sin ficha)
      name: p.supplierRef?.name ?? p.supplier ?? 'Sin proveedor',
      phone: p.supplierRef?.phone ?? null,
      owed: { USD: 0, ARS: 0 },
      debts: [],
    };
    addTo(s.owed, d.currency, d.balance);
    addTo(toPay, d.currency, d.balance);
    const sale = saleOf.get(p.id);
    s.debts.push({
      purchaseId: p.id,
      date: p.date,
      description: unitsLabel(p.units.map((u) => u.product)) || 'Compra',
      sale: sale ? { id: sale.id, date: sale.date, customerName: sale.customerName } : null,
      currency: d.currency,
      total: d.total,
      paid: d.paid,
      balance: d.balance,
      plan: p.paymentPlan,
    });
    suppliers.set(key, s);
  }

  return {
    toCollect: { totals: toCollect, customers: [...customers.values()].sort(sortByOwed) },
    toPay: { totals: toPay, suppliers: [...suppliers.values()].sort(sortByOwed) },
  };
}
