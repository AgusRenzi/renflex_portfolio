import { z } from 'zod';
import { amount, currency, dateSchema, optionalText, queryBool, rate } from './common.js';

const fields = {
  name: z.string({ error: 'Escribí el nombre' }).trim().min(2, 'El nombre es muy corto').max(80),
  phone: optionalText(30),
  note: optionalText(300),
  active: z.boolean().optional(),
};

export const supplierCreate = z.strictObject(fields);
export const supplierUpdate = z
  .strictObject(fields)
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'Mandá al menos un campo para actualizar');
export const supplierQuery = z.object({ includeInactive: queryBool.optional() });

// Pago al proveedor que se reparte solo entre sus deudas (de la más vieja a la más nueva)
export const supplierPayment = z.strictObject({
  date: dateSchema,
  amount: amount.positive('Tiene que ser mayor a 0'),
  currency,
  rate, // para pasar de una moneda a la otra si hace falta
  method: optionalText(40),
  note: optionalText(200),
});
