import { prisma } from '../lib/prisma.js';
import { HttpError, notFound } from '../lib/httpError.js';
import { moneyText, round2, toBoth } from '../lib/money.js';
import { recountStock } from './stockService.js';
import { purchaseDebt, purchaseTotal, recomputePurchase, settlePayment } from './settlement.js';

/** Devuelve el id del producto: el existente o uno nuevo creado en la misma transacción. */
export async function resolveProduct(tx, { productId, newProduct }, fallbackPriceUsd) {
  if (productId) {
    const p = await tx.product.findUnique({ where: { id: productId } });
    if (!p) throw new HttpError(400, 'Revisá los datos enviados', { productId: 'Ese producto no existe' });
    return p.id;
  }
  const cat = await tx.category.findUnique({ where: { id: newProduct.categoryId } });
  if (!cat) throw new HttpError(400, 'Revisá los datos enviados', { categoryId: 'Esa categoría no existe' });
  // Sin publicar: en la web solo aparece lo que el dueño carga o publica desde Productos
  // (ej. un canje entra al stock pero no se muestra hasta que le pongan precio y lo publiquen)
  const created = await tx.product.create({
    data: { ...newProduct, priceUsd: newProduct.priceUsd ?? fallbackPriceUsd ?? 0, stock: 0, active: false },
  });
  return created.id;
}

const include = {
  units: {
    orderBy: { id: 'asc' },
    include: { product: { select: { id: true, name: true, capacity: true, color: true } }, saleItem: { select: { saleId: true } } },
  },
  payments: {
    orderBy: [{ date: 'asc' }, { id: 'asc' }],
    include: { unit: { include: { product: { select: { id: true, name: true, capacity: true, color: true } } } } },
  },
  sale: { select: { id: true, customerName: true } },
};

// Agrega lo que falta pagar (en la moneda de la deuda: la de la compra o la acordada)
const withBalance = (p) => {
  if (!p) return p;
  const d = purchaseDebt(p);
  return { ...p, total: purchaseTotal(p), debt: d.total, balanceCurrency: d.currency, balance: d.balance };
};

export async function addPayment(tx, purchase, input) {
  if (input.kind === 'DEVICE') {
    const unit = await tx.unit.findUnique({ where: { id: input.unitId } });
    if (!unit) throw new HttpError(400, 'Revisá los datos enviados', { unitId: 'Esa unidad no existe' });
    if (unit.status !== 'IN_STOCK') throw new HttpError(409, 'Ese equipo ya no está en stock');
    if (unit.costUsd == null) throw new HttpError(409, 'Cargale el costo a ese equipo (en Stock) antes de usarlo como pago');
    const amountArs = unit.costArs ?? round2(unit.costUsd * purchase.rate);
    const covers = (purchase.debtCurrency ?? purchase.currency) === 'USD' ? unit.costUsd : amountArs;
    if (purchase.balance != null && covers > purchase.balance + 0.01) {
      throw new HttpError(400, 'Revisá los datos enviados', { unitId: `Ese equipo vale más de lo que le debés (${moneyText(purchase.balance, purchase.debtCurrency ?? purchase.currency)})` });
    }
    await tx.unit.update({ where: { id: unit.id }, data: { status: 'GIVEN' } });
    await tx.purchasePayment.create({
      data: {
        purchaseId: purchase.id,
        date: input.date,
        kind: 'DEVICE',
        currency: 'USD',
        rate: purchase.rate,
        amount: unit.costUsd,
        amountUsd: unit.costUsd,
        amountArs,
        covers,
        unitId: unit.id,
        note: input.note ?? null,
      },
    });
    return unit.productId;
  }
  const s = settlePayment({ amount: input.amount, currency: input.currency, rate: input.rate ?? purchase.rate, covers: input.covers }, purchase.debtCurrency ?? purchase.currency);
  // No se le puede pagar más de lo que se le debe (cuando se sabe el saldo)
  if (purchase.balance != null && s.covers > purchase.balance + 0.01) {
    throw new HttpError(400, 'Revisá los datos enviados', { amount: `Es más de lo que le debés (${moneyText(purchase.balance, purchase.debtCurrency ?? purchase.currency)})` });
  }
  await tx.purchasePayment.create({
    data: { purchaseId: purchase.id, date: input.date, kind: 'MONEY', currency: input.currency, amount: input.amount, note: input.note ?? null, salePaymentId: input.salePaymentId ?? null, ...s },
  });
  return null;
}

export async function createPurchase({ date, supplier, supplierId, currency, rate, note, items, paid }) {
  if (supplierId) {
    const s = await prisma.supplier.findUnique({ where: { id: supplierId } });
    if (!s) throw new HttpError(400, 'Revisá los datos enviados', { supplierId: 'Ese proveedor no existe' });
    supplier ||= s.name;
  }
  const result = await prisma.$transaction(async (tx) => {
    const purchase = await tx.purchase.create({ data: { date, supplier, supplierId: supplierId ?? null, currency, rate, note, totalUsd: 0, totalArs: 0 } });
    const touched = [];
    let total = 0;
    for (const item of items) {
      const productId = await resolveProduct(tx, item, item.listPriceUsd);
      touched.push(productId);
      const cost = toBoth(item.unitCost, currency, rate);
      for (let i = 0; i < item.quantity; i += 1) {
        await tx.unit.create({
          data: { productId, purchaseId: purchase.id, costUsd: cost.usd, costArs: cost.ars, listPriceUsd: item.listPriceUsd ?? null, serial: item.serials?.[i] || null },
        });
        total += item.unitCost;
      }
    }
    // Pagada en el momento (lo de siempre) o con deuda y quizás un primer pago
    const mode = paid?.mode ?? 'FULL';
    if (mode === 'FULL' && total > 0) await addPayment(tx, { id: purchase.id, currency, rate }, { date, amount: round2(total), currency, rate });
    if (mode === 'PENDING' && paid.firstPayment) await addPayment(tx, { id: purchase.id, currency, rate }, paid.firstPayment);
    await recomputePurchase(tx, purchase.id);
    await recountStock(tx, touched);
    return tx.purchase.findUnique({ where: { id: purchase.id }, include });
  });
  return withBalance(result);
}

export async function listPurchases({ from, to, pending } = {}) {
  const list = await prisma.purchase.findMany({
    // Los canjes no son compras: se ven en su venta y, si se los quedaron, en Stock
    where: { date: { gte: from, lte: to }, kind: 'PURCHASE' },
    orderBy: [{ date: 'desc' }, { id: 'desc' }],
    include,
  });
  const out = list.map(withBalance);
  return pending ? out.filter((p) => p.balance > 0.009) : out;
}

export async function getPurchase(id) {
  const p = await prisma.purchase.findUnique({ where: { id }, include });
  if (!p) throw notFound('Compra');
  return withBalance(p);
}

export async function updatePurchase(id, data) {
  if (data.debtAmount != null) {
    const p = await getPurchase(id);
    if (!p.debtCurrency) throw new HttpError(409, 'Esta compra no tiene un saldo acordado');
  }
  await prisma.$transaction(async (tx) => {
    await tx.purchase.update({ where: { id }, data });
    if (data.debtAmount != null) await recomputePurchase(tx, id);
  });
  return getPurchase(id);
}

export async function createPurchasePayment(purchaseId, input) {
  const purchase = await getPurchase(purchaseId);
  if (purchase.kind === 'TRADE_IN') throw new HttpError(409, 'Este equipo entró en un canje: no tiene deuda');
  await prisma.$transaction(async (tx) => {
    const productId = await addPayment(tx, purchase, input);
    await recomputePurchase(tx, purchaseId);
    if (productId) await recountStock(tx, [productId]);
  });
  return getPurchase(purchaseId);
}

/**
 * Lo que se le debe HOY al proveedor, puesto a mano (ej. "USD 340" o
 * "$620.000, a medida que me paga el cliente"). Los pagos ya hechos se
 * conservan: cada uno pasa a contar en esa moneda (con su cotización) y la
 * deuda queda = lo que se debe hoy + lo ya pagado.
 */
export async function setPurchaseDebt(purchaseId, { currency, amount, plan }) {
  const purchase = await getPurchase(purchaseId);
  if (purchase.kind === 'TRADE_IN') throw new HttpError(409, 'Este equipo entró en un canje: no tiene deuda');
  const owedNow =
    amount ?? (currency === purchase.balanceCurrency ? purchase.balance : round2(currency === 'ARS' ? purchase.balance * purchase.rate : purchase.balance / purchase.rate));
  await prisma.$transaction(async (tx) => {
    let paid = 0;
    for (const p of purchase.payments) {
      const covers = p.kind === 'MONEY' && p.currency === currency ? p.amount : currency === 'USD' ? p.amountUsd : p.amountArs;
      paid += covers;
      if (covers !== p.covers) await tx.purchasePayment.update({ where: { id: p.id }, data: { covers } });
    }
    await tx.purchase.update({
      where: { id: purchaseId },
      data: { debtCurrency: currency, debtAmount: round2(owedNow + paid), ...(plan !== undefined && { paymentPlan: plan }) },
    });
    await recomputePurchase(tx, purchaseId);
  });
  return getPurchase(purchaseId);
}

export async function deletePurchasePayment(purchaseId, paymentId) {
  const pay = await prisma.purchasePayment.findUnique({ where: { id: paymentId } });
  if (!pay || pay.purchaseId !== purchaseId) throw notFound('Pago');
  await prisma.$transaction(async (tx) => {
    await tx.purchasePayment.delete({ where: { id: paymentId } });
    if (pay.unitId) {
      // El equipo entregado vuelve al stock
      const unit = await tx.unit.update({ where: { id: pay.unitId }, data: { status: 'IN_STOCK' } });
      await recountStock(tx, [unit.productId]);
    }
    await recomputePurchase(tx, purchaseId);
  });
  return getPurchase(purchaseId);
}

export async function deletePurchase(id) {
  const p = await getPurchase(id);
  if (p.kind === 'TRADE_IN') throw new HttpError(409, `Es el canje de la venta #${p.sale?.id}: se borra borrando esa venta.`);
  const used = p.units.filter((u) => u.status !== 'IN_STOCK').length;
  if (used) throw new HttpError(409, `${used} unidad${used === 1 ? '' : 'es'} de esta compra ya se vendi${used === 1 ? 'ó o entregó' : 'eron o entregaron'}. Borrá esas ventas o pagos primero.`);
  await prisma.$transaction(async (tx) => {
    // Los equipos que se le habían dado al proveedor vuelven al stock
    const given = p.payments.filter((x) => x.unitId).map((x) => x.unitId);
    if (given.length) await tx.unit.updateMany({ where: { id: { in: given } }, data: { status: 'IN_STOCK' } });
    await tx.purchase.delete({ where: { id } }); // unidades y pagos en cascada
    await recountStock(tx, [...p.units.map((u) => u.productId), ...p.payments.filter((x) => x.unit).map((x) => x.unit.productId)]);
  });
}
