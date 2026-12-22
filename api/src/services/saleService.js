import { prisma } from '../lib/prisma.js';
import { HttpError, notFound } from '../lib/httpError.js';
import { moneyText, round2, toBoth } from '../lib/money.js';
import { recountStock } from './stockService.js';
import { resolveProduct } from './purchaseService.js';
import { productLabel } from './productService.js';
import { resolveCustomer } from './customerService.js';
import { purchaseDebt, recomputePurchase, recomputeSale, settlePayment } from './settlement.js';
import { addPayment as addPurchasePayment, createPurchase, createPurchasePayment, deletePurchase, deletePurchasePayment, getPurchase, setPurchaseDebt } from './purchaseService.js';

const include = {
  items: {
    orderBy: { id: 'asc' },
    include: { product: { select: { id: true, name: true, capacity: true, color: true, condition: true } }, unit: { select: { id: true, serial: true } } },
  },
  tradeIn: {
    include: {
      units: {
        include: {
          product: { select: { id: true, name: true, capacity: true, color: true } },
          givenIn: { select: { purchase: { select: { id: true, supplier: true } } } }, // se le dio a un proveedor
          saleItem: { select: { saleId: true } }, // se vendió
        },
      },
    },
  },
  customer: { select: { id: true, name: true, email: true, phone: true } },
  payments: { orderBy: [{ date: 'asc' }, { id: 'asc' }] },
};

// Agrega lo que falta cobrar (en la moneda acordada)
const withBalance = (s) => (s ? { ...s, balance: Math.max(0, round2(s.balanceAmount - s.collectedAmount)) } : s);

// Venta por proveedor: lo que se le debe al proveedor por esa venta
async function withSupplier(sales) {
  const ids = sales.map((s) => s.linkedPurchaseId).filter(Boolean);
  if (!ids.length) return sales;
  const purchases = await prisma.purchase.findMany({ where: { id: { in: ids } } });
  const byId = new Map(purchases.map((p) => [p.id, p]));
  return sales.map((s) => {
    const p = byId.get(s.linkedPurchaseId);
    if (!p) return s;
    const d = purchaseDebt(p);
    return { ...s, supplierDebt: { purchaseId: p.id, supplier: p.supplier, currency: d.currency, total: d.total, paid: d.paid, balance: d.balance, plan: p.paymentPlan } };
  });
}

async function addPayment(tx, sale, input) {
  const s = settlePayment({ amount: input.amount, currency: input.currency, rate: input.rate ?? sale.rate, covers: input.covers }, sale.balanceCurrency);
  // No se puede cobrar más de lo que falta
  const left = round2(sale.balanceAmount - (sale.collectedAmount ?? 0));
  if (s.covers > left + 0.01) {
    throw new HttpError(400, 'Revisá los datos enviados', { amount: `Es más de lo que falta cobrar (${moneyText(left, sale.balanceCurrency)})` });
  }
  return tx.salePayment.create({
    data: { saleId: sale.id, date: input.date, currency: input.currency, amount: input.amount, method: input.method ?? null, note: input.note ?? null, ...s },
  });
}

/**
 * Venta: marca como vendidas las unidades y, si hubo canje, carga el equipo
 * recibido como compra (kind TRADE_IN). Lo que falta pagar puede quedar
 * pendiente, acordado en otra moneda, y cobrarse en cuotas.
 */
export async function createSale({ items, tradeIn, currency, rate, customerId, customerName, customerPhone, newCustomer, collect, ...rest }) {
  if (customerId) {
    const u = await prisma.user.findUnique({ where: { id: customerId } });
    if (!u) throw new HttpError(400, 'Revisá los datos enviados', { customerId: 'Ese cliente no existe' });
    customerName ||= u.name;
    customerPhone ||= u.phone;
  }

  const created = await prisma.$transaction(async (tx) => {
    // Si no está cargado como cliente, se crea (o se une al que tiene el mismo nombre o teléfono)
    const buyerId = await resolveCustomer(tx, { customerId, customerName, customerPhone, newCustomer });
    const lines = [];
    const touched = [];
    for (const item of items) {
      const price = toBoth(item.price, currency, rate);
      if (item.unitId) {
        const unit = await tx.unit.findUnique({ where: { id: item.unitId }, include: { product: true } });
        if (!unit) throw new HttpError(400, 'Revisá los datos enviados', { unitId: 'Esa unidad no existe' });
        // Marca vendida solo si sigue en stock (evita vender dos veces la misma)
        const { count } = await tx.unit.updateMany({ where: { id: unit.id, status: 'IN_STOCK' }, data: { status: 'SOLD' } });
        if (!count) throw new HttpError(409, `${productLabel(unit.product)} (unidad #${unit.id}) ya no está en stock`);
        touched.push(unit.productId);
        lines.push({ unitId: unit.id, productId: unit.productId, description: item.description || productLabel(unit.product), priceUsd: price.usd, priceArs: price.ars, costUsd: unit.costUsd });
      } else {
        const cost = item.cost != null ? toBoth(item.cost, currency, rate).usd : null;
        lines.push({ description: item.description, priceUsd: price.usd, priceArs: price.ars, costUsd: cost });
      }
    }

    const totalUsd = round2(lines.reduce((s, l) => s + l.priceUsd, 0));
    const tradeValue = tradeIn ? toBoth(tradeIn.value, currency, rate) : null;
    const dueUsd = round2(totalUsd - (tradeValue?.usd ?? 0));

    // Saldo a cobrar: por defecto en la moneda de la venta; si va a pagar en
    // la otra moneda, se convierte con la cotización de la venta (o lo acordado)
    const mode = collect?.mode ?? 'FULL';
    const balanceCurrency = mode === 'PENDING' ? (collect.balanceCurrency ?? currency) : currency;
    const computed = balanceCurrency === 'USD' ? dueUsd : round2(dueUsd * rate);
    const balanceAmount = Math.max(0, mode === 'PENDING' && collect.balanceAmount != null ? collect.balanceAmount : computed);

    const sale = await tx.sale.create({
      data: {
        ...rest,
        currency,
        rate,
        customerId: buyerId,
        customerName,
        customerPhone,
        totalUsd,
        totalArs: 0,
        costUsd: 0,
        profitUsd: 0,
        profitArs: 0,
        tradeInUsd: tradeValue?.usd ?? 0,
        balanceCurrency,
        balanceAmount,
        paymentPlan: collect?.plan ?? null,
        items: { create: lines },
      },
    });

    if (mode === 'FULL' && balanceAmount > 0) {
      await addPayment(tx, sale, { date: rest.date, amount: balanceAmount, currency: balanceCurrency, rate, method: rest.paymentMethod });
    }
    if (mode === 'PENDING' && collect.firstPayment) await addPayment(tx, sale, collect.firstPayment);

    if (tradeIn) {
      const productId = await resolveProduct(tx, tradeIn, tradeIn.listPriceUsd);
      await tx.purchase.create({
        data: {
          date: rest.date,
          kind: 'TRADE_IN',
          supplier: customerName ?? null,
          currency,
          rate,
          totalUsd: tradeValue.usd,
          totalArs: tradeValue.ars,
          paidAmount: currency === 'USD' ? tradeValue.usd : tradeValue.ars,
          note: tradeIn.note ?? null,
          saleId: sale.id,
          units: { create: { productId, costUsd: tradeValue.usd, costArs: tradeValue.ars, listPriceUsd: tradeIn.listPriceUsd ?? null, serial: tradeIn.serial ?? null } },
        },
      });
      touched.push(productId);
    }

    await recomputeSale(tx, sale.id);
    await recountStock(tx, touched);
    return tx.sale.findUnique({ where: { id: sale.id }, include });
  });
  return withBalance(created);
}

export async function listSales({ from, to, pending } = {}) {
  const list = await prisma.sale.findMany({ where: { date: { gte: from, lte: to } }, orderBy: [{ date: 'desc' }, { id: 'desc' }], include });
  const out = await withSupplier(list.map(withBalance));
  return pending ? out.filter((s) => s.balance > 0.009) : out;
}

export async function getSale(id) {
  const s = await prisma.sale.findUnique({ where: { id }, include });
  if (!s) throw notFound('Venta');
  return (await withSupplier([withBalance(s)]))[0];
}

/**
 * Lo que el cliente debe HOY, puesto a mano. Los cobros ya hechos se
 * conservan (pasan a contar en esa moneda) y lo acordado queda = lo que
 * debe hoy + lo ya cobrado.
 */
export async function setSaleOwed(id, { currency, amount, plan }) {
  const sale = await getSale(id);
  await prisma.$transaction(async (tx) => {
    let paid = 0;
    for (const p of sale.payments) {
      const covers = p.currency === currency ? p.amount : currency === 'USD' ? p.amountUsd : p.amountArs;
      paid += covers;
      if (covers !== p.covers) await tx.salePayment.update({ where: { id: p.id }, data: { covers } });
    }
    await tx.sale.update({
      where: { id },
      data: { balanceCurrency: currency, balanceAmount: round2(amount + paid), ...(plan !== undefined && { paymentPlan: plan }) },
    });
    await recomputeSale(tx, id);
  });
  return getSale(id);
}

/**
 * Corrige una venta: datos del cliente, fecha, nota, plan, monto acordado y
 * precio de cada ítem. Si cambia el precio y no se indica otro monto
 * acordado, lo que falta cobrar se ajusta por la diferencia.
 */
export async function updateSale(id, { items, newCustomer, ...data }) {
  const sale = await getSale(id);
  await prisma.$transaction(async (tx) => {
    // Cliente: si cambió el nombre, se une a su ficha (o se crea)
    if (data.customerName !== undefined && data.customerId === undefined && data.customerName !== sale.customerName) {
      data.customerId = await resolveCustomer(tx, { customerName: data.customerName, customerPhone: data.customerPhone ?? sale.customerPhone, newCustomer });
    }
    if (items?.length) {
      let delta = 0;
      for (const { id: itemId, price } of items) {
        const it = sale.items.find((x) => x.id === itemId);
        if (!it) throw new HttpError(400, 'Revisá los datos enviados', { items: 'Ese ítem no es de esta venta' });
        const p = toBoth(price, sale.currency, sale.rate);
        delta += p.usd - it.priceUsd;
        await tx.saleItem.update({ where: { id: itemId }, data: { priceUsd: p.usd, priceArs: p.ars } });
      }
      data.totalUsd = round2(sale.totalUsd + delta);
      if (data.balanceAmount === undefined && delta) {
        const inBalance = sale.balanceCurrency === 'USD' ? delta : delta * sale.rate;
        data.balanceAmount = Math.max(0, round2(sale.balanceAmount + inBalance));
      }
    }
    if (data.balanceAmount !== undefined && data.balanceAmount < sale.collectedAmount - 0.01) {
      throw new HttpError(400, 'Revisá los datos enviados', { balanceAmount: `Ya cobraste ${moneyText(sale.collectedAmount, sale.balanceCurrency)}: el monto acordado no puede ser menor` });
    }
    await tx.sale.update({ where: { id }, data });
    await recomputeSale(tx, id);
  });
  return getSale(id);
}

/**
 * Cobro al cliente. En una venta por proveedor puede llevar el pago al
 * proveedor (`supplierAmount`, misma moneda y fecha): se le paga a medida
 * que paga el cliente y se descuenta de lo que se le debe.
 */
export async function createSalePayment(saleId, { supplierAmount, ...input }) {
  const sale = await getSale(saleId);
  const purchase = supplierAmount && sale.linkedPurchaseId ? await getPurchase(sale.linkedPurchaseId) : null;
  if (supplierAmount && !purchase) throw new HttpError(409, 'Esta venta no es por proveedor');
  await prisma.$transaction(async (tx) => {
    const pay = await addPayment(tx, sale, input);
    if (purchase) {
      await addPurchasePayment(tx, purchase, { date: input.date, amount: supplierAmount, currency: input.currency, rate: input.rate, salePaymentId: pay.id, note: 'Junto con el cobro al cliente' }).catch((err) => {
        if (err.fields?.amount) err.fields = { supplierAmount: `Al proveedor: ${err.fields.amount.charAt(0).toLowerCase()}${err.fields.amount.slice(1)}` };
        throw err;
      });
      await recomputePurchase(tx, purchase.id); // también recalcula la venta
    }
    await recomputeSale(tx, saleId);
  });
  return getSale(saleId);
}

export async function deleteSalePayment(saleId, paymentId) {
  const pay = await prisma.salePayment.findUnique({ where: { id: paymentId } });
  if (!pay || pay.saleId !== saleId) throw notFound('Cobro');
  await prisma.$transaction(async (tx) => {
    await tx.salePayment.delete({ where: { id: paymentId } });
    // Si con ese cobro se le pagó al proveedor, ese pago también se borra
    const mirrored = await tx.purchasePayment.findMany({ where: { salePaymentId: paymentId } });
    if (mirrored.length) {
      await tx.purchasePayment.deleteMany({ where: { salePaymentId: paymentId } });
      for (const id of new Set(mirrored.map((m) => m.purchaseId))) await recomputePurchase(tx, id);
    }
    await recomputeSale(tx, saleId);
  });
  return getSale(saleId);
}

/**
 * Venta por proveedor: el equipo lo tiene el proveedor. En un paso:
 * compra al proveedor (a costo) → venta al cliente → canje → pago al proveedor.
 * Si algo falla en el medio, se deshace lo creado.
 */
export async function createSupplierSale({ productId, supplierId, cost, price, tradeIn, supplierPaid, ...rest }) {
  const collectFirst = rest.collect?.mode === 'PENDING' && rest.collect.firstPayment;
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new HttpError(400, 'Revisá los datos enviados', { productId: 'Ese producto no existe' });
  const sid = supplierId ?? product.supplierId;
  if (!sid) throw new HttpError(400, 'Revisá los datos enviados', { supplierId: 'Elegí el proveedor (o cargalo en el producto)' });

  const { date, currency, rate } = rest;
  if (tradeIn && tradeIn.keeper !== 'US' && tradeIn.value > cost) {
    throw new HttpError(400, 'Revisá los datos enviados', {
      'tradeIn.value': 'El canje vale más que el costo: si se lo queda el proveedor, te tendría que dar plata. Elegí "Me lo quedo yo" o revisá los montos.',
    });
  }
  const purchase = await createPurchase({ date, supplierId: sid, currency, rate, items: [{ productId, quantity: 1, unitCost: cost, listPriceUsd: product.priceUsd }], paid: { mode: 'PENDING' } });
  let sale = null;
  try {
    const { keeper, ...trade } = tradeIn ?? {};
    sale = await createSale({ ...rest, items: [{ unitId: purchase.units[0].id, price }], tradeIn: tradeIn ? trade : null, linkedPurchaseId: purchase.id });
    // El equipo del canje se lo queda el proveedor: paga parte del costo
    if (tradeIn && keeper !== 'US') {
      await createPurchasePayment(purchase.id, { kind: 'DEVICE', date, unitId: sale.tradeIn.units[0].id });
    }
    const p = await getPurchase(purchase.id);
    if ((supplierPaid?.mode ?? 'FULL') === 'FULL' && p.balance > 0) {
      await createPurchasePayment(purchase.id, { date, amount: p.balance, currency, rate });
    } else if (supplierPaid?.mode === 'PENDING') {
      // Saldo acordado con el proveedor (ej. en pesos, a medida que paga el cliente)
      if (supplierPaid.balanceCurrency && p.balance > 0) {
        await setPurchaseDebt(purchase.id, { currency: supplierPaid.balanceCurrency, amount: supplierPaid.balanceAmount, plan: supplierPaid.plan });
      }
      // Si el cliente dejó una seña y se le pasa al proveedor, quedan unidos
      const first = sale.payments[0];
      if (supplierPaid.firstPayment) {
        await createPurchasePayment(purchase.id, { ...supplierPaid.firstPayment, salePaymentId: collectFirst && first ? first.id : undefined });
      }
    }
  } catch (err) {
    if (sale) await deleteSale(sale.id).catch(() => {});
    else await deletePurchase(purchase.id).catch(() => {});
    throw err;
  }
  return getSale(sale.id);
}

/** Borra la venta: las unidades vuelven al stock y se deshace el canje. */
export async function deleteSale(id) {
  let sale = await getSale(id);
  // Venta por proveedor: primero vuelve el equipo que se le dio al proveedor
  // (después se borra la compra); recién entonces se relee la venta
  if (sale.linkedPurchaseId) {
    const p = await getPurchase(sale.linkedPurchaseId).catch(() => null);
    for (const pay of p?.payments ?? []) if (pay.kind === 'DEVICE') await deletePurchasePayment(p.id, pay.id);
    sale = await getSale(id);
  }
  const tradeUnits = sale.tradeIn?.units ?? [];
  if (tradeUnits.some((u) => u.status !== 'IN_STOCK')) {
    throw new HttpError(409, 'El equipo que entró en este canje ya se vendió o se le dio a un proveedor. Deshacé eso primero.');
  }
  await prisma.$transaction(async (tx) => {
    const unitIds = sale.items.map((i) => i.unitId).filter(Boolean);
    if (unitIds.length) await tx.unit.updateMany({ where: { id: { in: unitIds } }, data: { status: 'IN_STOCK' } });
    await tx.sale.delete({ where: { id } }); // ítems, cobros y compra del canje en cascada
    await recountStock(tx, [...sale.items.map((i) => i.productId), ...tradeUnits.map((u) => u.productId)]);
  });
  if (sale.linkedPurchaseId) await deletePurchase(sale.linkedPurchaseId).catch(() => {});
}
