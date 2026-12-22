import { z } from 'zod';

export const answersSchema = z.strictObject({
  batteryHealth: z.number({ error: 'Indicá el % de batería' }).int().min(0, 'Mínimo 0 %').max(100, 'Máximo 100 %').optional(),
  cycles: z.number({ error: 'Indicá los ciclos' }).int().min(0, 'No puede ser negativo').max(10000).optional(),
  repairs: z.enum(['none', 'one', 'several'], { error: 'Contanos si tiene piezas cambiadas' }),
  cosmetic: z.enum(['perfect', 'minor', 'major'], { error: 'Contanos el estado estético' }),
  hasBox: z.boolean({ error: 'Contanos si tiene la caja' }),
  hasCharger: z.boolean().optional(),
  accessories: z.array(z.enum(['pencil', 'keyboard', 'controller'], { error: 'Accesorio inválido' })).max(3).default([]),
});

export const quoteBody = z.strictObject({
  priceId: z.number({ error: 'Elegí modelo y capacidad' }).int().positive(),
  answers: answersSchema,
  productId: z.number().int().positive().optional(),
});
