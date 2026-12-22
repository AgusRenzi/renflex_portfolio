import { HttpError } from '../lib/httpError.js';
import { calculateQuote, calculateTrade } from './quoteCalculator.js';
import { getQuoteRules } from './rulesService.js';
import { getTradePrice } from './tradeService.js';
import { getProduct, isAvailable, toPublic } from './productService.js';

// Campos que dependen del tipo de equipo (Zod no sabe qué modelo se eligió)
function checkAnswers(rules, deviceType, answers) {
  const fields = {};
  if (rules.battery.appliesTo.includes(deviceType) && answers.batteryHealth == null) {
    fields['answers.batteryHealth'] = 'Indicá el % de salud de batería';
  }
  if (rules.cycles.appliesTo.includes(deviceType) && answers.cycles == null) {
    fields['answers.cycles'] = 'Indicá los ciclos de batería';
  }
  if (rules.charger.appliesTo.includes(deviceType) && answers.hasCharger == null) {
    fields['answers.hasCharger'] = 'Contanos si tiene el cargador';
  }
  if (Object.keys(fields).length) throw new HttpError(400, 'Revisá los datos enviados', fields);
}

export async function quote({ priceId, answers, productId }) {
  const [price, rules] = await Promise.all([getTradePrice(priceId), getQuoteRules()]);
  const deviceType = price.model.deviceType;
  checkAnswers(rules, deviceType, answers);

  const result = calculateQuote({ basePriceUsd: price.basePriceUsd, deviceType, answers }, rules);
  const device = { priceId: price.id, deviceType, model: price.model.name, capacity: price.capacity };

  // Solo hay diferencia de canje con un equipo que está en stock;
  // si no hay stock, el precio se confirma al conseguirlo.
  let trade = null;
  let product = null;
  if (productId) {
    product = toPublic(await getProduct(productId));
    if (isAvailable(product) || product.stockLabel) trade = calculateTrade(result.estimateUsd, product.priceUsd);
  }
  return { device, ...result, product, trade, rules };
}
