import { z } from 'zod';
import { CONDITIONS, amount, currency, dateSchema, optionalText, queryBool, rate } from './common.js';

const id = z.number().int().positive();
const priceUsd = z.number().int().min(0).max(100000);

// Producto nuevo creado al cargar una compra o un canje
const newProduct = z.strictObject({
  name: z.string({ error: 'Escribí el nombre del producto' }).trim().min(2, 'El nombre es muy corto').max(120),
  categoryId: id,
  condition: z.enum(CONDITIONS, { error: 'Elegí nuevo o usado' }),
  capacity: optionalText(60),
  color: optionalText(60),
  batteryHealth: z.number().int().min(0).max(100).nullish(),
  priceUsd: priceUsd.optional(),
  note: optionalText(80),
});

// Un producto existente (productId) o uno nuevo (newProduct)
const productRef = {
  productId: id.optional(),
  newProduct: newProduct.optional(),
};
const oneProduct = (d, ctx, path = []) => {
  if (!d.productId === !d.newProduct) {
    ctx.addIssue({ code: 'custom', path: [...path, 'productId'], message: 'Elegí un producto existente o cargá uno nuevo' });
  }
};

// ── Cobros y pagos ──────────────────────────────────────────
// Si la moneda del pago no es la de la deuda, va la cotización (rate) o
// cuánto cancela (covers) y la cotización sale sola.
export const paymentInput = z.strictObject({
  date: dateSchema,
  amount: amount.positive('Tiene que ser mayor a 0'),
  currency,
  rate: rate.optional(),
  covers: amount.positive().optional(),
  method: optionalText(40),
  note: optionalText(200),
});

// Cobro al cliente; en una venta por proveedor puede incluir el pago al proveedor
export const salePaymentInput = paymentInput.extend({ supplierAmount: amount.positive('Tiene que ser mayor a 0').optional() });

export const purchasePaymentInput = z.union([
  paymentInput.extend({ kind: z.literal('MONEY').optional() }),
  z.strictObject({ kind: z.literal('DEVICE'), date: dateSchema, unitId: id, note: optionalText(200) }),
]);

// Lo que se debe HOY (deuda corregida a mano)
export const owedNowInput = z.strictObject({ currency, amount, plan: optionalText(120) });

const settleMode = z.enum(['FULL', 'PENDING'], { error: 'Indicá si está pago o queda pendiente' });

// ── Compras ─────────────────────────────────────────────────
const purchaseItem = z
  .strictObject({
    ...productRef,
    quantity: z.number({ error: 'Indicá la cantidad' }).int().min(1, 'Mínimo 1').max(200),
    unitCost: amount, // en la moneda de la compra
    listPriceUsd: priceUsd.nullish(), // precio de venta previsto
    serials: z.array(z.string().trim().max(60)).max(200).optional(), // IMEI de cada unidad
  })
  .superRefine((d, ctx) => oneProduct(d, ctx));

export const purchaseCreate = z.strictObject({
  date: dateSchema,
  supplier: optionalText(80),
  supplierId: id.nullish(),
  currency,
  rate,
  note: optionalText(300),
  items: z.array(purchaseItem).min(1, 'Agregá al menos un producto').max(50),
  // Sin esto se toma como pagada en el momento
  paid: z.strictObject({ mode: settleMode, firstPayment: paymentInput.nullish() }).nullish(),
});

export const purchaseUpdate = z
  .strictObject({ date: dateSchema, supplier: optionalText(80), supplierId: id.nullish(), note: optionalText(300), paymentPlan: optionalText(120), debtAmount: amount })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'Mandá al menos un campo para actualizar');

// ── Ventas ──────────────────────────────────────────────────
const saleItem = z
  .strictObject({
    unitId: id.optional(), // una unidad del stock
    description: optionalText(120), // o un ítem libre (sin stock)
    cost: amount.nullish(), // costo del ítem libre, en la moneda de la venta
    price: amount, // precio de venta, en la moneda de la venta
  })
  .superRefine((d, ctx) => {
    if (!d.unitId && !d.description) ctx.addIssue({ code: 'custom', path: ['unitId'], message: 'Elegí una unidad del stock o escribí qué vendiste' });
  });

const tradeIn = z
  .strictObject({
    ...productRef,
    value: amount, // lo que se le reconoce, en la moneda de la venta
    listPriceUsd: priceUsd.nullish(),
    serial: optionalText(60),
    note: optionalText(200),
  })
  .superRefine((d, ctx) => oneProduct(d, ctx));

export const saleCreate = z.strictObject({
  date: dateSchema,
  customerName: optionalText(80),
  customerPhone: optionalText(30),
  customerId: id.nullish(),
  newCustomer: z.boolean().optional(), // es otra persona aunque haya un cliente con el mismo nombre
  currency,
  rate,
  paymentMethod: optionalText(40),
  note: optionalText(300),
  items: z.array(saleItem).min(1, 'Agregá al menos un producto').max(30),
  tradeIn: tradeIn.nullish(),
  // Sin esto se toma como cobrada en el momento
  collect: z
    .strictObject({
      mode: settleMode,
      balanceCurrency: currency.optional(), // en qué moneda va a pagar lo que falta
      balanceAmount: amount.optional(), // lo acordado (si no, se calcula)
      plan: optionalText(120),
      firstPayment: paymentInput.nullish(),
    })
    .nullish(),
});

export const saleUpdate = z
  .strictObject({
    date: dateSchema,
    customerName: optionalText(80),
    customerPhone: optionalText(30),
    customerId: id.nullish(),
    paymentMethod: optionalText(40),
    note: optionalText(300),
    paymentPlan: optionalText(120),
    balanceAmount: amount,
    newCustomer: z.boolean(),
    // Corregir el precio de cada ítem (en la moneda de la venta)
    items: z.array(z.strictObject({ id, price: amount })).min(1).max(30),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'Mandá al menos un campo para actualizar');

// ── Venta por proveedor ─────────────────────────────────────
// Se vende un equipo que tiene el proveedor: en el mismo paso se le compra
// a precio de costo. Si hay canje, el equipo lo puede quedar el proveedor
// (paga parte del costo) o ustedes (entra a su stock).
export const supplierSaleCreate = z.strictObject({
  date: dateSchema,
  productId: id,
  supplierId: id.nullish(), // si no, el del producto
  currency,
  rate,
  cost: amount, // lo que se le paga al proveedor, en `currency`
  price: amount, // lo que paga el cliente, en `currency`
  customerName: optionalText(80),
  customerPhone: optionalText(30),
  customerId: id.nullish(),
  newCustomer: z.boolean().optional(),
  paymentMethod: optionalText(40),
  note: optionalText(300),
  tradeIn: z
    .strictObject({
      productId: id.optional(),
      newProduct: newProduct.optional(),
      value: amount,
      listPriceUsd: priceUsd.nullish(),
      serial: optionalText(60),
      keeper: z.enum(['SUPPLIER', 'US'], { error: 'Indicá quién se queda el equipo' }).default('SUPPLIER'),
    })
    .superRefine((d, ctx) => oneProduct(d, ctx))
    .nullish(),
  collect: z
    .strictObject({ mode: settleMode, balanceCurrency: currency.optional(), balanceAmount: amount.optional(), plan: optionalText(120), firstPayment: paymentInput.nullish() })
    .nullish(),
  // Lo que se le debe al proveedor después del canje: pagado o pendiente,
  // con saldo acordado en otra moneda y plan (ej. "a medida que paga el cliente")
  supplierPaid: z
    .strictObject({ mode: settleMode, balanceCurrency: currency.optional(), balanceAmount: amount.optional(), plan: optionalText(120), firstPayment: paymentInput.nullish() })
    .nullish(),
});

// ── Unidades ────────────────────────────────────────────────
export const unitUpdate = z
  .strictObject({
    cost: amount.nullable(), // null = sin costo
    currency,
    rate,
    listPriceUsd: priceUsd.nullable(),
    serial: optionalText(60),
    note: optionalText(200),
  })
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'Mandá al menos un campo para actualizar')
  .refine((d) => d.cost == null || (d.currency && d.rate), { message: 'Indicá moneda y cotización del costo', path: ['currency'] });

// ── Gastos y retiros ────────────────────────────────────────
const movement = {
  date: dateSchema,
  currency,
  rate,
  amount: amount.positive('Tiene que ser mayor a 0'),
};

export const expenseCreate = z.strictObject({
  ...movement,
  category: z.string({ error: 'Elegí o escribí una categoría' }).trim().min(2, 'Elegí o escribí una categoría').max(40),
  description: optionalText(200),
});
export const expenseUpdate = expenseCreate.partial().refine((d) => Object.keys(d).length > 0, 'Mandá al menos un campo para actualizar');

export const withdrawalCreate = z.strictObject({
  ...movement,
  partnerId: id,
  note: optionalText(200),
});
export const withdrawalUpdate = withdrawalCreate.partial().refine((d) => Object.keys(d).length > 0, 'Mandá al menos un campo para actualizar');

// ── Filtros por período ─────────────────────────────────────
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Mes inválido (AAAA-MM)');
export const rangeQuery = z
  .object({ from: month.optional(), to: month.optional(), pending: queryBool.optional() })
  .refine((d) => !d.from || !d.to || d.from <= d.to, { message: 'El mes inicial tiene que ser anterior al final', path: ['from'] });
