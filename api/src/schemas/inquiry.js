import { z } from 'zod';
import { INQUIRY_TYPES, queryBool } from './common.js';
import { answersSchema } from './quote.js';

const contact = {
  name: z.string({ error: 'Tu nombre es obligatorio' }).trim().min(2, 'Escribí tu nombre').max(80),
  phone: z
    .string({ error: 'Tu teléfono es obligatorio' })
    .trim()
    .regex(/^[+\d\s()-]{8,20}$/, 'Escribí un teléfono válido (ej. 341 1234567)'),
  town: z.string({ error: 'Escribí tu localidad' }).trim().min(2, 'Escribí tu localidad').max(60),
};

// SELL: vendés tu equipo. TRADE: lo canjeás por otro. BUY: comprás uno.
// El equipo que querés puede ser del stock (productId) o por encargo (wanted).
export const inquiryCreate = z
  .strictObject({
    type: z.enum(INQUIRY_TYPES, { error: 'Tipo de consulta inválido' }),
    ...contact,
    priceId: z.number().int().positive().optional(),
    answers: answersSchema.optional(),
    productId: z.number().int().positive().optional(),
    wanted: z.string().trim().min(2, 'Contanos qué equipo buscás').max(120, 'Máximo 120 caracteres').optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type !== 'BUY' && (!data.priceId || !data.answers)) {
      ctx.addIssue({ code: 'custom', path: ['priceId'], message: 'Falta la cotización del equipo' });
    }
    if (data.type !== 'SELL' && !data.productId && !data.wanted) {
      ctx.addIssue({ code: 'custom', path: ['wanted'], message: 'Elegí el equipo que querés o contanos cuál buscás' });
    }
  });

export const inquiryQuery = z.object({
  attended: queryBool.optional(),
});

export const inquiryUpdate = z.strictObject({
  attended: z.boolean({ error: 'Indicá si está atendida' }),
});
