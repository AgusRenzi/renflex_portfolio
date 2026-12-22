import { prisma } from '../lib/prisma.js';
import { readToken } from '../lib/auth.js';
import { HttpError } from '../lib/httpError.js';

const bearer = (req) => {
  const header = req.get('authorization') ?? '';
  return header.startsWith('Bearer ') ? header.slice(7) : '';
};

const publicUser = { id: true, name: true, email: true, phone: true, town: true, role: true, sharePct: true, active: true };

// Carga el usuario del token (si hay y es válido) en req.user
export async function authOptional(req, _res, next) {
  const token = bearer(req);
  if (token) {
    const claims = await readToken(token);
    if (claims) {
      const user = await prisma.user.findUnique({ where: { id: claims.id }, select: publicUser });
      if (user?.active) req.user = user;
    }
  }
  next();
}

export function requireUser(req, res, next) {
  // .catch: si la base falla al leer la sesión, responde con error en vez de tumbar la API
  authOptional(req, res, (err) => {
    if (err) return next(err);
    if (!req.user) return next(new HttpError(401, 'Iniciá sesión para continuar'));
    next();
  }).catch(next);
}

// El panel: solo cuentas ADMIN (se crean con `npm run admin:create`)
export function requireAdmin(req, res, next) {
  requireUser(req, res, (err) => {
    if (err) return next(err);
    if (req.user.role !== 'ADMIN') return next(new HttpError(403, 'Esta cuenta no tiene acceso al panel'));
    next();
  });
}

export { publicUser };
