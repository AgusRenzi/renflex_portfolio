import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { request } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { Sheet, useConfirm, useToast } from '../../components/ui.jsx';

// Cinco menús. Cada uno despliega sus secciones; Usuarios va directo.
const NAV = [
  ['Resumen', '/admin/resumen'],
  ['Ventas', [['/admin', 'Ventas y cobros', 'Lo vendido y lo que falta cobrar'], ['/admin/clientes', 'Clientes', 'Historial y garantías'], ['/admin/consultas', 'Consultas', 'Lo que llega desde la web']]],
  ['Pagos y cobros', [['/admin/pagos', 'Quién debe y a quién debo', 'Cobrar, pagar y corregir deudas'], ['/admin/transacciones', 'Transacciones', 'Todos los movimientos, como una planilla']]],
  ['Compras', [['/admin/compras', 'Compras y pagos', 'Lo comprado y lo que les debemos'], ['/admin/stock', 'Stock', 'Unidades, costos y plata invertida'], ['/admin/proveedores', 'Proveedores', 'A quién le compran y cuánto les deben']]],
  ['Finanzas', [['/admin/estadisticas', 'Estadísticas', 'Ganancias del mes y por producto'], ['/admin/gastos', 'Gastos', 'Nafta, publicidad, envíos…'], ['/admin/socios', 'Socios y retiros', 'La parte de cada uno']]],
  ['Catálogo', [['/admin/productos', 'Productos y categorías', 'Lo que se ve en la web'], ['/admin/cotizador', 'Cotizador', 'Precios base y descuentos']]],
  ['Usuarios', '/admin/usuarios'],
];

const isActive = (pathname, to) => (to === '/admin' ? pathname === '/admin' : pathname.startsWith(to));

function AdminMenu() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(null);
  const ref = useRef(null);

  useEffect(() => setOpen(null), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOpen(null);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <nav className="admin-menu" aria-label="Secciones del panel" ref={ref}>
      {NAV.map(([group, items]) => {
        if (typeof items === 'string') {
          return (
            <NavLink key={group} to={items} className="admin-menu-btn">
              {group}
            </NavLink>
          );
        }
        const current = items.find(([to]) => isActive(pathname, to));
        const id = `menu-${group}`;
        return (
          <div key={group} className="admin-menu-group">
            <button
              type="button"
              className={`admin-menu-btn${current ? ' active' : ''}`}
              aria-expanded={open === group}
              aria-controls={id}
              onClick={() => setOpen((o) => (o === group ? null : group))}
            >
              {group}
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
            {open === group && (
              <div className="admin-dropdown" id={id}>
                {items.map(([to, label, hint]) => (
                  <NavLink key={to} to={to} end={to === '/admin'}>
                    <strong>{label}</strong>
                    <span>{hint}</span>
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

// Acceso del panel: email y contraseña de una cuenta ADMIN.
// Las cuentas de admin no se pueden crear desde la web (npm run admin:create).
function AdminLogin() {
  const { user, login, logout } = useAuth();
  const [f, setF] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const u = await login(f.email, f.password);
      if (u.role !== 'ADMIN') setError('Esta cuenta no tiene acceso al panel.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="admin">
      <div className="container" style={{ maxWidth: 400 }}>
        <h1 className="t-title2" style={{ marginBottom: 'var(--s-xl)' }}>
          Panel
        </h1>
        {user && user.role !== 'ADMIN' ? (
          <div className="card">
            <p>
              Entraste como <strong>{user.email}</strong>, que es una cuenta de cliente.
            </p>
            <button type="button" className="btn btn--plain btn--block" onClick={logout}>
              Salir y entrar como admin
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="card" noValidate>
            <div className="field">
              <label htmlFor="ad-email">Email</label>
              <input id="ad-email" className="input" type="email" autoComplete="username" value={f.email} onChange={(e) => setF((x) => ({ ...x, email: e.target.value }))} />
            </div>
            <div className="field">
              <label htmlFor="ad-pass">Contraseña</label>
              <input id="ad-pass" className="input" type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF((x) => ({ ...x, password: e.target.value }))} />
            </div>
            {error && (
              <p className="alert" role="alert">
                {error}
              </p>
            )}
            <button className="btn btn--block" disabled={busy || !f.email || !f.password}>
              {busy ? 'Entrando…' : 'Entrar'}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

// ── Celular: barra de pestañas abajo (para mirar, no tanto para cargar) ──
const Icon = ({ d }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const TABS = [
  ['/admin/resumen', 'Inicio', 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
  ['/admin/pagos', 'Pagos', 'M7 7h13l-3-3M17 17H4l3 3'],
  ['/admin/estadisticas', 'Números', 'M4 20V10M10 20V4M16 20v-7M22 20H2'],
  ['/admin', 'Ventas', 'M3 7h18l-2 12H5zM8 7a4 4 0 0 1 8 0'],
];

function AdminTabBar() {
  const { pathname } = useLocation();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [pathname]);
  const inTabs = TABS.some(([to]) => isActive(pathname, to));
  return (
    <>
      <nav className="admin-tabs" aria-label="Secciones del panel">
        {TABS.map(([to, label, d]) => (
          <NavLink key={to} to={to} end={to === '/admin'} className="admin-tab">
            <Icon d={d} />
            {label}
          </NavLink>
        ))}
        <button type="button" className={`admin-tab${!inTabs ? ' active' : ''}`} aria-expanded={more} onClick={() => setMore(true)}>
          <Icon d="M5 12h.01M12 12h.01M19 12h.01" />
          Más
        </button>
      </nav>
      {more && (
        <Sheet title="Secciones" onClose={() => setMore(false)}>
          {NAV.filter(([, items]) => typeof items !== 'string').map(([group, items]) => (
            <div key={group} className="more-group">
              <h3 className="t-callout muted">{group}</h3>
              <ul className="more-list">
                {items.map(([to, label, hint]) => (
                  <li key={to}>
                    <Link to={to} className={isActive(pathname, to) ? 'active' : undefined}>
                      <strong>{label}</strong>
                      <span className="muted t-caption">{hint}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <ul className="more-list">
            <li>
              <Link to="/admin/usuarios">
                <strong>Usuarios</strong>
                <span className="muted t-caption">Clientes, proveedores y socios</span>
              </Link>
            </li>
          </ul>
        </Sheet>
      )}
    </>
  );
}

const isPhone = () => {
  try {
    return window.matchMedia('(max-width: 759px)').matches;
  } catch {
    return false;
  }
};

export default function AdminLayout() {
  const { user, checking, logout } = useAuth();
  const [confirm, dialog] = useConfirm();
  const [toast, toastEl] = useToast();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // En el celular el panel arranca en el Resumen
  useEffect(() => {
    if (pathname === '/admin' && isPhone()) navigate('/admin/resumen', { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Las secciones llaman a esto: si la sesión venció, vuelve al login
  const call = useCallback(
    async (path, opts = {}) => {
      try {
        return await request(path, opts);
      } catch (err) {
        if (err.status === 401) logout();
        throw err;
      }
    },
    [logout],
  );

  if (checking) return <p className="container loading">Cargando…</p>;
  if (!user || user.role !== 'ADMIN') return <AdminLogin />;

  return (
    <section className="admin">
      <div className="container">
        <div className="admin-top">
          <h1 className="t-title2">Panel</h1>
          <div className="btn-row admin-user" style={{ alignItems: 'center' }}>
            <span className="muted t-callout">{user.name}</span>
            <Link to="/" className="btn btn--ghost btn--sm admin-web-link">
              Ver la web
            </Link>
            <button type="button" className="btn btn--plain btn--sm" onClick={logout}>
              Salir
            </button>
          </div>
        </div>
        <AdminMenu />
        <div style={{ minWidth: 0 }}>
          <Outlet context={{ call, confirm, toast, user }} />
        </div>
      </div>
      <AdminTabBar />
      {dialog}
      {toastEl}
    </section>
  );
}
