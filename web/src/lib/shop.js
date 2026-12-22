// Buscador de equipos (página /equipos): atributos de cada modelo para filtrar,
// sacados del nombre. Funciones puras, sin React.
import { catalogFor, findModel } from './devices.js';
import { genericPhoto } from './modelPhotos.js';

export const SHOP_CATEGORIES = [
  ['iphone', 'iPhone'],
  ['mac', 'Mac'],
  ['ipad', 'iPad'],
  ['consolas', 'PlayStation'],
];

function iphoneAttrs(name) {
  const se = name.match(/SE \((\d)\.ª/);
  const gen = name.includes('Air') ? 17 : se ? { 2: 11, 3: 13 }[se[1]] : Number(name.match(/iPhone (\d+)/)?.[1]) || null;
  const variant = /Pro Max/.test(name)
    ? 'Pro Max'
    : /Pro/.test(name)
      ? 'Pro'
      : /Plus/.test(name)
        ? 'Plus'
        : /mini/.test(name)
          ? 'mini'
          : /Air/.test(name)
            ? 'Air'
            : /SE/.test(name)
              ? 'SE'
              : /\d+e\b/.test(name)
                ? 'e'
                : 'Común';
  return { gen, variant };
}

const chipOf = (name) => name.match(/\b(M\d)\b/)?.[1] ?? name.match(/\b(A\d+(?: Pro)?)\b/)?.[1] ?? null;
const sizeOf = (name) => {
  const s = name.match(/(\d+(?:\.\d)?)"/)?.[1];
  return s ? `${s}"` : null;
};

function macAttrs(name) {
  const line = ['MacBook Air', 'MacBook Pro', 'MacBook Neo', 'iMac', 'Mac mini', 'Mac Studio'].find((l) => name.includes(l)) ?? null;
  return { line, chip: chipOf(name), size: sizeOf(name) };
}

function ipadAttrs(name) {
  const line = /iPad Pro/.test(name) ? 'iPad Pro' : /iPad Air/.test(name) ? 'iPad Air' : /iPad mini/.test(name) ? 'iPad mini' : 'iPad';
  return { line, chip: chipOf(name), size: sizeOf(name) };
}

function consoleAttrs(name) {
  const variant = /Pro/.test(name) ? 'PS5 Pro' : /Slim/.test(name) ? 'PS5 Slim' : 'PS5 original';
  return { variant, drive: /Digital/.test(name) ? 'Digital' : 'Con lectora' };
}

export function attrsFor(slug, name) {
  const n = String(name ?? '');
  if (slug === 'iphone') return iphoneAttrs(n);
  if (slug === 'mac') return macAttrs(n);
  if (slug === 'ipad') return ipadAttrs(n);
  if (slug === 'consolas') return consoleAttrs(n);
  return {};
}

// Orden "más nuevo primero": la posición del modelo en el catálogo (va de nuevo a viejo)
const rankOf = (slug, name) => {
  let i = 0;
  for (const [, list] of catalogFor(slug) ?? []) {
    for (const m of list) {
      if (m.name.toLowerCase() === String(name).toLowerCase()) return i;
      i += 1;
    }
  }
  return 9999;
};

/**
 * Lista para mostrar: lo que está en stock (con foto y precio) y, si `all`,
 * todos los modelos del catálogo que no están, para consultar precio.
 */
export function buildItems(products, all) {
  const items = [];
  const taken = new Set();
  for (const p of products) {
    const slug = p.category?.slug;
    const model = findModel(slug, p.name);
    const key = `${slug}|${(model?.name ?? p.name).toLowerCase()}`;
    if (p.stock > 0) {
      taken.add(key);
      items.push({ kind: 'stock', key: `p${p.id}`, modelKey: key, slug, name: p.name, attrs: attrsFor(slug, model?.name ?? p.name), capacities: [p.capacity].filter(Boolean), rank: rankOf(slug, model?.name ?? p.name), product: p });
    }
  }
  if (!all) return items;
  for (const [slug, label] of SHOP_CATEGORIES) {
    for (const [family, list] of catalogFor(slug) ?? []) {
      for (const m of list) {
        const key = `${slug}|${m.name.toLowerCase()}`;
        // Si está en stock igual se suma: aparece solo cuando la unidad que hay no entra en el filtro
        items.push({ kind: 'order', key: `m-${key}`, modelKey: key, inStock: taken.has(key), slug, categoryName: label, family, name: m.name, attrs: attrsFor(slug, m.name), capacities: m.capacities, rank: rankOf(slug, m.name), model: m, photo: genericPhoto(slug, m.name) });
      }
    }
  }
  return items;
}

// Filtros de cada categoría: [clave en la URL, atributo, título]
export const FACETS = {
  iphone: [['variante', 'variant', 'Modelo']],
  mac: [
    ['linea', 'line', 'Línea'],
    ['chip', 'chip', 'Procesador'],
    ['tam', 'size', 'Pantalla'],
  ],
  ipad: [
    ['linea', 'line', 'Línea'],
    ['chip', 'chip', 'Procesador'],
    ['tam', 'size', 'Pantalla'],
  ],
  consolas: [
    ['variante', 'variant', 'Modelo'],
    ['lectora', 'drive', 'Lectora'],
  ],
};

const ORDER = {
  variant: ['Común', 'e', 'mini', 'Plus', 'Air', 'Pro', 'Pro Max', 'SE', 'PS5 original', 'PS5 Slim', 'PS5 Pro'],
  line: ['MacBook Neo', 'MacBook Air', 'MacBook Pro', 'iMac', 'Mac mini', 'Mac Studio', 'iPad', 'iPad mini', 'iPad Air', 'iPad Pro'],
};
const capValue = (c) => (c.endsWith('TB') ? parseFloat(c) * 1000 : parseFloat(c));

/** Opciones de un filtro con lo que hay en la lista (sin opciones vacías). */
export function optionsFor(items, attr) {
  const set = new Set(items.map((i) => i.attrs[attr]).filter((v) => v != null));
  const list = [...set];
  if (ORDER[attr]) return list.sort((a, b) => ORDER[attr].indexOf(a) - ORDER[attr].indexOf(b));
  if (attr === 'size') return list.sort((a, b) => parseFloat(a) - parseFloat(b));
  return list.sort((a, b) => String(a).localeCompare(String(b), 'es', { numeric: true }));
}

export const capacityOptions = (items) => [...new Set(items.flatMap((i) => i.capacities))].sort((a, b) => capValue(a) - capValue(b));
export const genOptions = (items) => [...new Set(items.map((i) => i.attrs.gen).filter(Boolean))].sort((a, b) => a - b);

/** ¿El ítem pasa todos los filtros? f: { cat, desde, hasta, estado, q, cap: [], variante: [], ... } */
export function matches(item, f) {
  if (f.cat && item.slug !== f.cat) return false;
  if (f.desde && !(item.attrs.gen >= f.desde)) return false;
  if (f.hasta && !(item.attrs.gen <= f.hasta)) return false;
  for (const [param, attr] of FACETS[f.cat] ?? []) {
    if (f[param]?.length && !f[param].includes(item.attrs[attr])) return false;
  }
  if (f.cap?.length && !item.capacities.some((c) => f.cap.includes(c))) return false;
  if (f.estado && item.kind === 'stock' && item.product.condition !== f.estado) return false;
  if (f.q) {
    const hay = [item.name, item.categoryName, item.product?.category?.name, item.product?.color, ...Object.values(item.attrs)].filter(Boolean).join(' ').toLowerCase();
    if (!f.q.toLowerCase().split(/\s+/).every((w) => hay.includes(w))) return false;
  }
  return true;
}

/** Filtra y saca los modelos "para conseguir" que ya se muestran en stock. */
export function filterItems(items, f) {
  const passed = items.filter((i) => matches(i, f));
  const shownStock = new Set(passed.filter((i) => i.kind === 'stock').map((i) => i.modelKey));
  return passed.filter((i) => i.kind === 'stock' || !shownStock.has(i.modelKey));
}

/** En stock primero; después el orden elegido. */
export function sortItems(items, sort) {
  const price = (i) => (i.kind === 'stock' ? i.product.priceUsd : Infinity);
  return [...items].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'stock' ? -1 : 1;
    if (sort === 'precio-asc') return price(a) - price(b) || a.rank - b.rank;
    if (sort === 'precio-desc') return (a.kind === 'stock' ? price(b) - price(a) : 0) || a.rank - b.rank;
    return a.rank - b.rank || price(b) - price(a);
  });
}
