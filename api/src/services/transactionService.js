// Transacciones: todos los movimientos en una sola lista, como una planilla.
// flow: 'in' (entra plata o un equipo), 'out' (sale), 'none' (registro: una
// venta o una compra, que genera lo que se cobra o se paga después).
import { prisma } from '../lib/prisma.js';
import { productLabel, unitsLabel } from './productService.js';

export async function listTransactions({ from, to } = {}) {
  const date = { gte: from, lte: to };
  const [sales, salePays, purchases, purchasePays, expenses, withdrawals] = await Promise.all([
    prisma.sale.findMany({
      where: { date },
      include: { items: { select: { description: true } }, tradeIn: { include: { units: { include: { product: true } } } } },
    }),
    prisma.salePayment.findMany({ where: { date }, include: { sale: { select: { id: true, customerName: true, items: { select: { description: true } } } } } }),
    prisma.purchase.findMany({ where: { date, kind: 'PURCHASE' }, include: { units: { include: { product: true } } } }),
    prisma.purchasePayment.findMany({
      where: { date },
      include: { purchase: { select: { id: true, supplier: true } }, unit: { include: { product: true } } },
    }),
    prisma.expense.findMany({ where: { date } }),
    prisma.withdrawal.findMany({ where: { date }, include: { partner: { select: { name: true } } } }),
  ]);
  const linked = await prisma.sale.findMany({
    where: { linkedPurchaseId: { in: [...purchases.map((p) => p.id), ...purchasePays.map((p) => p.purchaseId)] } },
    select: { id: true, linkedPurchaseId: true, customerName: true },
  });
  const saleOfPurchase = new Map(linked.map((s) => [s.linkedPurchaseId, s]));
  const forSale = (purchaseId) => {
    const s = saleOfPurchase.get(purchaseId);
    return s ? ` · venta #${s.id} a ${s.customerName ?? 'sin nombre'}` : '';
  };

  const rows = [];
  const row = (r) => rows.push({ method: null, rate: null, ...r, at: r.createdAt?.getTime?.() ?? 0 });
  for (const s of sales) {
    row({
      key: `sale-${s.id}`, date: s.date, createdAt: s.createdAt, type: 'Venta', flow: 'none',
      detail: s.items.map((i) => i.description).join(', '), who: s.customerName ?? 'Sin nombre',
      currency: s.currency, amount: s.currency === 'USD' ? s.totalUsd : Math.round(s.totalUsd * s.rate), usd: s.totalUsd, ars: Math.round(s.totalUsd * s.rate), rate: s.rate,
      saleId: s.id,
    });
    if (s.tradeIn) {
      row({
        key: `trade-${s.id}`, date: s.date, createdAt: s.createdAt, type: 'Canje recibido', flow: 'in',
        detail: unitsLabel(s.tradeIn.units.map((u) => u.product)), who: s.customerName ?? 'Sin nombre',
        currency: 'USD', amount: s.tradeInUsd, usd: s.tradeInUsd, ars: Math.round(s.tradeInUsd * s.rate), rate: s.rate, saleId: s.id,
      });
    }
  }
  for (const p of salePays) {
    row({
      key: `cobro-${p.id}`, date: p.date, createdAt: p.createdAt, type: 'Cobro', flow: 'in',
      detail: `Venta #${p.sale.id} · ${p.sale.items.map((i) => i.description).join(', ')}`, who: p.sale.customerName ?? 'Sin nombre',
      currency: p.currency, amount: p.amount, usd: p.amountUsd, ars: p.amountArs, rate: p.rate, method: p.method, saleId: p.sale.id,
    });
  }
  for (const p of purchases) {
    row({
      key: `compra-${p.id}`, date: p.date, createdAt: p.createdAt, type: 'Compra', flow: 'none',
      detail: (unitsLabel(p.units.map((u) => u.product)) || 'Compra') + forSale(p.id), who: p.supplier ?? 'Sin proveedor',
      currency: p.currency, amount: p.currency === 'USD' ? p.totalUsd : Math.round(p.totalUsd * p.rate), usd: p.totalUsd, ars: p.totalArs, rate: p.rate,
      purchaseId: p.id, saleId: saleOfPurchase.get(p.id)?.id ?? null,
    });
  }
  for (const p of purchasePays) {
    const device = p.kind === 'DEVICE';
    row({
      key: `pago-${p.id}`, date: p.date, createdAt: p.createdAt, type: device ? 'Pago con equipo' : 'Pago a proveedor', flow: 'out',
      detail: (device && p.unit ? productLabel(p.unit.product) : `Compra #${p.purchase.id}`) + forSale(p.purchaseId), who: p.purchase.supplier ?? 'Sin proveedor',
      currency: p.currency, amount: p.amount, usd: p.amountUsd, ars: p.amountArs, rate: p.rate, method: p.note, purchaseId: p.purchaseId,
      saleId: saleOfPurchase.get(p.purchaseId)?.id ?? null,
    });
  }
  for (const e of expenses) {
    row({
      key: `gasto-${e.id}`, date: e.date, createdAt: e.createdAt, type: 'Gasto', flow: 'out',
      detail: [e.category, e.description].filter(Boolean).join(' · '), who: '',
      currency: e.currency, amount: e.amount, usd: e.amountUsd, ars: e.amountArs, rate: e.rate,
    });
  }
  for (const w of withdrawals) {
    row({
      key: `retiro-${w.id}`, date: w.date, createdAt: w.createdAt, type: 'Retiro', flow: 'out',
      detail: w.note ?? 'Retiro de ganancia', who: w.partner?.name ?? '',
      currency: w.currency, amount: w.amount, usd: w.amountUsd, ars: w.amountArs, rate: w.rate,
    });
  }
  // Más nuevas primero; el mismo día, en el orden en que se cargaron
  return rows
    .sort((a, b) => b.date - a.date || b.at - a.at)
    .map(({ at, createdAt, ...r }) => r);
}
