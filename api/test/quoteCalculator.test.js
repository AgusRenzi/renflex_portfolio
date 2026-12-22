import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateQuote, calculateTrade } from '../src/services/quoteCalculator.js';
import { quoteRules } from '../src/config/quoteRules.js';

const perfect = {
  batteryHealth: 95,
  repairs: 'none',
  cosmetic: 'perfect',
  hasBox: true,
  hasCharger: true,
  accessories: [],
};

test('equipo impecable: paga el precio base redondeado', () => {
  const r = calculateQuote({ basePriceUsd: 505, deviceType: 'IPHONE', answers: perfect }, quoteRules);
  assert.equal(r.estimateUsd, 500);
  assert.deepEqual(r.discounts, []);
});

test('batería por tramos', () => {
  const at = (batteryHealth) =>
    calculateQuote({ basePriceUsd: 1000, deviceType: 'IPHONE', answers: { ...perfect, batteryHealth } }, quoteRules).estimateUsd;
  assert.equal(at(90), 1000);
  assert.equal(at(89), 950);
  assert.equal(at(85), 950);
  assert.equal(at(80), 900);
  assert.equal(at(79), 800);
});

test('los descuentos se suman sobre el precio base', () => {
  const r = calculateQuote(
    { basePriceUsd: 1000, deviceType: 'IPHONE', answers: { ...perfect, batteryHealth: 84, cosmetic: 'minor', hasBox: false } },
    quoteRules,
  );
  // 10 % + 5 % + 3 % = 18 %
  assert.equal(r.estimateUsd, 820);
  assert.equal(r.discounts.length, 3);
});

test('el cargador no aplica a iPhone', () => {
  const r = calculateQuote({ basePriceUsd: 1000, deviceType: 'IPHONE', answers: { ...perfect, hasCharger: false } }, quoteRules);
  assert.equal(r.estimateUsd, 1000);
});

test('ciclos solo cuentan en Mac', () => {
  const mac = calculateQuote({ basePriceUsd: 1000, deviceType: 'MACBOOK', answers: { ...perfect, cycles: 700 } }, quoteRules);
  const ipad = calculateQuote({ basePriceUsd: 1000, deviceType: 'IPAD', answers: { ...perfect, cycles: 700 } }, quoteRules);
  assert.equal(mac.estimateUsd, 900);
  assert.equal(ipad.estimateUsd, 1000);
  const many = calculateQuote({ basePriceUsd: 1000, deviceType: 'MACBOOK', answers: { ...perfect, cycles: 5000 } }, quoteRules);
  assert.equal(many.estimateUsd, 850);
});

test('accesorios suman solo en el equipo que corresponde', () => {
  const ipad = calculateQuote(
    { basePriceUsd: 500, deviceType: 'IPAD', answers: { ...perfect, accessories: ['pencil', 'keyboard', 'controller'] } },
    quoteRules,
  );
  assert.equal(ipad.estimateUsd, 570);
  const ps = calculateQuote(
    { basePriceUsd: 300, deviceType: 'PLAYSTATION', answers: { repairs: 'none', cosmetic: 'perfect', hasBox: true, hasCharger: true, accessories: ['controller'] } },
    quoteRules,
  );
  assert.equal(ps.estimateUsd, 320);
});

test('la batería no se tiene en cuenta en PlayStation', () => {
  const r = calculateQuote({ basePriceUsd: 300, deviceType: 'PLAYSTATION', answers: { ...perfect, batteryHealth: 50 } }, quoteRules);
  assert.equal(r.estimateUsd, 300);
});

test('el descuento total tiene tope', () => {
  const r = calculateQuote(
    {
      basePriceUsd: 1000,
      deviceType: 'MACBOOK',
      answers: { batteryHealth: 50, cycles: 2000, repairs: 'several', cosmetic: 'major', hasBox: false, hasCharger: false },
    },
    quoteRules,
  );
  assert.equal(r.totalDiscountPct, quoteRules.maxTotalDiscount);
  assert.equal(r.estimateUsd, 400);
});

test('nunca baja del mínimo', () => {
  const r = calculateQuote({ basePriceUsd: 60, deviceType: 'IPHONE', answers: { ...perfect, repairs: 'several' } }, quoteRules);
  assert.equal(r.estimateUsd, quoteRules.minimumUsd);
});

test('las reglas se pueden reemplazar sin tocar la lógica', () => {
  const custom = { ...quoteRules, roundTo: 50, minimumUsd: 0 };
  const r = calculateQuote({ basePriceUsd: 1049, deviceType: 'IPHONE', answers: perfect }, custom);
  assert.equal(r.estimateUsd, 1000);
});

test('canje: diferencia a pagar o a favor', () => {
  assert.deepEqual(calculateTrade(400, 640), { differenceUsd: 240, toPay: true, amountUsd: 240 });
  assert.deepEqual(calculateTrade(700, 640), { differenceUsd: -60, toPay: false, amountUsd: 60 });
  assert.deepEqual(calculateTrade(640, 640), { differenceUsd: 0, toPay: false, amountUsd: 0 });
});
