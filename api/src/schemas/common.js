import { z } from 'zod';

export const CONDITIONS = ['NEW', 'USED'];
export const DEVICE_TYPES = ['IPHONE', 'MACBOOK', 'IPAD', 'PLAYSTATION'];
export const INQUIRY_TYPES = ['SELL', 'TRADE', 'BUY'];

export const idParams = z.object({
  id: z.coerce.number({ error: 'El id tiene que ser un número' }).int().positive('El id tiene que ser un número positivo'),
});

// "true"/"false" que llegan por query string
export const queryBool = z.enum(['true', 'false'], { error: 'Tiene que ser true o false' }).transform((v) => v === 'true');

export const usd = z.number({ error: 'Tiene que ser un número' }).int('Tiene que ser un número entero').min(0, 'No puede ser negativo').max(100000, 'Es un monto demasiado alto');

export const CURRENCIES = ['USD', 'ARS'];

// Fecha "AAAA-MM-DD" (o ISO completa) → Date al mediodía, para que no cambie de día por la zona horaria
// Tiene que existir (no 31/02) y no estar a más de 60 días en el futuro (casi siempre es un error de tipeo)
const MAX_AHEAD_DAYS = 60;
export const dateSchema = z
  .string({ error: 'Indicá la fecha' })
  .regex(/^\d{4}-\d{2}-\d{2}/, 'Fecha inválida (AAAA-MM-DD)')
  .transform((v, ctx) => {
    const [y, m, d] = v.slice(0, 10).split('-').map(Number);
    const date = new Date(`${v.slice(0, 10)}T12:00:00`);
    if (Number.isNaN(date.getTime()) || date.getMonth() + 1 !== m || date.getDate() !== d || y < 2020) {
      ctx.addIssue({ code: 'custom', message: 'Esa fecha no existe' });
      return z.NEVER;
    }
    if (date.getTime() - Date.now() > MAX_AHEAD_DAYS * 86400000) {
      ctx.addIssue({ code: 'custom', message: 'La fecha está muy adelante: revisá el año y el mes' });
      return z.NEVER;
    }
    return date;
  });

export const currency = z.enum(CURRENCIES, { error: 'Elegí la moneda (USD o ARS)' });
export const rate = z.number({ error: 'Indicá la cotización del dólar' }).positive('La cotización tiene que ser mayor a 0').max(1000000);
export const amount = z.number({ error: 'Indicá el monto' }).min(0, 'No puede ser negativo').max(1000000000);
const optText = (max) => z.string().trim().max(max).nullish().transform((v) => v || null);
export const optionalText = optText;
