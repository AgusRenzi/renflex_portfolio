import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toBoth } from '../src/lib/money.js';
import { computeStats, groupUnits, monthRange } from '../src/services/statsCalc.js';
import { hashPassword, verifyPassword } from '../src/lib/auth.js';

test('conversión de monedas con la cotización del día', () => {
  assert.deepEqual(toBoth(100, 'USD', 1200), { usd: 100, ars: 120000 });
  assert.deepEqual(toBoth(150000, 'ARS', 1200), { usd: 125, ars: 150000 });
  assert.deepEqual(toBoth(1000, 'ARS', 3), { usd: 333.33, ars: 1000 });
  assert.throws(() => toBoth(10, 'USD', 0));
});

test('meses entre dos fechas, cruzando el año', () => {
  assert.deepEqual(monthRange('2026-11', '2027-02'), ['2026-11', '2026-12', '2027-01', '2027-02']);
  assert.deepEqual(monthRange('2026-10', '2026-10'), ['2026-10']);
});

test('agrupa unidades con mismo producto, costo y precio', () => {
  const p = { id: 1, name: 'iPhone 18 Pro', priceUsd: 1290 };
  const units = [
    { id: 1, productId: 1, product: p, costUsd: 1200, listPriceUsd: null, createdAt: new Date('2026-10-01') },
    { id: 2, productId: 1, product: p, costUsd: 1200, listPriceUsd: null, createdAt: new Date('2026-10-02') },
    { id: 3, productId: 1, product: p, costUsd: 1210, listPriceUsd: null, createdAt: new Date('2026-10-02') },
    { id: 4, productId: 1, product: p, costUsd: 1200, listPriceUsd: 1500, createdAt: new Date('2026-10-03') },
  ];
  const groups = groupUnits(units);
  assert.equal(groups.length, 3);
  const main = groups.find((g) => g.costUsd === 1200 && g.listPriceUsd === 1290);
  assert.equal(main.quantity, 2);
  assert.equal(main.expectedProfitUsd, 90);
});

test('estadísticas: ganancia del mes, gastos, socios y por producto', () => {
  const sale = (date, priceUsd, costUsd, rate, productId = 1) => ({
    date: new Date(date),
    totalUsd: priceUsd,
    totalArs: priceUsd * rate,
    costUsd,
    profitUsd: priceUsd - costUsd,
    profitArs: (priceUsd - costUsd) * rate,
    items: [{ productId, productName: `Producto ${productId}`, priceUsd, costUsd }],
  });
  const stats = computeStats({
    from: '2026-09',
    to: '2026-10',
    sales: [sale('2026-09-10', 1000, 900, 1200), sale('2026-10-05', 1300, 1230, 1300), sale('2026-10-20', 700, 620, 1300, 2), sale('2026-08-01', 999, 1, 1000)],
    purchases: [{ date: new Date('2026-10-01'), kind: 'PURCHASE', totalUsd: 2460, totalArs: 3198000 }],
    expenses: [{ date: new Date('2026-10-15'), category: 'Nafta', amountUsd: 30, amountArs: 39000 }],
    withdrawals: [{ date: new Date('2026-10-30'), partnerId: 1, amountUsd: 50, amountArs: 65000 }],
    partners: [
      { id: 1, name: 'Socio A', sharePct: 50 },
      { id: 2, name: 'Socio B', sharePct: 50 },
    ],
    stockUnits: [{ costUsd: 1200, listPriceUsd: 1290 }, { costUsd: null, listPriceUsd: 560 }],
  });

  const [sep, oct] = stats.months;
  assert.equal(sep.grossProfitUsd, 100);
  assert.equal(oct.grossProfitUsd, 150);
  assert.equal(oct.expensesUsd, 30);
  assert.equal(oct.netProfitUsd, 120);
  assert.equal(oct.netProfitArs, 195000 - 39000);
  assert.equal(stats.totals.netProfitUsd, 220); // agosto queda afuera del período
  assert.equal(stats.average.netProfitUsd, 110);

  const [socioA, socioB] = stats.partners;
  assert.equal(socioA.shareUsd, 110);
  assert.equal(socioA.balanceUsd, 60); // 110 − 50 retirados
  assert.equal(socioB.balanceUsd, 110);

  assert.equal(stats.products[0].productId, 1);
  assert.equal(stats.products[0].unitsSold, 2);
  assert.equal(stats.products[0].profitUsd, 170);
  assert.deepEqual(stats.expensesByCategory[0], { category: 'Nafta', amountUsd: 30, amountArs: 39000, count: 1 });
  assert.equal(stats.stock.investedUsd, 1200);
  assert.equal(stats.stock.unitsWithoutCost, 1);
});

test('contraseñas: se guardan cifradas y se verifican', async () => {
  const hash = await hashPassword('una-clave-larga');
  assert.match(hash, /^scrypt\$/);
  assert.equal(await verifyPassword('una-clave-larga', hash), true);
  assert.equal(await verifyPassword('otra-clave', hash), false);
  assert.equal(await verifyPassword('x', 'basura'), false);
});

test('estadísticas: comprado sin canjes; el canje que se quedó el proveedor no cuenta', () => {
  const s = computeStats({
    from: '2026-10',
    to: '2026-10',
    purchases: [
      { date: new Date('2026-10-02'), kind: 'PURCHASE', totalUsd: 620, totalArs: 1008000 }, // compra al proveedor (venta por proveedor)
      { date: new Date('2026-10-02'), kind: 'TRADE_IN', totalUsd: 300, totalArs: 472500, givenToSupplier: true }, // se lo quedó el proveedor
      { date: new Date('2026-10-05'), kind: 'TRADE_IN', totalUsd: 200, totalArs: 315000, givenToSupplier: false }, // se lo quedaron ustedes
    ],
  });
  assert.equal(s.totals.purchasesUsd, 620);
  assert.equal(s.totals.tradeInsUsd, 200);
  assert.equal(s.totals.tradeInsArs, 315000);
});
