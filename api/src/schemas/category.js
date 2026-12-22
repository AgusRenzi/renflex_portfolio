import { z } from 'zod';

const name = z.string({ error: 'Escribí el nombre' }).trim().min(2, 'El nombre es muy corto').max(40, 'Máximo 40 caracteres');

export const categoryCreate = z.strictObject({
  name,
  sortOrder: z.number().int().min(0).max(999).optional(),
});

export const categoryUpdate = z
  .strictObject({
    name,
    sortOrder: z.number().int().min(0).max(999),
    active: z.boolean(),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'Mandá al menos un campo para actualizar');
