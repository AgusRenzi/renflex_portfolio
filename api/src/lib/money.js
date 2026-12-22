// Conversión de montos. rate = pesos por dólar el día del movimiento.

export const round2 = (n) => Math.round(n * 100) / 100;

/** "USD 1.234,5" / "$ 620.000" (para mensajes de error) */
export const moneyText = (n, currency) => `${currency === 'USD' ? 'USD' : '$'} ${round2(n).toLocaleString('es-AR')}`;

/** Un monto en su moneda → { usd, ars } con la cotización dada. */
export function toBoth(amount, currency, rate) {
  if (!(rate > 0)) throw new Error('La cotización tiene que ser mayor a 0');
  if (currency === 'USD') return { usd: round2(amount), ars: round2(amount * rate) };
  return { usd: round2(amount / rate), ars: round2(amount) };
}
