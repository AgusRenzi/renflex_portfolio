import { HttpError } from '../lib/httpError.js';

/**
 * Límite simple por IP en memoria (frena intentos de adivinar contraseñas).
 * En Vercel cada instancia lleva su propia cuenta: es un freno, no un muro.
 */
export function rateLimit({ max, windowMs, message }) {
  const hits = new Map();
  return (req, _res, next) => {
    const now = Date.now();
    const key = req.ip ?? 'anon';
    const entry = hits.get(key);
    if (!entry || now - entry.start > windowMs) {
      hits.set(key, { start: now, count: 1 });
      if (hits.size > 5000) hits.clear();
      return next();
    }
    entry.count += 1;
    if (entry.count > max) return next(new HttpError(429, message));
    next();
  };
}
