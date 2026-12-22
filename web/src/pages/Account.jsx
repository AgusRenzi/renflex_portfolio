import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { areas, business } from '../config.js';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { dateShort, usd } from '../lib/format.js';
import { useFetch } from '../lib/useFetch.js';

const TYPE = { SELL: 'Venta de tu equipo', TRADE: 'Canje', BUY: 'Compra' };

const addMonths = (d, n) => {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  return x;
};

function Profile({ user, onSave }) {
  const [f, setF] = useState({ name: user.name, phone: user.phone ?? '', town: user.town ?? '', currentPassword: '', newPassword: '' });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setErrors({});
    setStatus('Guardando…');
    const body = { name: f.name, phone: f.phone, town: f.town };
    if (f.newPassword) Object.assign(body, { currentPassword: f.currentPassword, newPassword: f.newPassword });
    try {
      await onSave(body);
      setF((x) => ({ ...x, currentPassword: '', newPassword: '' }));
      setStatus('Guardado');
    } catch (err) {
      setErrors(err.fields ?? {});
      setStatus(err.message);
    }
  };

  const field = (k, label, props = {}) => (
    <div className="field">
      <label htmlFor={`me-${k}`}>{label}</label>
      <input id={`me-${k}`} className="input" value={f[k]} onChange={set(k)} aria-invalid={errors[k] ? 'true' : undefined} {...props} />
      {errors[k] && <span className="error">{errors[k]}</span>}
    </div>
  );

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h2 className="t-headline" style={{ marginBottom: 'var(--s-base)' }}>
        Tus datos
      </h2>
      <p className="muted t-callout">{user.email}</p>
      <div className="form-grid">
        {field('name', 'Nombre', { autoComplete: 'name' })}
        {field('phone', 'Teléfono', { type: 'tel', inputMode: 'tel', autoComplete: 'tel' })}
        {field('town', 'Localidad', { list: 'me-towns' })}
      </div>
      <datalist id="me-towns">
        {areas.map((a) => (
          <option key={a} value={a} />
        ))}
      </datalist>
      <details className="help" style={{ marginBottom: 'var(--s-base)' }}>
        <summary>Cambiar contraseña</summary>
        <div className="form-grid" style={{ marginTop: 'var(--s-sm)' }}>
          {field('currentPassword', 'Contraseña actual', { type: 'password', autoComplete: 'current-password' })}
          {field('newPassword', 'Nueva (mínimo 8)', { type: 'password', autoComplete: 'new-password' })}
        </div>
      </details>
      <div className="btn-row" style={{ alignItems: 'center' }}>
        <button className="btn">Guardar</button>
        {status && (
          <span className="hint" role="status">
            {status}
          </span>
        )}
      </div>
    </form>
  );
}

export default function Account() {
  const { user, checking, updateProfile, logout } = useAuth();
  const history = useFetch(() => (user ? api.history() : Promise.resolve(null)), [user?.id]);

  if (checking) return <p className="container loading">Cargando…</p>;
  if (!user) return <Navigate to="/ingresar" replace />;

  const now = new Date();
  return (
    <div className="container page-head page-body narrow">
      <div className="admin-top" style={{ marginBottom: 0 }}>
        <h1 className="t-title1">Hola, {user.name.split(' ')[0]}.</h1>
        <button type="button" className="btn btn--plain btn--sm" onClick={logout}>
          Salir
        </button>
      </div>
      {user.role === 'ADMIN' && (
        <div className="notice notice--green">
          <strong>Sos admin.</strong> <Link to="/admin">Ir al panel</Link>
        </div>
      )}

      <h2 className="section-title">Tus compras</h2>
      {history.loading && <p className="loading">Cargando…</p>}
      {history.data && !history.data.purchases.length && <p className="muted">Todavía no hay compras asociadas a tu cuenta.</p>}
      <div style={{ display: 'grid', gap: 'var(--s-sm)' }}>
        {history.data?.purchases.map((s) => {
          const used = s.items.some((i) => i.product?.condition === 'USED');
          const warranty = used ? addMonths(s.date, business.warrantyUsedMonths) : null;
          return (
            <article key={s.id} className="card">
              <div className="admin-top" style={{ marginBottom: 'var(--s-xs)' }}>
                <strong>{s.items.map((i) => i.description).join(', ')}</strong>
                <span>{usd(s.totalUsd)}</span>
              </div>
              <p className="muted t-caption" style={{ margin: 0 }}>
                {dateShort(s.date)}
                {s.tradeInUsd > 0 && ` · entregaste un equipo a cuenta (${usd(s.tradeInUsd)})`}
                {warranty && (warranty > now ? ` · garantía hasta el ${dateShort(warranty)}` : ' · garantía vencida')}
              </p>
            </article>
          );
        })}
      </div>

      <h2 className="section-title">Tus cotizaciones y consultas</h2>
      {history.data && !history.data.inquiries.length && (
        <p className="muted">
          Todavía no hay. <Link to="/cotizar">Cotizá tu equipo</Link>.
        </p>
      )}
      <div style={{ display: 'grid', gap: 'var(--s-sm)' }}>
        {history.data?.inquiries.map((i) => (
          <details key={i.id} className="card">
            <summary style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', gap: 'var(--s-md)' }}>
              <span>
                <strong>{TYPE[i.type]}</strong> <span className="muted t-caption">· {dateShort(i.createdAt)}</span>
              </span>
              {i.estimateUsd != null && <span>{usd(i.estimateUsd)}</span>}
            </summary>
            <pre className="muted t-callout" style={{ whiteSpace: 'pre-wrap', font: 'inherit', margin: 'var(--s-sm) 0 0' }}>
              {i.summary}
            </pre>
          </details>
        ))}
      </div>

      <h2 className="section-title">Tu cuenta</h2>
      <Profile user={user} onSave={updateProfile} />
    </div>
  );
}
