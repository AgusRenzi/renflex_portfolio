import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allocate, purchaseArs, purchaseDebt, saleArs, settlePayment } from '../src/services/settlement.js';

// Caso de ejemplo: iPhone 16 Pro vendido a USD 800 con un celu tomado a USD 300.
// El cliente paga los USD 500 restantes en pesos ($750.000, dólar 1.500) los miércoles.
// Al proveedor se le compró a USD 700: se le dio el celu (USD 300) y $620.000.
test('el caso del iPhone 16 Pro: $130.000 de ganancia, $65.000 cada uno', () => {
  const rate = 1500;
  const celu = { usd: 300, ars: 300 * rate }; // el equipo del canje

  // Pagos al proveedor (deuda en USD)
  const pagoCelu = { covers: 300, amountArs: celu.ars };
  const pagoPesos = settlePayment({ amount: 620000, currency: 'ARS', covers: 400 }, 'USD');
  assert.equal(pagoPesos.covers, 400);
  assert.equal(pagoPesos.rate, 1550); // la cotización que salió de ese pago
  const compra = purchaseArs({ currency: 'USD', rate, total: 700, payments: [pagoCelu, pagoPesos] });
  assert.equal(compra.remaining, 0);
  assert.equal(compra.totalArs, 450000 + 620000);

  // Cobros al cliente (saldo acordado en pesos)
  const cuotas = [300000, 300000, 150000].map((amount) => settlePayment({ amount, currency: 'ARS', rate }, 'ARS'));
  const venta = saleArs({ rate, tradeInUsd: 300, balanceCurrency: 'ARS', balanceAmount: 750000, payments: cuotas });
  assert.equal(venta.remaining, 0);

  const gananciaPesos = venta.revenueArs - compra.totalArs;
  assert.equal(gananciaPesos, 130000);
  assert.equal(gananciaPesos / 2, 65000);
  assert.equal(800 - 700, 100); // en dólares
});

test('con cuotas pendientes, lo que falta se estima a la cotización de la venta', () => {
  const rate = 1500;
  const unaCuota = [settlePayment({ amount: 300000, currency: 'ARS', rate }, 'ARS')];
  const v = saleArs({ rate, tradeInUsd: 300, balanceCurrency: 'ARS', balanceAmount: 750000, payments: unaCuota });
  assert.equal(v.collected, 300000);
  assert.equal(v.remaining, 450000);
  assert.equal(v.revenueArs, 450000 + 750000);
});

test('deuda en dólares pagada en dólares o en pesos a la cotización del día', () => {
  assert.deepEqual(settlePayment({ amount: 100, currency: 'USD', rate: 1500 }, 'USD'), { rate: 1500, covers: 100, amountUsd: 100, amountArs: 150000 });
  assert.equal(settlePayment({ amount: 160000, currency: 'ARS', rate: 1600 }, 'USD').covers, 100);
  assert.equal(settlePayment({ amount: 100, currency: 'USD', rate: 1600 }, 'ARS').covers, 160000);
});

test('sin pagos, la compra queda toda como deuda', () => {
  const c = purchaseArs({ currency: 'USD', rate: 1500, total: 700, payments: [] });
  assert.deepEqual(c, { paid: 0, remaining: 700, totalArs: 1050000 });
});

test('reparte el costo en pesos entre unidades según su costo en USD', () => {
  assert.deepEqual(allocate(300, [100, 200]), [100, 200]);
  assert.deepEqual(allocate(90, [null, null, null]), [30, 30, 30]);
});

// Mismo caso, pero al proveedor se le paga a medida que paga el cliente:
// saldo acordado $620.000, se le pasa cada cuota hasta cubrirlo.
test('saldo acordado con el proveedor, pagado junto con las cuotas del cliente', () => {
  const rate = 1500;
  const cuotasCliente = [300000, 300000, 150000];
  let debe = 620000;
  const pagos = [{ kind: 'DEVICE', covers: 0, amountArs: 300 * rate }];
  for (const c of cuotasCliente) {
    const alProveedor = Math.min(c, debe); // por defecto, la misma cuota hasta cubrir el saldo
    if (alProveedor > 0) pagos.push({ kind: 'MONEY', ...settlePayment({ amount: alProveedor, currency: 'ARS', rate }, 'ARS') });
    debe -= alProveedor;
    const parcial = purchaseArs({ currency: 'ARS', rate, total: 620000, payments: pagos });
    assert.equal(parcial.remaining, Math.max(0, debe));
  }
  assert.deepEqual(pagos.slice(1).map((p) => p.amountArs), [300000, 300000, 20000]);
  const compra = purchaseArs({ currency: 'ARS', rate, total: 620000, payments: pagos });
  assert.equal(compra.remaining, 0);

  const venta = saleArs({
    rate,
    tradeInUsd: 300,
    balanceCurrency: 'ARS',
    balanceAmount: 750000,
    payments: cuotasCliente.map((c) => ({ covers: c, amountArs: c })),
  });
  assert.equal(venta.revenueArs - compra.totalArs, 130000);

  const d = purchaseDebt({ currency: 'USD', debtCurrency: 'ARS', debtAmount: 620000, paidAmount: 600000, totalUsd: 700, rate });
  assert.deepEqual(d, { currency: 'ARS', total: 620000, paid: 600000, balance: 20000 });
});
