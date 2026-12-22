import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { publicRouter } from './routes/public.js';
import { adminRouter } from './routes/admin/index.js';
import { authRouter } from './routes/auth.js';
import { errorHandler, notFoundRoute } from './middlewares/errorHandler.js';

export const app = express();

app.disable('x-powered-by');
// Detrás del proxy de Vercel: req.ip es la IP real del cliente (límite de intentos)
app.set('trust proxy', 1);
app.use(
  cors({
    origin: (origin, cb) => cb(null, !origin || env.frontUrls.includes(origin)),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);
app.use(express.json({ limit: '100kb' }));

app.use('/api', publicRouter);
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);

app.use(notFoundRoute);
app.use(errorHandler);
