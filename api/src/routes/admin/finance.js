import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middlewares/validate.js';
import { idParams } from '../../schemas/common.js';
import {
  expenseCreate,
  salePaymentInput,
  owedNowInput,
  purchasePaymentInput,
  expenseUpdate,
  purchaseCreate,
  purchaseUpdate,
  rangeQuery,
  saleCreate,
  supplierSaleCreate,
  saleUpdate,
  unitUpdate,
  withdrawalCreate,
  withdrawalUpdate,
} from '../../schemas/finance.js';
import * as purchases from '../../services/purchaseService.js';
import * as sales from '../../services/saleService.js';
import * as stock from '../../services/stockService.js';
import * as ledger from '../../services/ledgerService.js';
import { getStats, resolveRange } from '../../services/statsService.js';
import { getBlueRate, setMargin } from '../../services/fxService.js';
import { getMoneyOverview } from '../../services/moneyService.js';
import { listTransactions } from '../../services/transactionService.js';

export const financeRouter = Router();
const byId = validate({ params: idParams });

// Filtro opcional por meses (?from=2026-01&to=2026-10); sin filtro, todo
const period = (q) => ({
  ...(q.from || q.to ? (({ fromDate, toDate }) => ({ from: fromDate, to: toDate }))(resolveRange(q)) : {}),
  pending: q.pending,
});
const paymentParams = validate({ params: z.object({ id: z.coerce.number().int().positive(), paymentId: z.coerce.number().int().positive() }) });

// Transacciones: todos los movimientos del período, como una planilla
financeRouter.get('/transactions', validate({ query: rangeQuery }), async (req, res) => {
  res.json(await listTransactions(period(req.validated.query)));
});
// Pagos y cobros: quién debe y a quién se le debe
financeRouter.get('/money', async (_req, res) => {
  res.json(await getMoneyOverview());
});
financeRouter.get('/fx', async (_req, res) => {
  res.json(await getBlueRate());
});
// Margen que se le suma al blue de venta
const fxMargin = z.strictObject({ margin: z.number({ error: 'Poné el margen en pesos' }).min(0, 'No puede ser negativo').max(1000, 'Es demasiado') });
financeRouter.put('/fx', validate({ body: fxMargin }), async (req, res) => {
  res.json(await setMargin(req.validated.body.margin));
});

// ── Ventas ─────────────────────────────────────────────────
financeRouter.get('/sales', validate({ query: rangeQuery }), async (req, res) => {
  res.json(await sales.listSales(period(req.validated.query)));
});
financeRouter.get('/sales/:id', byId, async (req, res) => {
  res.json(await sales.getSale(req.validated.params.id));
});
financeRouter.post('/sales', validate({ body: saleCreate }), async (req, res) => {
  res.status(201).json(await sales.createSale(req.validated.body));
});
financeRouter.post('/sales/supplier', validate({ body: supplierSaleCreate }), async (req, res) => {
  res.status(201).json(await sales.createSupplierSale(req.validated.body));
});
financeRouter.patch('/sales/:id', validate({ params: idParams, body: saleUpdate }), async (req, res) => {
  res.json(await sales.updateSale(req.validated.params.id, req.validated.body));
});
financeRouter.delete('/sales/:id', byId, async (req, res) => {
  await sales.deleteSale(req.validated.params.id);
  res.status(204).end();
});
// Cobros (cuotas) de una venta
financeRouter.post('/sales/:id/payments', validate({ params: idParams, body: salePaymentInput }), async (req, res) => {
  res.status(201).json(await sales.createSalePayment(req.validated.params.id, req.validated.body));
});
// Corregir a mano lo que el cliente debe hoy
financeRouter.put('/sales/:id/owed', validate({ params: idParams, body: owedNowInput }), async (req, res) => {
  res.json(await sales.setSaleOwed(req.validated.params.id, req.validated.body));
});
financeRouter.delete('/sales/:id/payments/:paymentId', paymentParams, async (req, res) => {
  res.json(await sales.deleteSalePayment(req.validated.params.id, req.validated.params.paymentId));
});

// ── Compras ────────────────────────────────────────────────
financeRouter.get('/purchases', validate({ query: rangeQuery }), async (req, res) => {
  res.json(await purchases.listPurchases(period(req.validated.query)));
});
financeRouter.get('/purchases/:id', byId, async (req, res) => {
  res.json(await purchases.getPurchase(req.validated.params.id));
});
financeRouter.post('/purchases', validate({ body: purchaseCreate }), async (req, res) => {
  res.status(201).json(await purchases.createPurchase(req.validated.body));
});
financeRouter.patch('/purchases/:id', validate({ params: idParams, body: purchaseUpdate }), async (req, res) => {
  res.json(await purchases.updatePurchase(req.validated.params.id, req.validated.body));
});
financeRouter.delete('/purchases/:id', byId, async (req, res) => {
  await purchases.deletePurchase(req.validated.params.id);
  res.status(204).end();
});
// Pagos al proveedor (con plata o con un equipo del stock)
financeRouter.post('/purchases/:id/payments', validate({ params: idParams, body: purchasePaymentInput }), async (req, res) => {
  res.status(201).json(await purchases.createPurchasePayment(req.validated.params.id, req.validated.body));
});
// Corregir a mano lo que se le debe hoy al proveedor
financeRouter.put('/purchases/:id/owed', validate({ params: idParams, body: owedNowInput }), async (req, res) => {
  res.json(await purchases.setPurchaseDebt(req.validated.params.id, req.validated.body));
});
financeRouter.delete('/purchases/:id/payments/:paymentId', paymentParams, async (req, res) => {
  res.json(await purchases.deletePurchasePayment(req.validated.params.id, req.validated.params.paymentId));
});

// ── Stock ──────────────────────────────────────────────────
financeRouter.get('/stock', async (_req, res) => {
  res.json(await stock.listStock());
});
financeRouter.patch('/units/:id', validate({ params: idParams, body: unitUpdate }), async (req, res) => {
  res.json(await stock.updateUnit(req.validated.params.id, req.validated.body));
});
financeRouter.delete('/units/:id', byId, async (req, res) => {
  await stock.deleteUnit(req.validated.params.id);
  res.status(204).end();
});

// ── Gastos ─────────────────────────────────────────────────
financeRouter.get('/expenses', validate({ query: rangeQuery }), async (req, res) => {
  res.json(await ledger.listExpenses(period(req.validated.query)));
});
financeRouter.get('/expense-categories', async (_req, res) => {
  res.json(await ledger.expenseCategories());
});
financeRouter.post('/expenses', validate({ body: expenseCreate }), async (req, res) => {
  res.status(201).json(await ledger.createExpense(req.validated.body));
});
financeRouter.patch('/expenses/:id', validate({ params: idParams, body: expenseUpdate }), async (req, res) => {
  res.json(await ledger.updateExpense(req.validated.params.id, req.validated.body));
});
financeRouter.delete('/expenses/:id', byId, async (req, res) => {
  await ledger.deleteExpense(req.validated.params.id);
  res.status(204).end();
});

// ── Retiros de los socios ──────────────────────────────────
financeRouter.get('/partners', async (_req, res) => {
  res.json(await ledger.listPartners());
});
financeRouter.get('/withdrawals', validate({ query: rangeQuery }), async (req, res) => {
  res.json(await ledger.listWithdrawals(period(req.validated.query)));
});
financeRouter.post('/withdrawals', validate({ body: withdrawalCreate }), async (req, res) => {
  res.status(201).json(await ledger.createWithdrawal(req.validated.body));
});
financeRouter.patch('/withdrawals/:id', validate({ params: idParams, body: withdrawalUpdate }), async (req, res) => {
  res.json(await ledger.updateWithdrawal(req.validated.params.id, req.validated.body));
});
financeRouter.delete('/withdrawals/:id', byId, async (req, res) => {
  await ledger.deleteWithdrawal(req.validated.params.id);
  res.status(204).end();
});

// ── Estadísticas ───────────────────────────────────────────
financeRouter.get('/stats', validate({ query: rangeQuery }), async (req, res) => {
  res.json(await getStats(req.validated.query));
});
