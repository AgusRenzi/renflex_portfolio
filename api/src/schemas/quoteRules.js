import { z } from 'zod';
import { DEVICE_TYPES } from './common.js';

// Reglas del cotizador editables desde el panel. Los "value" de las opciones
// son fijos (los usa el formulario); se editan textos, porcentajes y montos.

const pct = z.number({ error: 'Tiene que ser un número' }).min(0, 'Mínimo 0 %').max(1, 'Máximo 100 %');
const label = z.string({ error: 'Escribí un texto' }).trim().min(1, 'Escribí un texto').max(80);
const appliesTo = z.array(z.enum(DEVICE_TYPES)).min(1, 'Elegí al menos un tipo de equipo');

const fixedOptions = (values) =>
  z
    .array(z.strictObject({ value: z.enum(values), label, discount: pct }))
    .length(values.length, `Tienen que ser ${values.length} opciones`)
    .refine((opts) => new Set(opts.map((o) => o.value)).size === values.length, 'Hay opciones repetidas');

export const quoteRulesSchema = z.strictObject({
  roundTo: z.number().int().min(1, 'Mínimo 1').max(500),
  minimumUsd: z.number().int().min(0).max(100000),
  maxTotalDiscount: pct,
  battery: z.strictObject({
    appliesTo,
    label,
    tiers: z
      .array(z.strictObject({ min: z.number().int().min(0).max(100), discount: pct }))
      .min(1, 'Agregá al menos un tramo')
      .max(10)
      // de mayor a menor, y siempre un último tramo desde 0 %
      .transform((t) => [...t].sort((a, b) => b.min - a.min))
      .refine((t) => t.at(-1).min === 0, 'El último tramo tiene que arrancar en 0 %'),
  }),
  cycles: z.strictObject({
    appliesTo,
    label,
    tiers: z
      .array(z.strictObject({ max: z.number().int().min(0).max(100000).nullable(), discount: pct }))
      .min(1, 'Agregá al menos un tramo')
      .max(10)
      .transform((t) => [...t].sort((a, b) => (a.max ?? Infinity) - (b.max ?? Infinity)))
      .refine((t) => t.at(-1).max === null, 'El último tramo tiene que ser "sin tope"'),
  }),
  repairs: z.strictObject({ label, options: fixedOptions(['none', 'one', 'several']) }),
  cosmetic: z.strictObject({ label, options: fixedOptions(['perfect', 'minor', 'major']) }),
  box: z.strictObject({ label, discountIfMissing: pct }),
  charger: z.strictObject({ appliesTo, label, discountIfMissing: pct }),
  accessories: z
    .array(
      z.strictObject({
        value: z.enum(['pencil', 'keyboard', 'controller']),
        label,
        appliesTo,
        addUsd: z.number().int().min(0).max(5000),
      }),
    )
    .max(3),
});
