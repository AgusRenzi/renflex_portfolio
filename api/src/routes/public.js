import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { authOptional } from '../middlewares/auth.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { idParams } from '../schemas/common.js';
import { productQuery } from '../schemas/product.js';
import { tradeModelQuery } from '../schemas/tradeModel.js';
import { quoteBody } from '../schemas/quote.js';
import { inquiryCreate } from '../schemas/inquiry.js';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/httpError.js';
import { env } from '../config/env.js';
import { getQuoteRules } from '../services/rulesService.js';
import { listProducts, getProduct, toPublic } from '../services/productService.js';
import { listCategories } from '../services/categoryService.js';
import { listTradeModels } from '../services/tradeService.js';
import { quote } from '../services/quoteService.js';
import { createInquiry } from '../services/inquiryService.js';

export const publicRouter = Router();

publicRouter.get('/health', async (req, res) => {
  if (req.query.db === undefined) return res.json({ ok: true });
  // Diagnóstico de la base para el deploy: servidor (sin usuario ni clave) y error, si hay
  let host = null;
  try {
    host = env.databaseUrl ? new URL(env.databaseUrl).host : null;
  } catch {
    host = 'URL inválida';
  }
  try {
    await prisma.$queryRaw`select 1`;
    res.json({ ok: true, db: 'ok', host });
  } catch (err) {
    const msg = String(err?.message ?? err).replace(/postgres(ql)?:\/\/\S+/g, '[url]').slice(0, 300);
    res.status(500).json({ ok: false, host, error: err?.code ?? err?.name, msg });
  }
});

// Foto subida desde el panel. El id no cambia de contenido: se puede guardar para siempre.
publicRouter.get('/images/:id', validate({ params: idParams }), async (req, res) => {
  const image = await prisma.productImage.findUnique({ where: { id: req.validated.params.id } });
  if (!image) throw new HttpError(404, 'Foto no encontrada');
  res.set({
    'Content-Type': image.mime,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(Buffer.from(image.data));
});

publicRouter.get('/categories', async (_req, res) => {
  const cats = await listCategories();
  res.json(cats.map(({ _count, ...c }) => ({ ...c, products: _count.products })));
});

publicRouter.get('/products', validate({ query: productQuery }), async (req, res) => {
  res.json((await listProducts(req.validated.query)).map(toPublic));
});

publicRouter.get('/products/:id', validate({ params: idParams }), async (req, res) => {
  res.json(toPublic(await getProduct(req.validated.params.id)));
});

publicRouter.get('/trade-models', validate({ query: tradeModelQuery }), async (req, res) => {
  res.json(await listTradeModels(req.validated.query));
});

publicRouter.get('/quote/rules', async (_req, res) => {
  res.json(await getQuoteRules());
});

publicRouter.post('/quote', validate({ body: quoteBody }), async (req, res) => {
  const { rules, ...result } = await quote(req.validated.body);
  res.json(result);
});

// Freno a scripts que llenan la bandeja de consultas
const inquiryLimiter = rateLimit({ max: 10, windowMs: 10 * 60 * 1000, message: 'Mandaste muchas consultas seguidas. Probá de nuevo en unos minutos o escribinos por WhatsApp.' });

// Si el cliente inició sesión, la consulta queda en su historial
publicRouter.post('/inquiries', inquiryLimiter, authOptional, validate({ body: inquiryCreate }), async (req, res) => {
  const { inquiry, message } = await createInquiry(req.validated.body, req.user?.id ?? null);
  res.status(201).json({ id: inquiry.id, message });
});
