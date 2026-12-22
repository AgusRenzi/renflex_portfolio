// Estadísticas del panel: función pura sobre los movimientos ya cargados.
import { round2 } from '../lib/money.js';

export const monthKey = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** Todos los meses "AAAA-MM" entre from y to, inclusive. */
export function monthRange(from, to) {
  const out = [];
  let [y, m] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

const emptyMonth = (month) => ({
  month,
  salesCount: 0,
  unitsSold: 0,
  salesUsd: 0,
  salesArs: 0,
  costUsd: 0,
  grossProfitUsd: 0,
  grossProfitArs: 0,
  expensesUsd: 0,
  expensesArs: 0,
  netProfitUsd: 0,
  netProfitArs: 0,
  purchasesUsd: 0,
  purchasesArs: 0,
  tradeInsUsd: 0, // canjes que se quedaron ustedes (aparte de lo comprado)
  tradeInsArs: 0,
  withdrawalsUsd: 0,
});

/**
 * @param {object} data
 * @param {string} data.from, data.to   meses "AAAA-MM"
 * @param {Array}  data.sales           ventas con items[{ productId, description, priceUsd, costUsd }]
 * @param {Array}  data.purchases       compras { date, kind, totalUsd, totalArs, givenToSupplier }
 * @param {Array}  data.expenses        gastos { date, category, amountUsd, amountArs }
 * @param {Array}  data.withdrawals     retiros { date, partnerId, amountUsd, amountArs }
 * @param {Array}  data.partners        socios { id, name, sharePct }
 * @param {Array}  data.stockUnits      unidades en stock { costUsd, listPriceUsd }
 */
export function computeStats({ from, to, sales = [], purchases = [], expenses = [], withdrawals = [], partners = [], stockUnits = [] }) {
  const months = monthRange(from, to);
  const byMonth = Object.fromEntries(months.map((m) => [m, emptyMonth(m)]));
  const inRange = (d) => byMonth[monthKey(d)];

  const products = {};
  const expenseCats = {};
  let itemsWithoutCost = 0;

  for (const s of sales) {
    const m = inRange(s.date);
    if (!m) continue;
    m.salesCount += 1;
    m.salesUsd += s.totalUsd;
    m.salesArs += s.totalArs;
    m.costUsd += s.costUsd;
    m.grossProfitUsd += s.profitUsd;
    m.grossProfitArs += s.profitArs;
    for (const it of s.items ?? []) {
      m.unitsSold += 1;
      if (it.costUsd == null) itemsWithoutCost += 1;
      const key = it.productId ?? `libre:${it.description}`;
      const p = (products[key] ??= { productId: it.productId ?? null, name: it.productName ?? it.description, unitsSold: 0, revenueUsd: 0, costUsd: 0, profitUsd: 0, byMonth: {} });
      const profit = it.priceUsd - (it.costUsd ?? 0);
      p.unitsSold += 1;
      p.revenueUsd += it.priceUsd;
      p.costUsd += it.costUsd ?? 0;
      p.profitUsd += profit;
      const pm = (p.byMonth[m.month] ??= { unitsSold: 0, revenueUsd: 0, profitUsd: 0 });
      pm.unitsSold += 1;
      pm.revenueUsd += it.priceUsd;
      pm.profitUsd += profit;
    }
  }

  // Comprado = solo lo que se les compra a proveedores. Los canjes van aparte,
  // y el que se quedó el proveedor no cuenta: fue un medio de pago al proveedor.
  for (const p of purchases) {
    const m = inRange(p.date);
    if (!m) continue;
    if (p.kind === 'TRADE_IN') {
      if (p.givenToSupplier) continue;
      m.tradeInsUsd += p.totalUsd;
      m.tradeInsArs += p.totalArs;
    } else {
      m.purchasesUsd += p.totalUsd;
      m.purchasesArs += p.totalArs;
    }
  }

  for (const e of expenses) {
    const m = inRange(e.date);
    if (!m) continue;
    m.expensesUsd += e.amountUsd;
    m.expensesArs += e.amountArs;
    const c = (expenseCats[e.category] ??= { category: e.category, amountUsd: 0, amountArs: 0, count: 0 });
    c.amountUsd += e.amountUsd;
    c.amountArs += e.amountArs;
    c.count += 1;
  }

  const withdrawnBy = {};
  for (const w of withdrawals) {
    const m = inRange(w.date);
    if (!m) continue;
    m.withdrawalsUsd += w.amountUsd;
    const pw = (withdrawnBy[w.partnerId] ??= { usd: 0, ars: 0 });
    pw.usd += w.amountUsd;
    pw.ars += w.amountArs;
  }

  const list = months.map((k) => {
    const m = byMonth[k];
    m.netProfitUsd = m.grossProfitUsd - m.expensesUsd;
    m.netProfitArs = m.grossProfitArs - m.expensesArs;
    for (const key of Object.keys(m)) if (typeof m[key] === 'number') m[key] = round2(m[key]);
    return m;
  });

  const sum = (key) => round2(list.reduce((n, m) => n + m[key], 0));
  const totals = Object.fromEntries(Object.keys(emptyMonth('')).filter((k) => k !== 'month').map((k) => [k, sum(k)]));
  const n = list.length || 1;
  const average = {
    salesUsd: round2(totals.salesUsd / n),
    netProfitUsd: round2(totals.netProfitUsd / n),
    netProfitArs: round2(totals.netProfitArs / n),
    unitsSold: round2(totals.unitsSold / n),
    marginPct: totals.salesUsd ? round2((totals.grossProfitUsd / totals.salesUsd) * 100) : 0,
  };

  const partnerShares = partners.map((p) => {
    const shareUsd = round2((totals.netProfitUsd * p.sharePct) / 100);
    const shareArs = round2((totals.netProfitArs * p.sharePct) / 100);
    const withdrawn = withdrawnBy[p.id] ?? { usd: 0, ars: 0 };
    return {
      id: p.id,
      name: p.name,
      sharePct: p.sharePct,
      shareUsd,
      shareArs,
      withdrawnUsd: round2(withdrawn.usd),
      withdrawnArs: round2(withdrawn.ars),
      balanceUsd: round2(shareUsd - withdrawn.usd),
      byMonth: list.map((m) => ({ month: m.month, usd: round2((m.netProfitUsd * p.sharePct) / 100), ars: round2((m.netProfitArs * p.sharePct) / 100) })),
    };
  });

  const stock = {
    units: stockUnits.length,
    investedUsd: round2(stockUnits.reduce((s, u) => s + (u.costUsd ?? 0), 0)),
    expectedRevenueUsd: round2(stockUnits.reduce((s, u) => s + (u.listPriceUsd ?? 0), 0)),
    unitsWithoutCost: stockUnits.filter((u) => u.costUsd == null).length,
  };
  stock.expectedProfitUsd = round2(stock.expectedRevenueUsd - stock.investedUsd);

  const productList = Object.values(products)
    .map((p) => ({
      ...p,
      revenueUsd: round2(p.revenueUsd),
      costUsd: round2(p.costUsd),
      profitUsd: round2(p.profitUsd),
      avgProfitUsd: round2(p.profitUsd / p.unitsSold),
      byMonth: months.map((k) => ({ month: k, ...(p.byMonth[k] ?? { unitsSold: 0, revenueUsd: 0, profitUsd: 0 }) })),
    }))
    .sort((a, b) => b.profitUsd - a.profitUsd);

  return {
    months: list,
    totals,
    average,
    expensesByCategory: Object.values(expenseCats)
      .map((c) => ({ ...c, amountUsd: round2(c.amountUsd), amountArs: round2(c.amountArs) }))
      .sort((a, b) => b.amountUsd - a.amountUsd),
    partners: partnerShares,
    products: productList,
    stock,
    itemsWithoutCost,
  };
}

/** Agrupa unidades iguales: mismo producto, mismo costo y mismo precio. */
export function groupUnits(units) {
  const groups = new Map();
  for (const u of units) {
    const price = u.listPriceUsd ?? u.product?.priceUsd ?? null;
    const key = `${u.productId}|${u.costUsd ?? 'x'}|${price ?? 'x'}`;
    const g = groups.get(key) ?? { key, productId: u.productId, product: u.product, costUsd: u.costUsd ?? null, listPriceUsd: price, unitIds: [], oldest: u.createdAt };
    g.unitIds.push(u.id);
    if (u.createdAt < g.oldest) g.oldest = u.createdAt;
    groups.set(key, g);
  }
  return [...groups.values()].map((g) => ({
    ...g,
    quantity: g.unitIds.length,
    expectedProfitUsd: g.costUsd != null && g.listPriceUsd != null ? round2(g.listPriceUsd - g.costUsd) : null,
  }));
}
