import { z } from 'zod';
import { CONDITIONS, queryBool, usd } from './common.js';

const optionalText = z.string().trim().max(60).nullish().transform((v) => v || null);

const isImageUrl = (v) =>
  v === '' || (/^https?:\/\//i.test(v) ? URL.canParse(v) : /^\/[\w\-./]+\.(webp|jpe?g|png|avif)$/i.test(v) || /^\/api\/images\/\d+$/.test(v));

export const productQuery = z.object({
  category: z.string().trim().max(60).optional(), // slug de la categoría
  condition: z.enum(CONDITIONS, { error: 'Estado inválido (NEW o USED)' }).optional(),
  featured: queryBool.optional(),
});

export const adminProductQuery = z.object({
  includeInactive: queryBool.optional(),
});

const productFields = {
  name: z.string({ error: 'El nombre es obligatorio' }).trim().min(2, 'El nombre es muy corto').max(120),
  categoryId: z.number({ error: 'Elegí una categoría' }).int().positive('Elegí una categoría'),
  condition: z.enum(CONDITIONS, { error: 'Elegí nuevo o usado' }),
  capacity: optionalText,
  color: optionalText,
  batteryHealth: z.number().int().min(0, 'Mínimo 0 %').max(100, 'Máximo 100 %').nullish(),
  priceUsd: usd,
  // URL completa (https://…) o una foto subida al front (/fotos/archivo.webp)
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .refine(isImageUrl, 'La foto tiene que ser una URL (https://…) o una ruta como /fotos/equipo.webp')
    .nullish()
    .transform((v) => v || null),
  note: z.string().trim().max(80, 'Máximo 80 caracteres').nullish().transform((v) => v || null),
  featured: z.boolean().optional(),
  active: z.boolean().optional(),
  // Privados (solo panel)
  supplierId: z.number().int().positive().nullish(),
  costUsd: z.number().int().min(0).max(100000).nullish(),
  fromSupplier: z.boolean().optional(),
};

// El stock no se edita a mano: lo mueven las compras y las ventas
export const productCreate = z.strictObject(productFields);
export const productUpdate = z
  .strictObject(productFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Mandá al menos un campo para actualizar');
