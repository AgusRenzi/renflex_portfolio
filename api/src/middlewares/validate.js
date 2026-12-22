import { z } from 'zod';
import { HttpError } from '../lib/httpError.js';

/**
 * validate({ body, query, params }) — valida con Zod y reemplaza
 * los valores por los ya parseados (en req.validated, porque en
 * Express 5 req.query es de solo lectura).
 */
export function validate(schemas) {
  return (req, _res, next) => {
    const fields = {};
    req.validated = {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (result.success) {
        req.validated[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          const key = issue.path.join('.') || part;
          fields[key] ??= issue.message;
        }
      }
    }
    if (Object.keys(fields).length) {
      return next(new HttpError(400, 'Revisá los datos enviados', fields));
    }
    next();
  };
}

// Mensajes en español para los errores genéricos de Zod
z.config({
  customError: (issue) => {
    switch (issue.code) {
      case 'invalid_type':
        return issue.input === undefined ? 'Es obligatorio' : 'Tipo de dato inválido';
      case 'too_small':
        return issue.origin === 'string'
          ? `Tiene que tener al menos ${issue.minimum} caracteres`
          : `Tiene que ser mayor o igual a ${issue.minimum}`;
      case 'too_big':
        return issue.origin === 'string'
          ? `Tiene que tener como máximo ${issue.maximum} caracteres`
          : `Tiene que ser menor o igual a ${issue.maximum}`;
      case 'invalid_value':
        return `Valor inválido. Opciones: ${issue.values.join(', ')}`;
      case 'invalid_format':
        return issue.format === 'url' ? 'Tiene que ser una URL válida' : 'Formato inválido';
      case 'unrecognized_keys':
        return `Campos no permitidos: ${issue.keys.join(', ')}`;
      default:
        return 'Valor inválido';
    }
  },
});
