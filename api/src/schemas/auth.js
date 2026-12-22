import { z } from 'zod';
import { queryBool } from './common.js';

const email = z.string({ error: 'Escribí tu email' }).trim().toLowerCase().max(120).pipe(z.email({ error: 'Escribí un email válido' }));
const password = z.string({ error: 'Escribí una contraseña' }).min(8, 'Mínimo 8 caracteres').max(100);
const phone = z
  .string()
  .trim()
  .regex(/^[+\d\s()-]{8,20}$/, 'Escribí un teléfono válido (ej. 341 555 1234)')
  .nullish()
  .or(z.literal('').transform(() => null));
const town = z.string().trim().max(60).nullish().transform((v) => v || null);

export const registerBody = z.strictObject({
  name: z.string({ error: 'Escribí tu nombre' }).trim().min(2, 'Escribí tu nombre').max(80),
  email,
  password,
  phone,
  town,
});

export const loginBody = z.strictObject({
  email,
  password: z.string({ error: 'Escribí tu contraseña' }).min(1, 'Escribí tu contraseña').max(100),
});

export const profileUpdate = z
  .strictObject({
    name: z.string().trim().min(2, 'Escribí tu nombre').max(80),
    phone,
    town,
    currentPassword: z.string().max(100),
    newPassword: password,
  })
  .partial()
  .refine((d) => !d.newPassword || d.currentPassword, { message: 'Escribí tu contraseña actual', path: ['currentPassword'] });

export const userQuery = z.object({
  role: z.enum(['CUSTOMER', 'ADMIN']).optional(),
  q: z.string().trim().max(80).optional(),
  active: queryBool.optional(),
});

export const userUpdate = z
  .strictObject({
    active: z.boolean(),
    sharePct: z.number().int().min(0, 'Mínimo 0 %').max(100, 'Máximo 100 %'),
    name: z.string().trim().min(2).max(80),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'Mandá al menos un campo para actualizar');
