import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quoteRulesSchema } from '../src/schemas/quoteRules.js';
import { quoteRules } from '../src/config/quoteRules.js';
import { calculateQuote } from '../src/services/quoteCalculator.js';

const clone = () => structuredClone(quoteRules);

test('las reglas por defecto pasan la validación del panel', () => {
  const r = quoteRulesSchema.safeParse(quoteRules);
  assert.equal(r.success, true, JSON.stringify(r.error?.issues));
});

test('los tramos se ordenan solos al guardar', () => {
  const rules = clone();
  rules.battery.tiers.reverse();
  rules.cycles.tiers.reverse();
  const parsed = quoteRulesSchema.parse(rules);
  assert.deepEqual(parsed.battery.tiers.map((t) => t.min), [90, 85, 80, 0]);
  assert.deepEqual(parsed.cycles.tiers.map((t) => t.max), [300, 600, 1000, null]);
});

test('rechaza reglas incompletas o fuera de rango', () => {
  const noZero = clone();
  noZero.battery.tiers = [{ min: 90, discount: 0 }];
  assert.equal(quoteRulesSchema.safeParse(noZero).success, false);

  const tooMuch = clone();
  tooMuch.box.discountIfMissing = 1.5;
  assert.equal(quoteRulesSchema.safeParse(tooMuch).success, false);

  const missingOption = clone();
  missingOption.repairs.options.pop();
  assert.equal(quoteRulesSchema.safeParse(missingOption).success, false);
});

test('las reglas editadas cambian el cálculo', () => {
  const rules = quoteRulesSchema.parse({ ...clone(), roundTo: 50, minimumUsd: 0 });
  rules.cosmetic.options.find((o) => o.value === 'minor').discount = 0.2;
  const answers = { batteryHealth: 95, repairs: 'none', cosmetic: 'minor', hasBox: true };
  assert.equal(calculateQuote({ basePriceUsd: 1000, deviceType: 'IPHONE', answers }, rules).estimateUsd, 800);
});
