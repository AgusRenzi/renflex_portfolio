// Clientes: los que compraron (aunque no tengan cuenta) y los registrados.
import { prisma } from '../lib/prisma.js';
import { round2 } from '../lib/money.js';
import { findMatches, matchLevel } from './customerMatch.js';

const WARRANTY_MONTHS = 3; // usados: 3 meses por escrito

const digits = (s) => (s ?? '').replace(/\D/g, '').slice(-10); // mismo número con o sin 54/9/15

const addMonths = (date, n) => {
  const d = new Date(date);
  d.setMonth(d.getMonth() + n);
  return d;
};

export async function listCustomers({ q } = {}) {
  const [sales, users] = await Promise.all([
    prisma.sale.findMany({
      orderBy: { date: 'desc' },
      include: { items: { include: { product: { select: { condition: true } } } }, customer: { select: { id: true, name: true, email: true, phone: true, town: true } } },
    }),
    prisma.user.findMany({ where: { role: 'CUSTOMER' }, select: { id: true, name: true, email: true, phone: true, town: true, createdAt: true } }),
  ]);

  const map = new Map();
  const keyOf = (userId, phone, name) => (userId ? `u:${userId}` : digits(phone) ? `t:${digits(phone)}` : `n:${(name ?? 'Sin nombre').toLowerCase()}`);
  // Si un usuario registrado tiene el mismo teléfono, se une a su ficha
  const byPhone = new Map(users.filter((u) => digits(u.phone)).map((u) => [digits(u.phone), u.id]));

  for (const u of users) {
    map.set(`u:${u.id}`, { key: `u:${u.id}`, userId: u.id, name: u.name, email: u.email, phone: u.phone, town: u.town, registered: Boolean(u.email), sales: [], totalUsd: 0, profitUsd: 0 });
  }
  for (const s of sales) {
    const userId = s.customerId ?? byPhone.get(digits(s.customerPhone)) ?? null;
    const key = keyOf(userId, s.customerPhone, s.customerName);
    const c = map.get(key) ?? { key, userId, name: s.customerName ?? 'Sin nombre', email: null, phone: s.customerPhone, town: null, registered: false, sales: [], totalUsd: 0, profitUsd: 0 };
    const hasUsed = s.items.some((i) => i.product?.condition === 'USED');
    c.sales.push({
      id: s.id,
      date: s.date,
      totalUsd: s.totalUsd,
      tradeInUsd: s.tradeInUsd,
      items: s.items.map((i) => i.description),
      warrantyUntil: hasUsed ? addMonths(s.date, WARRANTY_MONTHS) : null,
    });
    c.totalUsd += s.totalUsd;
    c.profitUsd += s.profitUsd;
    // Nombres y teléfonos con los que figura en sus ventas (para buscarlo)
    c.aliases = [...new Set([...(c.aliases ?? []), s.customerName, s.customerPhone].filter(Boolean))];
    map.set(key, c);
  }

  const now = new Date();
  let list = [...map.values()].map((c) => {
    const last = c.sales[0]?.date ?? null;
    const activeWarranty = c.sales.map((s) => s.warrantyUntil).filter((d) => d && d > now).sort((a, b) => b - a)[0] ?? null;
    return { ...c, totalUsd: round2(c.totalUsd), profitUsd: round2(c.profitUsd), purchases: c.sales.length, lastPurchase: last, warrantyUntil: activeWarranty };
  });
  if (q) {
    const needle = q.toLowerCase();
    list = list.filter((c) => [c.name, c.email, c.phone, c.town, ...(c.aliases ?? [])].filter(Boolean).join(' ').toLowerCase().includes(needle));
  }
  return list.sort((a, b) => (b.lastPurchase ?? 0) - (a.lastPurchase ?? 0) || a.name.localeCompare(b.name));
}

// ── Clientes cargados desde una venta ───────────────────────

const customerSelect = { id: true, name: true, email: true, phone: true, _count: { select: { purchases: true } }, purchases: { orderBy: { date: 'desc' }, take: 1, select: { date: true } } };
const brief = ({ _count, purchases, ...u }) => ({ ...u, sales: _count.purchases, lastPurchase: purchases[0]?.date ?? null, registered: Boolean(u.email) });

/** Clientes con nombre o teléfono parecido (para preguntar si es la misma persona). */
export async function similarCustomers({ name, phone }) {
  const people = await prisma.user.findMany({ where: { role: 'CUSTOMER' }, select: customerSelect });
  return findMatches({ name, phone }, people.map(brief));
}

/**
 * El cliente de una venta: el elegido (`customerId`), o uno con el mismo
 * nombre o teléfono, o uno nuevo. Con `newCustomer` se crea uno nuevo aunque
 * haya otro igual (el admin dijo que es otra persona).
 */
export async function resolveCustomer(db, { customerId, customerName, customerPhone, newCustomer }) {
  if (customerId) return customerId;
  if (!customerName?.trim()) return null;
  if (!newCustomer) {
    const people = await db.user.findMany({ where: { role: 'CUSTOMER' }, select: { id: true, name: true, phone: true } });
    const same = people.find((p) => matchLevel({ name: customerName, phone: customerPhone }, p) === 'same');
    if (same) {
      if (customerPhone && !same.phone) await db.user.update({ where: { id: same.id }, data: { phone: customerPhone } });
      return same.id;
    }
  }
  const created = await db.user.create({ data: { name: customerName.trim(), phone: customerPhone || null, role: 'CUSTOMER' } });
  return created.id;
}
