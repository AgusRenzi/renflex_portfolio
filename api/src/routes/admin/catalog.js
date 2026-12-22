import express, { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { HttpError } from '../../lib/httpError.js';
import { imageMime } from '../../lib/imageType.js';
import { validate } from '../../middlewares/validate.js';
import { idParams } from '../../schemas/common.js';
import { adminProductQuery, productCreate, productUpdate } from '../../schemas/product.js';
import { categoryCreate, categoryUpdate } from '../../schemas/category.js';
import { tradeModelCreate, tradeModelUpdate, tradePriceCreate, tradePriceUpdate } from '../../schemas/tradeModel.js';
import { inquiryQuery, inquiryUpdate } from '../../schemas/inquiry.js';
import { quoteRulesSchema } from '../../schemas/quoteRules.js';
import * as products from '../../services/productService.js';
import * as categories from '../../services/categoryService.js';
import * as trade from '../../services/tradeService.js';
import * as inquiries from '../../services/inquiryService.js';
import * as rules from '../../services/rulesService.js';

export const catalogRouter = Router();
const byId = validate({ params: idParams });

// ── Fotos ──────────────────────────────────────────────────
// El panel la comprime antes de mandarla: 2 MB alcanza de sobra (y Vercel corta en 4,5 MB)
catalogRouter.post('/images', express.raw({ type: 'image/*', limit: '2mb' }), async (req, res) => {
  const mime = Buffer.isBuffer(req.body) ? imageMime(req.body) : null;
  if (!mime) throw new HttpError(400, 'La foto tiene que ser JPG, PNG o WebP');
  const image = await prisma.productImage.create({ data: { mime, data: req.body }, select: { id: true } });
  res.status(201).json(image);
});

// ── Categorías ─────────────────────────────────────────────
catalogRouter.get('/categories', async (_req, res) => {
  const cats = await categories.listCategories({ includeInactive: true });
  res.json(cats.map(({ _count, ...c }) => ({ ...c, products: _count.products })));
});
catalogRouter.post('/categories', validate({ body: categoryCreate }), async (req, res) => {
  res.status(201).json(await categories.createCategory(req.validated.body));
});
catalogRouter.patch('/categories/:id', validate({ params: idParams, body: categoryUpdate }), async (req, res) => {
  res.json(await categories.updateCategory(req.validated.params.id, req.validated.body));
});
catalogRouter.delete('/categories/:id', byId, async (req, res) => {
  await categories.deleteCategory(req.validated.params.id);
  res.status(204).end();
});

// ── Productos ──────────────────────────────────────────────
catalogRouter.get('/products', validate({ query: adminProductQuery }), async (req, res) => {
  res.json(await products.listAllProducts(req.validated.query));
});
catalogRouter.post('/products', validate({ body: productCreate }), async (req, res) => {
  res.status(201).json(await products.createProduct(req.validated.body));
});
catalogRouter.patch('/products/:id', validate({ params: idParams, body: productUpdate }), async (req, res) => {
  res.json(await products.updateProduct(req.validated.params.id, req.validated.body));
});
catalogRouter.delete('/products/:id', byId, async (req, res) => {
  res.json(await products.deactivateProduct(req.validated.params.id));
});
catalogRouter.delete('/products/:id/permanent', byId, async (req, res) => {
  await products.deleteProduct(req.validated.params.id);
  res.status(204).end();
});

// ── Modelos y precios base del cotizador ───────────────────
catalogRouter.get('/trade-models', async (_req, res) => {
  res.json(await trade.listTradeModels({ includeInactive: true }));
});
catalogRouter.post('/trade-models', validate({ body: tradeModelCreate }), async (req, res) => {
  res.status(201).json(await trade.createTradeModel(req.validated.body));
});
catalogRouter.patch('/trade-models/:id', validate({ params: idParams, body: tradeModelUpdate }), async (req, res) => {
  res.json(await trade.updateTradeModel(req.validated.params.id, req.validated.body));
});
catalogRouter.delete('/trade-models/:id', byId, async (req, res) => {
  await trade.deleteTradeModel(req.validated.params.id);
  res.status(204).end();
});
catalogRouter.post('/trade-prices', validate({ body: tradePriceCreate }), async (req, res) => {
  res.status(201).json(await trade.createTradePrice(req.validated.body));
});
catalogRouter.patch('/trade-prices/:id', validate({ params: idParams, body: tradePriceUpdate }), async (req, res) => {
  res.json(await trade.updateTradePrice(req.validated.params.id, req.validated.body));
});
catalogRouter.delete('/trade-prices/:id', byId, async (req, res) => {
  await trade.deleteTradePrice(req.validated.params.id);
  res.status(204).end();
});

// ── Reglas del cotizador ───────────────────────────────────
catalogRouter.get('/quote-rules', async (_req, res) => {
  res.json(await rules.getQuoteRules());
});
catalogRouter.put('/quote-rules', validate({ body: quoteRulesSchema }), async (req, res) => {
  res.json(await rules.saveQuoteRules(req.validated.body));
});
catalogRouter.delete('/quote-rules', async (_req, res) => {
  res.json(await rules.resetQuoteRules());
});

// ── Consultas ──────────────────────────────────────────────
catalogRouter.get('/inquiries', validate({ query: inquiryQuery }), async (req, res) => {
  res.json(await inquiries.listInquiries(req.validated.query));
});
catalogRouter.patch('/inquiries/:id', validate({ params: idParams, body: inquiryUpdate }), async (req, res) => {
  res.json(await inquiries.updateInquiry(req.validated.params.id, req.validated.body));
});
catalogRouter.delete('/inquiries/:id', byId, async (req, res) => {
  await inquiries.deleteInquiry(req.validated.params.id);
  res.status(204).end();
});
