// Cálculo del cotizador: función pura, sin dependencias.
// La usan la API (al confirmar) y el front (precio en vivo).

const applies = (rule, deviceType) => !rule.appliesTo || rule.appliesTo.includes(deviceType);

function batteryDiscount(rules, health) {
  const tier = rules.battery.tiers.find((t) => health >= t.min);
  return tier ? tier.discount : 0;
}

function cyclesDiscount(rules, cycles) {
  const tier = rules.cycles.tiers.find((t) => t.max === null || cycles <= t.max);
  return tier ? tier.discount : 0;
}

/**
 * @param {object} input
 * @param {number} input.basePriceUsd  precio base del modelo + capacidad
 * @param {string} input.deviceType    IPHONE | MACBOOK | IPAD | PLAYSTATION
 * @param {object} input.answers       respuestas del formulario
 * @param {object} rules               config/quoteRules.js
 */
export function calculateQuote({ basePriceUsd, deviceType, answers = {} }, rules) {
  const discounts = [];
  const add = (key, label, pct) => {
    if (pct > 0) discounts.push({ key, label, pct });
  };

  if (applies(rules.battery, deviceType) && answers.batteryHealth != null) {
    add('battery', `${rules.battery.label} ${answers.batteryHealth}%`, batteryDiscount(rules, answers.batteryHealth));
  }
  if (applies(rules.cycles, deviceType) && answers.cycles != null) {
    add('cycles', `${rules.cycles.label}: ${answers.cycles}`, cyclesDiscount(rules, answers.cycles));
  }

  const repair = rules.repairs.options.find((o) => o.value === answers.repairs);
  if (repair) add('repairs', repair.label, repair.discount);

  const cosmetic = rules.cosmetic.options.find((o) => o.value === answers.cosmetic);
  if (cosmetic) add('cosmetic', cosmetic.label, cosmetic.discount);

  if (answers.hasBox === false) add('box', rules.box.label, rules.box.discountIfMissing);
  if (applies(rules.charger, deviceType) && answers.hasCharger === false) {
    add('charger', rules.charger.label, rules.charger.discountIfMissing);
  }

  const extras = rules.accessories
    .filter((a) => applies(a, deviceType) && (answers.accessories ?? []).includes(a.value))
    .map((a) => ({ key: a.value, label: a.label, addUsd: a.addUsd }));

  const totalPct = Math.min(
    discounts.reduce((sum, d) => sum + d.pct, 0),
    rules.maxTotalDiscount,
  );
  const extrasUsd = extras.reduce((sum, e) => sum + e.addUsd, 0);
  const raw = basePriceUsd * (1 - totalPct) + extrasUsd;
  // el épsilon evita que 819.9999 (error de coma flotante) baje a 810
  const rounded = Math.floor(raw / rules.roundTo + 1e-9) * rules.roundTo;
  const estimateUsd = Math.max(rounded, rules.minimumUsd);

  return {
    basePriceUsd,
    discounts: discounts.map((d) => ({ ...d, amountUsd: Math.round(basePriceUsd * d.pct) })),
    totalDiscountPct: totalPct,
    extras,
    estimateUsd,
  };
}

/**
 * Diferencia de canje. Positivo: el cliente paga. Negativo: le queda a favor.
 */
export function calculateTrade(estimateUsd, productPriceUsd) {
  const differenceUsd = productPriceUsd - estimateUsd;
  return {
    differenceUsd,
    toPay: differenceUsd > 0,
    amountUsd: Math.abs(differenceUsd),
  };
}
