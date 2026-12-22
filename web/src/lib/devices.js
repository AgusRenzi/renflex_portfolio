// Catálogo de equipos para elegir en el panel (sin escribir a mano).
// Cada modelo trae SOLO las capacidades y los colores en los que salió.
// Para sumar un modelo nuevo: agregalo en su familia con sus capacidades y colores.

const GB = (...list) => list.map((v) => (v >= 1 ? `${v} TB` : `${Math.round(v * 1000)} GB`));
const C = {
  i64: GB(0.064, 0.128, 0.256),
  i64Pro: GB(0.064, 0.256, 0.512),
  i128: GB(0.128, 0.256, 0.512),
  i128Pro: GB(0.128, 0.256, 0.512, 1),
  i256Pro: GB(0.256, 0.512, 1),
  macAir: GB(0.256, 0.512, 1, 2),
  macPro: GB(0.512, 1, 2, 4, 8),
};

const model = (name, capacities, colors) => ({ name, capacities, colors });

const IPHONE = [
  ['iPhone 18', [
    // Salieron después del último dato confirmado: revisar colores y capacidades
    model('iPhone 18 Pro', C.i256Pro, ['Plata', 'Violeta', 'Burdeos']),
    model('iPhone 18 Pro Max', [...C.i256Pro, '2 TB'], ['Plata', 'Violeta', 'Burdeos']),
  ]],
  ['iPhone 17 y Air', [
    model('iPhone 17', GB(0.256, 0.512), ['Negro', 'Blanco', 'Azul niebla', 'Salvia', 'Lavanda']),
    model('iPhone Air', C.i256Pro, ['Negro espacial', 'Blanco nube', 'Dorado claro', 'Azul cielo']),
    model('iPhone 17 Pro', C.i256Pro, ['Plata', 'Naranja cósmico', 'Azul profundo']),
    model('iPhone 17 Pro Max', [...C.i256Pro, '2 TB'], ['Plata', 'Naranja cósmico', 'Azul profundo']),
  ]],
  ['iPhone 16', [
    model('iPhone 16e', C.i128, ['Negro', 'Blanco']),
    model('iPhone 16', C.i128, ['Negro', 'Blanco', 'Rosa', 'Verde azulado', 'Ultramar']),
    model('iPhone 16 Plus', C.i128, ['Negro', 'Blanco', 'Rosa', 'Verde azulado', 'Ultramar']),
    model('iPhone 16 Pro', C.i128Pro, ['Titanio negro', 'Titanio blanco', 'Titanio natural', 'Titanio desierto']),
    model('iPhone 16 Pro Max', C.i256Pro, ['Titanio negro', 'Titanio blanco', 'Titanio natural', 'Titanio desierto']),
  ]],
  ['iPhone 15', [
    model('iPhone 15', C.i128, ['Negro', 'Azul', 'Verde', 'Amarillo', 'Rosa']),
    model('iPhone 15 Plus', C.i128, ['Negro', 'Azul', 'Verde', 'Amarillo', 'Rosa']),
    model('iPhone 15 Pro', C.i128Pro, ['Titanio negro', 'Titanio blanco', 'Titanio azul', 'Titanio natural']),
    model('iPhone 15 Pro Max', C.i256Pro, ['Titanio negro', 'Titanio blanco', 'Titanio azul', 'Titanio natural']),
  ]],
  ['iPhone 14', [
    model('iPhone 14', C.i128, ['Medianoche', 'Blanco estelar', 'Azul', 'Morado', 'Rojo', 'Amarillo']),
    model('iPhone 14 Plus', C.i128, ['Medianoche', 'Blanco estelar', 'Azul', 'Morado', 'Rojo', 'Amarillo']),
    model('iPhone 14 Pro', C.i128Pro, ['Negro espacial', 'Plata', 'Oro', 'Morado oscuro']),
    model('iPhone 14 Pro Max', C.i128Pro, ['Negro espacial', 'Plata', 'Oro', 'Morado oscuro']),
  ]],
  ['iPhone 13 y SE', [
    model('iPhone 13 mini', C.i128, ['Medianoche', 'Blanco estelar', 'Azul', 'Rosa', 'Rojo', 'Verde']),
    model('iPhone 13', C.i128, ['Medianoche', 'Blanco estelar', 'Azul', 'Rosa', 'Rojo', 'Verde']),
    model('iPhone 13 Pro', C.i128Pro, ['Grafito', 'Oro', 'Plata', 'Azul sierra', 'Verde alpino']),
    model('iPhone 13 Pro Max', C.i128Pro, ['Grafito', 'Oro', 'Plata', 'Azul sierra', 'Verde alpino']),
    model('iPhone SE (3.ª gen)', C.i64, ['Medianoche', 'Blanco estelar', 'Rojo']),
  ]],
  ['iPhone 12', [
    model('iPhone 12 mini', C.i64, ['Negro', 'Blanco', 'Rojo', 'Verde', 'Azul', 'Morado']),
    model('iPhone 12', C.i64, ['Negro', 'Blanco', 'Rojo', 'Verde', 'Azul', 'Morado']),
    model('iPhone 12 Pro', C.i128, ['Grafito', 'Plata', 'Oro', 'Azul pacífico']),
    model('iPhone 12 Pro Max', C.i128, ['Grafito', 'Plata', 'Oro', 'Azul pacífico']),
  ]],
  ['iPhone 11 y SE', [
    model('iPhone 11', C.i64, ['Negro', 'Blanco', 'Verde', 'Amarillo', 'Morado', 'Rojo']),
    model('iPhone 11 Pro', C.i64Pro, ['Gris espacial', 'Plata', 'Oro', 'Verde noche']),
    model('iPhone 11 Pro Max', C.i64Pro, ['Gris espacial', 'Plata', 'Oro', 'Verde noche']),
    model('iPhone SE (2.ª gen)', C.i64, ['Negro', 'Blanco', 'Rojo']),
  ]],
];

const airM2 = ['Medianoche', 'Blanco estelar', 'Gris espacial', 'Plata'];
const proOld = ['Gris espacial', 'Plata'];
const proNew = ['Negro espacial', 'Plata'];
const imac = ['Azul', 'Verde', 'Rosa', 'Plata', 'Amarillo', 'Naranja', 'Morado'];
const MAC = [
  ['MacBook Neo', [
    // Salió después del último dato confirmado: completar colores y capacidades
    model('MacBook Neo 13"', GB(0.256, 0.512), []),
  ]],
  ['MacBook Air', [
    model('MacBook Air M1 13"', C.macAir, ['Gris espacial', 'Plata', 'Oro']),
    model('MacBook Air M2 13"', C.macAir, airM2),
    model('MacBook Air M2 15"', C.macAir, airM2),
    model('MacBook Air M3 13"', C.macAir, airM2),
    model('MacBook Air M3 15"', C.macAir, airM2),
    model('MacBook Air M4 13"', C.macAir, ['Celeste', 'Medianoche', 'Blanco estelar', 'Plata']),
    model('MacBook Air M4 15"', C.macAir, ['Celeste', 'Medianoche', 'Blanco estelar', 'Plata']),
  ]],
  ['MacBook Pro', [
    model('MacBook Pro 13" M1', C.macAir, proOld),
    model('MacBook Pro 13" M2', C.macAir, proOld),
    model('MacBook Pro 14" M1 Pro/Max', C.macPro, proOld),
    model('MacBook Pro 16" M1 Pro/Max', C.macPro, proOld),
    model('MacBook Pro 14" M2 Pro/Max', C.macPro, proOld),
    model('MacBook Pro 16" M2 Pro/Max', C.macPro, proOld),
    model('MacBook Pro 14" M3', GB(0.512, 1, 2), proOld),
    model('MacBook Pro 14" M3 Pro/Max', C.macPro, proNew),
    model('MacBook Pro 16" M3 Pro/Max', C.macPro, proNew),
    model('MacBook Pro 14" M4', GB(0.512, 1, 2), proNew),
    model('MacBook Pro 14" M4 Pro/Max', C.macPro, proNew),
    model('MacBook Pro 16" M4 Pro/Max', C.macPro, proNew),
    model('MacBook Pro 14" M5', GB(0.512, 1, 2, 4), proNew),
  ]],
  ['iMac, Mac mini y Mac Studio', [
    model('iMac 24" M1', C.macAir, imac),
    model('iMac 24" M3', C.macAir, imac),
    model('iMac 24" M4', C.macAir, imac),
    model('Mac mini M1', C.macAir, ['Plata']),
    model('Mac mini M2', C.macAir, ['Plata']),
    model('Mac mini M2 Pro', C.macPro, ['Plata']),
    model('Mac mini M4', C.macAir, ['Plata']),
    model('Mac mini M4 Pro', C.macPro, ['Plata']),
    model('Mac Studio M1 Max/Ultra', C.macPro, ['Plata']),
    model('Mac Studio M2 Max/Ultra', C.macPro, ['Plata']),
    model('Mac Studio M4 Max', C.macPro, ['Plata']),
    model('Mac Studio M3 Ultra', C.macPro, ['Plata']),
  ]],
];

const airIpad = ['Gris espacial', 'Azul', 'Morado', 'Blanco estelar'];
const IPAD = [
  ['iPad', [
    model('iPad (9.ª gen)', GB(0.064, 0.256), ['Gris espacial', 'Plata']),
    model('iPad (10.ª gen)', GB(0.064, 0.256), ['Azul', 'Rosa', 'Amarillo', 'Plata']),
    model('iPad (A16)', C.i128, ['Azul', 'Rosa', 'Amarillo', 'Plata']),
  ]],
  ['iPad mini', [
    model('iPad mini (6.ª gen)', GB(0.064, 0.256), ['Gris espacial', 'Rosa', 'Morado', 'Blanco estelar']),
    model('iPad mini (A17 Pro)', C.i128, ['Gris espacial', 'Azul', 'Morado', 'Blanco estelar']),
  ]],
  ['iPad Air', [
    model('iPad Air M1 (5.ª gen)', GB(0.064, 0.256), ['Gris espacial', 'Blanco estelar', 'Rosa', 'Morado', 'Azul']),
    model('iPad Air M2 11"', C.i128Pro, airIpad),
    model('iPad Air M2 13"', C.i128Pro, airIpad),
    model('iPad Air M3 11"', C.i128Pro, airIpad),
    model('iPad Air M3 13"', C.i128Pro, airIpad),
  ]],
  ['iPad Pro', [
    model('iPad Pro M1 11"', [...C.i128Pro, '2 TB'], proOld),
    model('iPad Pro M1 12.9"', [...C.i128Pro, '2 TB'], proOld),
    model('iPad Pro M2 11"', [...C.i128Pro, '2 TB'], proOld),
    model('iPad Pro M2 12.9"', [...C.i128Pro, '2 TB'], proOld),
    model('iPad Pro M4 11"', [...C.i256Pro, '2 TB'], proNew),
    model('iPad Pro M4 13"', [...C.i256Pro, '2 TB'], proNew),
    model('iPad Pro M5 11"', [...C.i256Pro, '2 TB'], proNew),
    model('iPad Pro M5 13"', [...C.i256Pro, '2 TB'], proNew),
  ]],
];

const CONSOLE = [
  ['PlayStation 5', [
    model('PS5 (lectora)', ['825 GB'], ['Blanco']),
    model('PS5 Digital', ['825 GB'], ['Blanco']),
    model('PS5 Slim (lectora)', ['1 TB'], ['Blanco']),
    model('PS5 Slim Digital', ['1 TB'], ['Blanco']),
    model('PS5 Pro', ['2 TB'], ['Blanco']),
  ]],
];

// Por slug de categoría. Las demás (accesorios, etc.) se escriben a mano.
const CATALOG = { iphone: IPHONE, mac: MAC, ipad: IPAD, consolas: CONSOLE };

/** Familias de modelos de una categoría, o null si se escribe a mano. */
export const catalogFor = (slug) => CATALOG[slug] ?? null;

export function findModel(slug, name) {
  const key = String(name ?? '').trim().toLowerCase();
  for (const [, list] of catalogFor(slug) ?? []) {
    const m = list.find((x) => x.name.toLowerCase() === key);
    if (m) return m;
  }
  return null;
}

/** ["Azul", "Plata", "Naranja"] → "Azul, Plata o Naranja" */
export function joinColors(list) {
  if (list.length < 2) return list[0] ?? '';
  return `${list.slice(0, -1).join(', ')} o ${list.at(-1)}`;
}

/** "Azul, plata o naranja" → ["Azul", "plata", "naranja"] */
export const splitColors = (text) =>
  String(text ?? '')
    .split(/\s*,\s*|\s+o\s+|\s*\/\s*/)
    .map((c) => c.trim())
    .filter(Boolean);
