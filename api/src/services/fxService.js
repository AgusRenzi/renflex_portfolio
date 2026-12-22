// Cotización del dólar: blue de venta de infodolar.com + un margen "por las
// dudas" (por defecto $15, se cambia desde el panel). Es una sugerencia: el
// panel siempre deja corregirla en cada movimiento.
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/httpError.js';

const INFODOLAR = 'https://www.infodolar.com/';
const DOLARAPI = 'https://dolarapi.com/v1/dolares/blue'; // respaldo si infodolar no responde
const TTL = 10 * 60 * 1000;
const KEY = 'fx';
export const DEFAULT_MARGIN = 15;
let cache = null;

/** Saca compra y venta del blue de la tabla de la portada de infodolar. */
export function parseInfodolar(html) {
  const i = html.indexOf('cotizacion-dolar-blue.aspx">Dólar Blue');
  if (i < 0) throw new Error('no encontramos el blue en infodolar');
  const row = html.slice(i, html.indexOf('</tr>', i));
  const [buy, sell] = [...row.matchAll(/class="colCompraVenta" data-order="([\d.]+)"/g)].map((m) => Number(m[1]));
  if (!(sell > 0)) throw new Error('infodolar sin valor de venta');
  const date = row.match(/datetime="([^"]+)"/)?.[1] ?? null;
  return { buy, sell, updatedAt: date };
}

async function fetchMarket() {
  try {
    const res = await fetch(INFODOLAR, { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'Mozilla/5.0 (Renflex)' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { source: 'Dólar blue venta · infodolar.com', ...parseInfodolar(await res.text()) };
  } catch {
    const res = await fetch(DOLARAPI, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const d = await res.json();
    return { source: 'Dólar blue venta · dolarapi.com (infodolar no respondió)', buy: d.compra, sell: d.venta, updatedAt: d.fechaActualizacion };
  }
}

export async function getMargin() {
  const row = await prisma.setting.findUnique({ where: { key: KEY } });
  return row?.value?.margin ?? DEFAULT_MARGIN;
}

export async function setMargin(margin) {
  await prisma.setting.upsert({ where: { key: KEY }, update: { value: { margin } }, create: { key: KEY, value: { margin } } });
  return getBlueRate();
}

/** { market: blue venta, margin, sell: market + margin } — `sell` es la que se usa. */
export async function getBlueRate() {
  const margin = await getMargin();
  const out = (m, stale = false) => ({ ...m, market: m.sell, margin, sell: m.sell + margin, ...(stale && { stale }) });
  if (cache && Date.now() - cache.at < TTL) return out(cache.value);
  try {
    const value = await fetchMarket();
    if (!(value.sell > 0)) throw new Error('respuesta sin valor de venta');
    cache = { at: Date.now(), value };
    return out(value);
  } catch (err) {
    if (cache) return out(cache.value, true);
    throw new HttpError(502, `No pudimos traer la cotización (${err.message}). Cargala a mano.`);
  }
}
