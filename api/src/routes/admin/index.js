import { Router } from 'express';
import { requireAdmin } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { idParams } from '../../schemas/common.js';
import { userQuery, userUpdate } from '../../schemas/auth.js';
import { z } from 'zod';
import * as users from '../../services/userService.js';
import { listCustomers, similarCustomers } from '../../services/customerService.js';
import { catalogRouter } from './catalog.js';
import { supplierCreate, supplierPayment, supplierQuery, supplierUpdate } from '../../schemas/supplier.js';
import * as suppliers from '../../services/supplierService.js';
import { financeRouter } from './finance.js';

// Todo /api/admin exige una sesión de ADMIN
export const adminRouter = Router();
adminRouter.use(requireAdmin);

adminRouter.use(catalogRouter);
adminRouter.use(financeRouter);

// ── Proveedores ────────────────────────────────────────────
adminRouter.get('/suppliers', validate({ query: supplierQuery }), async (req, res) => {
  res.json(await suppliers.listSuppliers(req.validated.query));
});
adminRouter.post('/suppliers', validate({ body: supplierCreate }), async (req, res) => {
  res.status(201).json(await suppliers.createSupplier(req.validated.body));
});
adminRouter.patch('/suppliers/:id', validate({ params: idParams, body: supplierUpdate }), async (req, res) => {
  res.json(await suppliers.updateSupplier(req.validated.params.id, req.validated.body));
});
// Deudas abiertas del proveedor y pago general (se reparte de la más vieja a la más nueva)
adminRouter.get('/suppliers/:id/debts', validate({ params: idParams }), async (req, res) => {
  res.json(await suppliers.listSupplierDebts(req.validated.params.id));
});
adminRouter.post('/suppliers/:id/payments', validate({ params: idParams, body: supplierPayment }), async (req, res) => {
  res.status(201).json(await suppliers.paySupplier(req.validated.params.id, req.validated.body));
});
adminRouter.delete('/suppliers/:id', validate({ params: idParams }), async (req, res) => {
  await suppliers.deleteSupplier(req.validated.params.id);
  res.status(204).end();
});

// ── Usuarios y clientes ────────────────────────────────────
adminRouter.get('/users', validate({ query: userQuery }), async (req, res) => {
  res.json(await users.listUsers(req.validated.query));
});
adminRouter.patch('/users/:id', validate({ params: idParams, body: userUpdate }), async (req, res) => {
  res.json(await users.updateUser(req.validated.params.id, req.validated.body, req.user.id));
});
// Clientes parecidos al que se está cargando (para no duplicar)
adminRouter.get(
  '/customers/similar',
  validate({ query: z.object({ name: z.string().trim().max(80).optional(), phone: z.string().trim().max(30).optional() }) }),
  async (req, res) => {
    res.json(await similarCustomers(req.validated.query));
  },
);
adminRouter.get('/customers', validate({ query: z.object({ q: z.string().trim().max(80).optional() }) }), async (req, res) => {
  res.json(await listCustomers(req.validated.query));
});
