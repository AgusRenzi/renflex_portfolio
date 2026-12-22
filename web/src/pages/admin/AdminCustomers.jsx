import { useState } from 'react';
import { dateShort, phoneToWhatsapp, usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { useAdmin } from './kit.jsx';

export default function AdminCustomers() {
  const { call } = useAdmin();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const { data, error, loading } = useFetch(() => call(`/admin/customers${query ? `?q=${encodeURIComponent(query)}` : ''}`), [call, query]);
  const now = new Date();

  return (
    <>
      <div className="admin-top">
        <h2 className="t-title3">Clientes</h2>
      </div>
      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(q.trim());
        }}
      >
        <label htmlFor="c-q" className="sr-only">
          Buscar cliente
        </label>
        <input id="c-q" className="input input--search" type="search" placeholder="Nombre, teléfono, email…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn btn--plain">Buscar</button>
      </form>
      <p className="explain">Incluye a los que compraron (aunque no tengan cuenta) y a los registrados en la web. La garantía de los usados es de 3 meses desde la compra.</p>
      {loading && <p className="loading">Cargando…</p>}
      {error && <p className="alert">{error.message}</p>}
      {data && !data.length && (
        <div className="list empty">
          <strong>Sin clientes{query ? ' con esa búsqueda' : ' todavía'}.</strong>
          <p>Aparecen cuando cargás una venta o alguien se registra.</p>
        </div>
      )}
      <div style={{ display: 'grid', gap: 'var(--s-sm)' }}>
        {data?.map((c) => (
          <details key={c.key} className="card" style={{ padding: 'var(--s-md) var(--s-base)' }}>
            <summary style={{ cursor: 'pointer', listStyle: 'none', display: 'flex', justifyContent: 'space-between', gap: 'var(--s-md)', alignItems: 'center' }}>
              <span style={{ minWidth: 0 }}>
                <strong>{c.name}</strong>
                <span className="muted t-caption" style={{ display: 'block' }}>
                  {[c.phone, c.email, c.town].filter(Boolean).join(' · ') || 'Sin datos de contacto'}
                </span>
                <span className="tags">
                  {c.registered && <span className="tag tag--green">Tiene cuenta</span>}
                  {c.warrantyUntil && new Date(c.warrantyUntil) > now && <span className="tag">Garantía hasta {dateShort(c.warrantyUntil)}</span>}
                </span>
              </span>
              <span className="row-side">
                <strong>{c.purchases ? usd(c.totalUsd) : '—'}</strong>
                <span>
                  {c.purchases} compra{c.purchases === 1 ? '' : 's'}
                </span>
              </span>
            </summary>
            <div style={{ marginTop: 'var(--s-md)' }}>
              {c.sales.length > 0 ? (
                <ul className="breakdown">
                  {c.sales.map((s) => (
                    <li key={s.id}>
                      <span>
                        {dateShort(s.date)} · {s.items.join(', ')}
                        {s.tradeInUsd > 0 && <span className="muted t-caption"> · con canje</span>}
                        {s.warrantyUntil && (
                          <span className="muted t-caption" style={{ display: 'block' }}>
                            Garantía {new Date(s.warrantyUntil) > now ? `hasta ${dateShort(s.warrantyUntil)}` : 'vencida'}
                          </span>
                        )}
                      </span>
                      <span>{usd(s.totalUsd)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted t-callout">Se registró pero todavía no compró.</p>
              )}
              {c.phone && (
                <a className="btn btn--sm" style={{ marginTop: 'var(--s-md)' }} href={`https://wa.me/${phoneToWhatsapp(c.phone)}`} target="_blank" rel="noreferrer">
                  WhatsApp
                </a>
              )}
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
