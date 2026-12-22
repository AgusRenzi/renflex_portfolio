import { prisma } from '../lib/prisma.js';
import { HttpError, notFound } from '../lib/httpError.js';
import { round2 } from '../lib/money.js';
import { purchaseDebt, recomputePurchase } from './settlement.js';
import { addPayment } from './purchaseService.js';
import { unitsLabel } from './productService.js';

/** Proveedores con lo que se les debe, lo que se les compró y la ganancia que dejaron. */
export async function listSuppliers({ includeInactive = false } = {}) {
  const suppliers = await prisma.supplier.findMany({
    where: includeInactive ? {} : { active: true },
    orderBy: [{ active: 'desc' }, { name: 'asc' }],
    include: {
      _count: { select: { products: { where: { active: true } } } },
      purchases: {
        select: { id: true, date: true, currency: true, rate: true, totalUsd: true, paidAmount: true, debtCurrency: true, debtAmount: true, units: { select: { id: true, saleItem: { select: { priceUsd: true, costUsd: true } } } } },
      },
    },
  });
  return suppliers.map(({ purchases, _count, ...s }) => {
    const owed = { USD: 0, ARS: 0 };
    let boughtUsd = 0;
    let soldUnits = 0;
    let profitUsd = 0;
    for (const p of purchases) {
      const debt = purchaseDebt(p);
      owed[debt.currency] += debt.balance;
      boughtUsd += p.totalUsd;
      for (const u of p.units) {
        if (u.saleItem) {
          soldUnits += 1;
          profitUsd += u.saleItem.priceUsd - (u.saleItem.costUsd ?? 0);
        }
      }
    }
    const last = purchases.reduce((d, p) => (!d || p.date > d ? p.date : d), null);
    return {
      ...s,
      products: _count.products,
      purchases: purchases.length,
      owed: { USD: round2(owed.USD), ARS: round2(owed.ARS) },
      boughtUsd: round2(boughtUsd),
      soldUnits,
      profitUsd: round2(profitUsd),
      lastPurchase: last,
    };
  });
}

export async function getSupplier(id) {
  const s = await prisma.supplier.findUnique({ where: { id } });
  if (!s) throw notFound('Proveedor');
  return s;
}

export function createSupplier(data) {
  return prisma.supplier.create({ data });
}

export function updateSupplier(id, data) {
  return prisma.supplier.update({ where: { id }, data });
}

export async function deleteSupplier(id) {
  const [purchases, products] = await Promise.all([prisma.purchase.count({ where: { supplierId: id } }), prisma.product.count({ where: { supplierId: id } })]);
  if (purchases || products) throw new HttpError(409, 'Tiene compras o productos asociados: desactivalo en vez de borrarlo.');
  await prisma.supplier.delete({ where: { id } });
}

// ── Deudas con un proveedor ─────────────────────────────────

/** Compras que todavía se le deben, de la más vieja a la más nueva. */
export async function listSupplierDebts(id) {
  const supplier = await getSupplier(id);
  const purchases = await prisma.purchase.findMany({
    where: { supplierId: id, kind: 'PURCHASE' },
    orderBy: [{ date: 'asc' }, { id: 'asc' }],
    include: {
      units: { include: { product: { select: { name: true, capacity: true, color: true } } } },
      payments: { orderBy: [{ date: 'asc' }, { id: 'asc' }] },
    },
  });
  const sales = await prisma.sale.findMany({ where: { linkedPurchaseId: { in: purchases.map((p) => p.id) } }, select: { id: true, linkedPurchaseId: true, customerName: true } });
  const saleOf = new Map(sales.map((x) => [x.linkedPurchaseId, x]));
  const debts = purchases
    .map((p) => {
      const d = purchaseDebt(p);
      const sale = saleOf.get(p.id);
      return {
        purchaseId: p.id,
        date: p.date,
        rate: p.rate,
        description: unitsLabel(p.units.map((u) => u.product)) || 'Compra',
        sale: sale ? { id: sale.id, customerName: sale.customerName } : null,
        plan: p.paymentPlan,
        agreed: Boolean(p.debtCurrency),
        currency: d.currency,
        total: d.total,
        paid: d.paid,
        balance: d.balance,
        lastPayment: p.payments.at(-1)?.date ?? null,
      };
    });
  const open = debts.filter((d) => d.balance > 0.009);
  // Las últimas saldadas, por si alguna quedó en cero por error y hay que corregirla
  const settled = debts.filter((d) => d.balance <= 0.009).slice(-10).reverse();
  const owed = { USD: 0, ARS: 0 };
  for (const d of open) owed[d.currency] = round2(owed[d.currency] + d.balance);
  return { supplier, owed, debts: open, settled };
}

/** Lo que falta de una deuda, expresado en la moneda del pago. */
const inCurrency = (debt, currency, rate) => (debt.currency === currency ? debt.balance : round2(debt.currency === 'USD' ? debt.balance * rate : debt.balance / rate));

/**
 * Un pago al proveedor sin elegir deuda: se reparte de la deuda más vieja a
 * la más nueva. Si es en otra moneda que la deuda, se convierte con `rate`.
 */
export async function paySupplier(id, { date, amount, currency, rate, method, note }) {
  const { debts } = await listSupplierDebts(id);
  if (!debts.length) throw new HttpError(409, 'No le debés nada a este proveedor');
  const max = round2(debts.reduce((t, d) => t + inCurrency(d, currency, rate), 0));
  if (amount > max + 0.01) {
    throw new HttpError(400, 'Revisá los datos enviados', { amount: `Es más de lo que le debés: como mucho ${currency === 'USD' ? 'USD' : '$'} ${max.toLocaleString('es-AR')}` });
  }

  // Primero se arma el reparto; después se guarda todo junto
  const plan = [];
  let left = amount;
  for (const d of debts) {
    if (left <= 0.009) break;
    const due = inCurrency(d, currency, rate);
    const portion = round2(Math.min(left, due));
    const settles = portion >= due - 0.01;
    plan.push({
      purchaseId: d.purchaseId,
      description: d.description,
      input: { date, amount: portion, currency, rate, covers: d.currency !== currency && settles ? d.balance : undefined, note: [note, method].filter(Boolean).join(' · ') || null },
    });
    left = round2(left - portion);
  }

  await prisma.$transaction(async (tx) => {
    for (const step of plan) {
      const purchase = await tx.purchase.findUnique({ where: { id: step.purchaseId } });
      await addPayment(tx, purchase, step.input);
      await recomputePurchase(tx, purchase.id);
    }
  });
  const after = await listSupplierDebts(id);
  return { applied: plan.map((p) => ({ purchaseId: p.purchaseId, description: p.description, amount: p.input.amount, currency })), ...after };
}
