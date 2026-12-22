import { z } from 'zod';
import { DEVICE_TYPES, usd } from './common.js';

export const tradeModelQuery = z.object({
  deviceType: z.enum(DEVICE_TYPES, { error: 'Tipo de equipo inválido' }).optional(),
});

export const tradePriceCreate = z.strictObject({
  modelId: z.number({ error: 'Elegí un modelo' }).int().positive(),
  capacity: z.string({ error: 'La capacidad es obligatoria' }).trim().min(1, 'La capacidad es obligatoria').max(30),
  basePriceUsd: usd,
});

export const tradePriceUpdate = z.strictObject({
  basePriceUsd: usd,
});

export const tradeModelCreate = z.strictObject({
  deviceType: z.enum(DEVICE_TYPES, { error: 'Tipo de equipo inválido' }),
  name: z.string({ error: 'El nombre es obligatorio' }).trim().min(2).max(60),
  sortOrder: z.number().int().optional(),
});

export const tradeModelUpdate = z
  .strictObject({
    name: z.string().trim().min(2).max(60),
    sortOrder: z.number().int(),
    active: z.boolean(),
  })
  .partial();
