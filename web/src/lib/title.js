// Título de la pestaña según la página (lectores de pantalla, historial y Google)
import { useEffect } from 'react';

const SITE = 'Renflex';
const HOME = 'Renflex · Tecnología con canje';

const PAGES = {
  '/': null,
  '/equipos': 'Equipos',
  '/cotizar': 'Cotizá tu canje',
  '/ingresar': 'Ingresar',
  '/registro': 'Crear cuenta',
  '/mi-cuenta': 'Mi cuenta',
  '/admin': 'Panel · Ventas',
  '/admin/resumen': 'Panel · Resumen',
  '/admin/pagos': 'Panel · Pagos y cobros',
  '/admin/transacciones': 'Panel · Transacciones',
  '/admin/compras': 'Panel · Compras',
  '/admin/stock': 'Panel · Stock',
  '/admin/proveedores': 'Panel · Proveedores',
  '/admin/gastos': 'Panel · Gastos y retiros',
  '/admin/estadisticas': 'Panel · Estadísticas',
  '/admin/socios': 'Panel · Socios',
  '/admin/productos': 'Panel · Productos',
  '/admin/cotizador': 'Panel · Cotizador',
  '/admin/consultas': 'Panel · Consultas',
  '/admin/clientes': 'Panel · Clientes',
  '/admin/usuarios': 'Panel · Usuarios',
};

export const titleFor = (pathname) => {
  const path = pathname.replace(/\/$/, '') || '/';
  if (path in PAGES) return PAGES[path] ? `${PAGES[path]} · ${SITE}` : HOME;
  if (path.startsWith('/equipos/')) return null; // la pone la página del producto
  return `Página no encontrada · ${SITE}`;
};

/** Pone el título de la pestaña (null = no tocarlo). */
export function useTitle(title) {
  useEffect(() => {
    if (title) document.title = title.includes(SITE) ? title : `${title} · ${SITE}`;
  }, [title]);
}
