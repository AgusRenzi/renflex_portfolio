import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { requireUser } from '../middlewares/auth.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { loginBody, profileUpdate, registerBody } from '../schemas/auth.js';
import * as users from '../services/userService.js';

export const authRouter = Router();

const limiter = rateLimit({ max: 10, windowMs: 10 * 60 * 1000, message: 'Demasiados intentos. Probá de nuevo en unos minutos.' });

authRouter.post('/register', limiter, validate({ body: registerBody }), async (req, res) => {
  res.status(201).json(await users.register(req.validated.body));
});

// El mismo login sirve para clientes y admins; el panel solo deja pasar a ADMIN
authRouter.post('/login', limiter, validate({ body: loginBody }), async (req, res) => {
  res.json(await users.login(req.validated.body));
});

authRouter.get('/me', requireUser, (req, res) => res.json(req.user));

authRouter.patch('/me', requireUser, validate({ body: profileUpdate }), async (req, res) => {
  res.json(await users.updateProfile(req.user.id, req.validated.body));
});

authRouter.get('/me/history', requireUser, async (req, res) => {
  res.json(await users.history(req.user.id));
});
