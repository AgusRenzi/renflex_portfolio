// Después de un envío con errores, lleva el foco al primer campo con error
// (en el celular evita buscar qué falta; los lectores de pantalla lo anuncian).
import { useEffect } from 'react';

export function useFocusFirstError(errors, fields, prefix) {
  useEffect(() => {
    const first = fields.find((k) => errors?.[k]);
    if (first) document.getElementById(`${prefix}${first}`)?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errors]);
}
