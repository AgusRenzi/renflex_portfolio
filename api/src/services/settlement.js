// Cobros, pagos a proveedores y ganancia en pesos "de verdad".
//
// En dólares: ganancia = precio de venta − costo.
// En pesos: lo que entró (equipo recibido + cobros) − lo que salió para
// comprar esas unidades (equipos entregados + pagos al proveedor).
// Mientras falte cobrar o pagar, lo pendiente se estima con la cotización
// del día de la venta o de la compra.
import { round2, toBoth } from '../lib/money.js';

/**
 * Un pago en `currency` que cancela deuda en `target`.
 * Si las monedas difieren se puede indicar `covers` (cuánto cancela) y la
 * cotización sale de ahí: ej. $620.000 que cancelan USD 400 → 1.550.
 */
export function settlePayment({ amount, currency, rate, covers }, target) {
  let r = rate;
  let c;
  if (currency === target) c = amount;
  else if (covers > 0) {
    c = covers;
    r = currency === 'ARS' ? amount / covers : covers / amount; // pesos por dólar
  } else {
    if (!(r > 0)) throw new Error('Falta la cotización');
    c = target === 'USD' ? amount / r : amount * r;
  }
  if (!(r > 0)) r = rate;
  const both = toBoth(amount, currency, r);
  return { rate: round2(r), covers: round2(c), amountUsd: both.usd, amountArs: both.ars };
}

/** Total de una compra en su moneda (las unidades guardan el costo en USD). */
export const purchaseTotal = (p) => (p.currency === 'USD' ? round2(p.totalUsd) : round2(p.totalUsd * p.rate));

/**
 * Deuda con el proveedor: la del total de la compra (en su moneda) o, si se
 * acordó un saldo (ej. $620.000 en cuotas), ese saldo menos lo pagado.
 */
export function purchaseDebt(p) {
  const currency = p.debtCurrency ?? p.currency;
  const total = p.debtCurrency ? round2(p.debtAmount ?? 0) : purchaseTotal(p);
  return { currency, total, paid: round2(p.paidAmount), balance: Math.max(0, round2(total - p.paidAmount)) };
}

/** Pesos que costó una compra: lo pagado + lo que falta estimado a la cotización de la compra. */
export function purchaseArs({ currency, rate, total, payments }) {
  const covered = payments.reduce((s, p) => s + p.covers, 0);
  const paidArs = payments.reduce((s, p) => s + p.amountArs, 0);
  const remaining = round2(total - covered);
  const remainingArs = remaining > 0 ? (currency === 'USD' ? remaining * rate : remaining) : 0;
  return { paid: round2(covered), remaining: Math.max(0, remaining), totalArs: round2(paidArs + remainingArs) };
}

/** Pesos que entraron por una venta: equipo recibido + cobros + lo que falta cobrar (estimado). */
export function saleArs({ rate, tradeInUsd, balanceCurrency, balanceAmount, payments }) {
  const covered = payments.reduce((s, p) => s + p.covers, 0);
  const paidArs = payments.reduce((s, p) => s + p.amountArs, 0);
  const remaining = round2(balanceAmount - covered);
  const remainingArs = remaining > 0 ? (balanceCurrency === 'USD' ? remaining * rate : remaining) : 0;
  return { collected: round2(covered), remaining: Math.max(0, remaining), revenueArs: round2(tradeInUsd * rate + paidArs + remainingArs) };
}

/** Reparte un total entre unidades, proporcional a su costo en USD. */
export function allocate(total, weights) {
  const sum = weights.reduce((s, w) => s + (w ?? 0), 0);
  return weights.map((w) => (sum > 0 ? round2((total * (w ?? 0)) / sum) : round2(total / weights.length)));
}

// ── Recalcular en la base ──────────────────────────────────

/** Recalcula lo pagado y el costo en pesos de cada unidad de una compra. */
export async function recomputePurchase(db, purchaseId) {
  if (!purchaseId) return [];
  const p = await db.purchase.findUnique({ where: { id: purchaseId }, include: { units: true, payments: true } });
  if (!p) return [];
  const totalUsd = round2(p.units.reduce((s, u) => s + (u.costUsd ?? 0), 0));
  const total = purchaseTotal({ ...p, totalUsd });
  // El canje lo "pagó" el cliente con su equipo: su costo en pesos ya es fijo
  const res =
    p.kind === 'TRADE_IN'
      ? { paid: total, totalArs: round2(p.units.reduce((s, u) => s + (u.costArs ?? 0), 0)) }
      : p.debtCurrency
        ? // Saldo acordado: todos los pagos (plata y equipos) guardan cuánto cancelan en esa moneda
          purchaseArs({ currency: p.debtCurrency, rate: p.rate, total: p.debtAmount ?? 0, payments: p.payments })
        : purchaseArs({ currency: p.currency, rate: p.rate, total, payments: p.payments });
  if (p.kind !== 'TRADE_IN') {
    const shares = allocate(res.totalArs, p.units.map((u) => u.costUsd));
    for (const [i, u] of p.units.entries()) {
      if (u.costUsd != null) await db.unit.update({ where: { id: u.id }, data: { costArs: shares[i] } });
    }
  }
  await db.purchase.update({ where: { id: p.id }, data: { totalUsd, totalArs: res.totalArs, paidAmount: res.paid } });
  // Las ventas de esas unidades cambian su ganancia en pesos
  const saleIds = await db.saleItem.findMany({ where: { unitId: { in: p.units.map((u) => u.id) } }, select: { saleId: true } });
  for (const id of new Set(saleIds.map((s) => s.saleId))) await recomputeSale(db, id);
  return p.units.map((u) => u.productId);
}

/** Recalcula costo, cobrado y ganancia (USD y pesos) de una venta. */
export async function recomputeSale(db, saleId) {
  const s = await db.sale.findUnique({ where: { id: saleId }, include: { items: { include: { unit: true } }, payments: true } });
  if (!s) return;
  let costUsd = 0;
  let costArs = 0;
  for (const it of s.items) {
    const cUsd = it.unit ? it.unit.costUsd : it.costUsd;
    if (it.unit && cUsd !== it.costUsd) await db.saleItem.update({ where: { id: it.id }, data: { costUsd: cUsd } });
    costUsd += cUsd ?? 0;
    costArs += it.unit?.costArs ?? (cUsd ?? 0) * s.rate;
  }
  const r = saleArs({ rate: s.rate, tradeInUsd: s.tradeInUsd, balanceCurrency: s.balanceCurrency, balanceAmount: s.balanceAmount, payments: s.payments });
  await db.sale.update({
    where: { id: s.id },
    data: {
      costUsd: round2(costUsd),
      profitUsd: round2(s.totalUsd - costUsd),
      totalArs: r.revenueArs,
      profitArs: round2(r.revenueArs - costArs),
      collectedAmount: r.collected,
    },
  });
}
