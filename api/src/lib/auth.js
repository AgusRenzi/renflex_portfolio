import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { SignJWT, jwtVerify } from 'jose';
import { env } from '../config/env.js';

const scrypt = promisify(crypto.scrypt);
const KEYLEN = 64;

// Contraseñas: scrypt con sal aleatoria. Formato "scrypt$<sal>$<hash>".
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('base64url');
  const hash = await scrypt(password, salt, KEYLEN);
  return `scrypt$${salt}$${hash.toString('base64url')}`;
}

export async function verifyPassword(password, stored) {
  const [algo, salt, hash] = String(stored).split('$');
  if (algo !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64url');
  const actual = await scrypt(password, salt, expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

const secret = () => {
  // Sin un secreto largo cualquiera podría fabricar una sesión de admin
  if (env.jwtSecret.length < 32) throw new Error('JWT_SECRET falta o es muy corto (mínimo 32 caracteres)');
  return new TextEncoder().encode(env.jwtSecret);
};

export function signToken(user) {
  return new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(secret());
}

/** Devuelve { id, role } o null si el token no es válido o venció. */
export async function readToken(token) {
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
    return { id: Number(payload.sub), role: payload.role };
  } catch {
    return null;
  }
}
