import { HttpError } from '../lib/httpError.js';

export function notFoundRoute(req, _res, next) {
  next(new HttpError(404, `No existe ${req.method} ${req.path}`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.fields && { fields: err.fields }) });
  }
  // Prisma: registro inexistente al actualizar
  if (err?.code === 'P2025') {
    return res.status(404).json({ error: 'Recurso no encontrado' });
  }
  // Prisma: otro registro depende de este (ej. una categoría con productos)
  if (err?.code === 'P2003') {
    return res.status(409).json({ error: 'No se puede borrar: hay datos que dependen de esto' });
  }
  // Prisma: clave única repetida
  if (err?.code === 'P2002') {
    return res.status(409).json({ error: 'Ya existe un registro con esos datos' });
  }
  // JSON mal formado en el body
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo no es un JSON válido' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Es demasiado grande' });
  }
  console.error(err);
  res.status(500).json({ error: 'Error inesperado. Probá de nuevo en un rato.' });
}
