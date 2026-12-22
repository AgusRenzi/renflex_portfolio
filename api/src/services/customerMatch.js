// ¿Es el mismo cliente? Compara nombres y teléfonos para no duplicar fichas.
// Función pura (la usan la API y los tests).

/** "  José  Pérez " → "jose perez" */
export const normalizeName = (s) =>
  (s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Teléfono sin prefijos: saca 54, 9, 0 y el 15 que va después de la
 * característica (2, 3 o 4 dígitos). "341 15 555-1234" = "+54 9 341 5551234"
 * = "3415551234". Sin característica quedan los dígitos que haya.
 */
export function phoneKey(s) {
  let d = (s ?? '').replace(/\D/g, '');
  d = d.replace(/^54/, '').replace(/^9/, '').replace(/^0/, '');
  if (d.length === 12) {
    for (const area of [2, 3, 4]) {
      if (d.slice(area, area + 2) === '15') return d.slice(0, area) + d.slice(area + 2);
    }
  }
  if (d.length === 9 && d.startsWith('15')) return d.slice(2); // "15 555-1234" sin característica
  return d;
}

// Mismo teléfono: igual completo, o los últimos 7 si a uno le falta la característica
const samePhone = (a, b) => {
  const [x, y] = [phoneKey(a), phoneKey(b)];
  if (x.length < 7 || y.length < 7) return false;
  return x.length >= 10 && y.length >= 10 ? x === y : x.slice(-7) === y.slice(-7);
};

function distance(a, b) {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

// Dos palabras "iguales" con algún error de tipeo (Gonzales / González)
const sameWord = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && distance(a, b) <= 1);

/**
 * Qué tan parecido es `a` a `b`:
 * - 'same': mismo nombre (sin tildes ni mayúsculas) o mismo teléfono
 * - 'similar': todas las palabras del nombre más corto están en el otro
 *   ("Juan" / "Juan Pérez"), mismo apellido e inicial ("Lucho Ferreyra" /
 *   "Luciano Ferreyra"), o un error de tipeo en el nombre completo
 * - null: distintos
 */
export function matchLevel(a, b) {
  if (samePhone(a.phone, b.phone)) return 'same';
  const na = normalizeName(a.name);
  const nb = normalizeName(b.name);
  if (!na || !nb) return null;
  if (na === nb) return 'same';
  const ta = na.split(' ');
  const tb = nb.split(' ');
  const [short, long] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  if (short.every((w) => long.some((x) => sameWord(w, x)))) return 'similar';
  if (ta.length > 1 && tb.length > 1 && sameWord(ta.at(-1), tb.at(-1)) && ta[0][0] === tb[0][0]) return 'similar';
  if (Math.min(na.length, nb.length) >= 6 && distance(na, nb) <= 2) return 'similar';
  return null;
}

/** Candidatos ordenados: primero los iguales, después los parecidos. */
export function findMatches(input, people, limit = 5) {
  return people
    .map((p) => ({ ...p, match: matchLevel(input, p) }))
    .filter((p) => p.match)
    .sort((x, y) => (x.match === y.match ? 0 : x.match === 'same' ? -1 : 1))
    .slice(0, limit);
}
