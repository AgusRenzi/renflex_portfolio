// ─────────────────────────────────────────────────────────────
//  Reglas del cotizador POR DEFECTO (valores de ejemplo).
//  Se editan desde el panel (/admin → Cotizador) y se guardan en la base;
//  estas solo se usan si nunca se guardaron o al "Restaurar".
//  Los precios base por modelo y capacidad están en la base de datos.
// ─────────────────────────────────────────────────────────────

export const quoteRules = {
  // El resultado se redondea hacia abajo a múltiplos de este valor (USD)
  roundTo: 10,
  // Nunca ofrecemos menos que esto (USD)
  minimumUsd: 50,
  // Tope de descuento total sumando todo (0.6 = 60 %)
  maxTotalDiscount: 0.6,

  // Salud de batería: el primer tramo cuyo "min" se cumpla
  battery: {
    appliesTo: ['IPHONE', 'MACBOOK', 'IPAD'],
    label: 'Salud de batería',
    tiers: [
      { min: 90, discount: 0 },
      { min: 85, discount: 0.05 },
      { min: 80, discount: 0.1 },
      { min: 0, discount: 0.2 },
    ],
  },

  // Ciclos de batería: el primer tramo cuyo "max" no se supere (null = sin tope)
  cycles: {
    appliesTo: ['MACBOOK'],
    label: 'Ciclos de batería',
    tiers: [
      { max: 300, discount: 0 },
      { max: 600, discount: 0.05 },
      { max: 1000, discount: 0.1 },
      { max: null, discount: 0.15 },
    ],
  },

  repairs: {
    label: 'Piezas cambiadas o reparaciones',
    options: [
      { value: 'none', label: 'No, todo original', discount: 0 },
      { value: 'one', label: 'Sí, una pieza (ej. batería o pantalla)', discount: 0.12 },
      { value: 'several', label: 'Sí, más de una', discount: 0.25 },
    ],
  },

  cosmetic: {
    label: 'Estado estético',
    options: [
      { value: 'perfect', label: 'Impecable, sin marcas', discount: 0 },
      { value: 'minor', label: 'Rayas leves', discount: 0.05 },
      { value: 'major', label: 'Golpes o rayas marcadas', discount: 0.15 },
    ],
  },

  box: {
    label: 'Sin caja',
    discountIfMissing: 0.03,
  },

  charger: {
    appliesTo: ['MACBOOK', 'IPAD', 'PLAYSTATION'],
    label: 'Sin cargador',
    discountIfMissing: 0.05,
  },

  // Extras que suman en USD
  accessories: [
    { value: 'pencil', label: 'Apple Pencil', appliesTo: ['IPAD'], addUsd: 30 },
    { value: 'keyboard', label: 'Teclado', appliesTo: ['IPAD'], addUsd: 40 },
    { value: 'controller', label: 'Joystick extra', appliesTo: ['PLAYSTATION'], addUsd: 25 },
  ],
};
