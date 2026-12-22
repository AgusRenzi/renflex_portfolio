import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ars, dateShort, usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { errorList, useAdmin } from './kit.jsx';

function ShareEditor({ user, onSaved }) {
  const { call, toast } = useAdmin();
  const [v, setV] = useState(String(user.sharePct));
  const save = async () => {
    try {
      await call(`/admin/users/${user.id}`, { method: 'PATCH', body: { sharePct: Number(v) } });
      onSaved(`${user.name}: ${v} % de la ganancia`);
    } catch (e) {
      toast(errorList(e).join(' · '));
    }
  };
  return (
    <span className="btn-row" style={{ alignItems: 'center', gap: 'var(--s-xs)' }}>
      <span className="suffix" data-suffix="%" style={{ width: 96 }}>
        <input className="input" type="number" min="0" max="100" aria-label={`% de ganancia de ${user.name}`} value={v} onChange={(e) => setV(e.target.value)} />
      </span>
      <button type="button" className="btn btn--sm" disabled={Number(v) === user.sharePct || v === ''} onClick={save}>
        Guardar
      </button>
    </span>
  );
}

const owedText = (o) => [o.USD && usd(o.USD), o.ARS && ars(o.ARS)].filter(Boolean).join(' + ');

/** Proveedores dentro de Usuarios (se administran en Compras → Proveedores). */
function SupplierList({ q }) {
  const { call } = useAdmin();
  const { data, error, loading } = useFetch(() => call('/admin/suppliers?includeInactive=true'), [call]);
  const needle = q.trim().toLowerCase();
  const list = (data ?? []).filter((s) => !needle || [s.name, s.phone, s.note].filter(Boolean).join(' ').toLowerCase().includes(needle));
  return (
    <>
      <p className="explain">
        Las deudas, los pagos y los datos de cada proveedor se manejan en <Link to="/admin/proveedores">Compras → Proveedores</Link>.
      </p>
      {loading && <p className="loading">Cargando…</p>}
      {error && <p className="alert">{error.message}</p>}
      {data && !list.length && (
        <div className="list empty">
          <strong>Sin proveedores{needle ? ' con esa búsqueda' : ''}.</strong>
        </div>
      )}
      {list.length > 0 && (
        <div className="list">
          {list.map((s) => (
            <Link key={s.id} to="/admin/proveedores" className={`row${s.active ? '' : ' is-off'}`} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
              <span className="row-main">
                <strong>{s.name}</strong>
                <span>{[s.phone, s.note].filter(Boolean).join(' · ') || 'Sin datos'}</span>
                <span className="tags">
                  <span className="tag">Proveedor</span>
                  <span className="tag">
                    {s.products} producto{s.products === 1 ? '' : 's'} · {s.soldUnits} vendido{s.soldUnits === 1 ? '' : 's'}
                  </span>
                  {!s.active && <span className="tag tag--off">Inactivo</span>}
                </span>
              </span>
              <span className="row-side">
                {owedText(s.owed) ? <strong className="neg">Le debés {owedText(s.owed)}</strong> : <strong>Sin deuda</strong>}
              </span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

export default function AdminUsers() {
  const { call, confirm, toast, user: me } = useAdmin();
  const [role, setRole] = useState('CUSTOMER');
  const [q, setQ] = useState('');
  const isUsers = role !== 'SUPPLIER';
  const { data, error, loading, reload } = useFetch(() => (isUsers ? call(`/admin/users?role=${role}${q ? `&q=${encodeURIComponent(q)}` : ''}`) : Promise.resolve(null)), [call, role, q]);

  const toggle = async (u) => {
    if (u.active && !(await confirm({ title: `¿Desactivar a ${u.name}?`, message: 'No va a poder iniciar sesión. Su historial se conserva.', confirmLabel: 'Desactivar', danger: true }))) return;
    try {
      await call(`/admin/users/${u.id}`, { method: 'PATCH', body: { active: !u.active } });
      reload();
      toast(u.active ? 'Cuenta desactivada' : 'Cuenta activada');
    } catch (e) {
      toast(e.message);
    }
  };

  return (
    <>
      <div className="admin-top">
        <h2 className="t-title3">Usuarios</h2>
      </div>
      <div className="toolbar">
        <div className="seg-mini" role="group" aria-label="Tipo de cuenta">
          <button type="button" aria-pressed={role === 'CUSTOMER'} onClick={() => setRole('CUSTOMER')}>
            Clientes
          </button>
          <button type="button" aria-pressed={role === 'SUPPLIER'} onClick={() => setRole('SUPPLIER')}>
            Proveedores
          </button>
          <button type="button" aria-pressed={role === 'ADMIN'} onClick={() => setRole('ADMIN')}>
            Admins (socios)
          </button>
        </div>
        <label htmlFor="u-q" className="sr-only">
          Buscar usuario
        </label>
        <input id="u-q" className="input input--search" type="search" placeholder="Nombre, email o teléfono" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {role === 'ADMIN' && (
        <p className="explain">
          Las cuentas de admin no se crean desde la web: se crean con <code>npm run admin:create</code> en la carpeta <code>api</code>. Acá ajustás el % de la ganancia de cada socio.
        </p>
      )}
      {role === 'SUPPLIER' && <SupplierList q={q} />}
      {isUsers && loading && <p className="loading">Cargando…</p>}
      {isUsers && error && <p className="alert">{error.message}</p>}
      {isUsers && data && !data.length && (
        <div className="list empty">
          <strong>Sin usuarios.</strong>
          <p>{role === 'CUSTOMER' ? 'Aparecen cuando alguien se registra en la web o cuando cargás una venta a su nombre.' : ''}</p>
        </div>
      )}
      {isUsers && data?.length > 0 && (
        <div className="list">
          {data.map((u) => (
            <div key={u.id} className={`row${u.active ? '' : ' is-off'}`} style={{ gridTemplateColumns: 'minmax(0,1fr) auto', cursor: 'default' }}>
              <span className="row-main">
                <strong>
                  {u.name}
                  {u.id === me.id && ' (vos)'}
                </strong>
                <span>{[u.email, u.phone, u.town].filter(Boolean).join(' · ')}</span>
                <span className="tags">
                  <span className="tag">Desde {dateShort(u.createdAt)}</span>
                  {u.role === 'CUSTOMER' && (
                    <span className="tag">
                      {u._count.purchases} compras · {u._count.inquiries} consultas
                    </span>
                  )}
                  {u.role === 'CUSTOMER' && !u.email && <span className="tag">Cargado en una venta · sin cuenta web</span>}
                  {!u.active && <span className="tag tag--off">Desactivada</span>}
                </span>
              </span>
              <span className="btn-row" style={{ justifyContent: 'flex-end' }}>
                {u.role === 'ADMIN' && <ShareEditor user={u} onSaved={(t) => (reload(), toast(t))} />}
                {u.id !== me.id && u.email && (
                  <button type="button" className={`btn btn--sm ${u.active ? 'btn--danger-ghost' : 'btn--plain'}`} onClick={() => toggle(u)}>
                    {u.active ? 'Desactivar' : 'Activar'}
                  </button>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
