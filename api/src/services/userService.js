import { prisma } from '../lib/prisma.js';
import { HttpError, notFound } from '../lib/httpError.js';
import { hashPassword, signToken, verifyPassword } from '../lib/auth.js';
import { publicUser } from '../middlewares/auth.js';

const session = async (user) => ({ token: await signToken(user), user });

// ── Cuentas de clientes ─────────────────────────────────────
export async function register({ name, email, password, phone, town }) {
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) throw new HttpError(409, 'Ya hay una cuenta con ese email', { email: 'Ya hay una cuenta con ese email. Iniciá sesión.' });
  // Siempre una cuenta nueva: unirla con una ficha cargada en una venta solo con el mismo teléfono
  // dejaría a cualquiera que sepa ese número ver las compras de otro (eso lo hace el admin desde el panel)
  const user = await prisma.user.create({
    data: { name, email, phone, town, passwordHash: await hashPassword(password), role: 'CUSTOMER' },
    select: publicUser,
  });
  return session(user);
}

export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  // Mismo mensaje si no existe o la clave está mal (no revela qué emails hay)
  if (!user || !(await verifyPassword(password, user.passwordHash))) throw new HttpError(401, 'Email o contraseña incorrectos');
  if (!user.active) throw new HttpError(403, 'Esta cuenta está desactivada. Escribinos por WhatsApp.');
  const { passwordHash, ...rest } = user;
  return session(rest);
}

export async function updateProfile(userId, { currentPassword, newPassword, ...data }) {
  if (newPassword) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!(await verifyPassword(currentPassword ?? '', user.passwordHash))) {
      throw new HttpError(400, 'Revisá los datos enviados', { currentPassword: 'La contraseña actual no es correcta' });
    }
    data.passwordHash = await hashPassword(newPassword);
  }
  return prisma.user.update({ where: { id: userId }, data, select: publicUser });
}

export async function history(userId) {
  const [inquiries, sales] = await Promise.all([
    prisma.inquiry.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, type: true, summary: true, estimateUsd: true, wanted: true, attended: true, createdAt: true } }),
    prisma.sale.findMany({
      where: { customerId: userId },
      orderBy: { date: 'desc' },
      select: { id: true, date: true, totalUsd: true, tradeInUsd: true, items: { select: { description: true, priceUsd: true, product: { select: { condition: true } } } } },
    }),
  ]);
  return { inquiries, purchases: sales };
}

// ── Administración de usuarios ──────────────────────────────
export function listUsers({ role, q, active } = {}) {
  return prisma.user.findMany({
    where: {
      role,
      active,
      ...(q && { OR: [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }, { phone: { contains: q } }] }),
    },
    orderBy: [{ role: 'desc' }, { createdAt: 'desc' }],
    select: { ...publicUser, createdAt: true, _count: { select: { purchases: true, inquiries: true } } },
  });
}

export async function updateUser(id, data, actingUserId) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw notFound('Usuario');
  if (id === actingUserId && data.active === false) throw new HttpError(409, 'No podés desactivar tu propia cuenta');
  if (data.sharePct !== undefined && user.role !== 'ADMIN') throw new HttpError(409, 'Solo los socios tienen % de ganancia');
  if (data.sharePct !== undefined) {
    // Entre todos los socios no pueden pasar del 100 %
    const others = await prisma.user.aggregate({ where: { role: 'ADMIN', id: { not: id } }, _sum: { sharePct: true } });
    const free = 100 - (others._sum.sharePct ?? 0);
    if (data.sharePct > free) {
      throw new HttpError(400, 'Revisá los datos enviados', { sharePct: `Entre todos no pueden pasar del 100 %: a ${user.name} le podés dar hasta ${free} %. Bajale primero al otro socio.` });
    }
  }
  return prisma.user.update({ where: { id }, data, select: publicUser });
}

/** Crea o actualiza una cuenta de admin (lo usa el script admin:create). */
export async function upsertAdmin({ name, email, password, sharePct }) {
  const passwordHash = await hashPassword(password);
  return prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role: 'ADMIN', sharePct, active: true },
    create: { name, email, passwordHash, role: 'ADMIN', sharePct },
    select: publicUser,
  });
}
