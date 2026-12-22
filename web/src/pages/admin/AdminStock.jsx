import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { categoryIcon, dateShort, productLabel, specsLine, usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { DeviceIcon } from '../../components/Icons.jsx';
import { Sheet } from '../../components/ui.jsx';
import { errorList, Kpi, MoneyFields, useAdmin } from './kit.jsx';

const days = (d) => Math.max(0, Math.floor((Date.now() - new Date(d)) / 86400000));

function UnitEditor({ unit, group, onClose, onSaved }) {
  const { call, confirm, toast } = useAdmin();
  const [m, setM] = useState({ currency: 'USD', rate: '' });
  const [f, setF] = useState({
    cost: group.costUsd ?? '',
    listPriceUsd: group.listPriceUsd ?? '',
    serial: unit.serial ?? '',
    note: unit.note ?? '',
  });
  const [errors, setErrors] = useState([]);

  const save = async (e) => {
    e.preventDefault();
    try {
      await call(`/admin/units/${unit.id}`, {
        method: 'PATCH',
        body: {
          cost: f.cost === '' ? null : Number(f.cost),
          currency: m.currency,
          rate: Number(m.rate) || undefined,
          listPriceUsd: f.listPriceUsd === '' ? null : Number(f.listPriceUsd),
          serial: f.serial || null,
          note: f.note || null,
        },
      });
      onSaved('Unidad actualizada');
    } catch (err) {
      setErrors(errorList(err));
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: '¿Sacar esta unidad del stock?',
      message: 'Para equipos rotos, perdidos o devueltos. No cuenta como venta.',
      confirmLabel: 'Sacar',
      danger: true,
    });
    if (!ok) return;
    try {
      await call(`/admin/units/${unit.id}`, { method: 'DELETE' });
      onSaved('Unidad sacada del stock');
    } catch (err) {
      toast(err.message);
    }
  };

  return (
    <Sheet title={`${productLabel(group.product)} · unidad #${unit.id}`} onClose={onClose}>
      <form onSubmit={save} noValidate>
        <MoneyFields value={m} onChange={setM} idPrefix="u" />
        <div className="form-grid">
          <div className="field">
            <label htmlFor="u-cost">Costo ({m.currency}) · vacío = sin cargar</label>
            <input id="u-cost" className="input" type="number" min="0" step="any" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="u-price">Precio de venta (USD)</label>
            <input id="u-price" className="input" type="number" min="0" value={f.listPriceUsd} onChange={(e) => setF({ ...f, listPriceUsd: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="u-serial">IMEI / serie</label>
            <input id="u-serial" className="input" value={f.serial} onChange={(e) => setF({ ...f, serial: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="u-note">Nota</label>
            <input id="u-note" className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          </div>
        </div>
        {errors.length > 0 && (
          <div className="alert" role="alert">
            {errors.map((x) => (
              <div key={x}>{x}</div>
            ))}
          </div>
        )}
        <div className="btn-row">
          <button className="btn">Guardar</button>
          <button type="button" className="btn btn--danger-ghost" onClick={remove}>
            Sacar del stock
          </button>
        </div>
      </form>
    </Sheet>
  );
}

export default function AdminStock() {
  const { call, toast } = useAdmin();
  const { data, error, loading, reload } = useFetch(() => call('/admin/stock'), [call]);
  const [q, setQ] = useState('');
  const [onlyNoCost, setOnlyNoCost] = useState(false);
  const [editing, setEditing] = useState(null);

  const list = useMemo(
    () =>
      (data ?? []).filter((g) => {
        if (onlyNoCost && g.costUsd != null) return false;
        if (!q.trim()) return true;
        const hay = `${productLabel(g.product)} ${g.product.category?.name ?? ''} ${g.units.map((u) => u.serial ?? '').join(' ')}`.toLowerCase();
        return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
      }),
    [data, q, onlyNoCost],
  );

  const totals = useMemo(() => {
    const t = { units: 0, invested: 0, revenue: 0, noCost: 0 };
    for (const g of data ?? []) {
      t.units += g.quantity;
      t.invested += (g.costUsd ?? 0) * g.quantity;
      t.revenue += (g.listPriceUsd ?? 0) * g.quantity;
      if (g.costUsd == null) t.noCost += g.quantity;
    }
    return t;
  }, [data]);

  return (
    <>
      <div className="admin-top">
        <h2 className="t-title3">Stock</h2>
        <Link to="/admin/compras" className="btn btn--plain btn--sm">
          Cargar compra
        </Link>
      </div>
      {data && (
        <div className="kpis">
          <Kpi label="Plata invertida" usdValue={totals.invested} hero />
          <Kpi label="Si vendés todo" usdValue={totals.revenue} sub={`ganancia esperada ${usd(Math.round(totals.revenue - totals.invested))}`} />
          <Kpi label="Unidades" text={totals.units} sub={`${data.length} grupos`} />
          <Kpi label="Sin costo cargado" text={totals.noCost} sub={totals.noCost ? 'cargalo para ver la ganancia real' : 'todo cargado'} />
        </div>
      )}
      <div className="toolbar">
        <label htmlFor="st-q" className="sr-only">
          Buscar en el stock
        </label>
        <input id="st-q" className="input input--search" type="search" placeholder="Buscar modelo, color, IMEI…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="chip" aria-pressed={onlyNoCost} onClick={() => setOnlyNoCost((v) => !v)}>
          Sin costo
        </button>
      </div>
      {loading && <p className="loading">Cargando…</p>}
      {error && <p className="alert">{error.message}</p>}
      {data && !list.length && (
        <div className="list empty">
          <strong>{data.length ? 'Nada con ese filtro.' : 'No hay stock.'}</strong>
          <p>Lo que cargues en Compras aparece acá.</p>
        </div>
      )}
      <div style={{ display: 'grid', gap: 'var(--s-sm)' }}>
        {list.map((g) => (
          <details key={g.key} className="card" style={{ padding: 'var(--s-md) var(--s-base)' }}>
            <summary style={{ cursor: 'pointer', listStyle: 'none' }}>
              <span className="row" style={{ padding: 0, border: 0, cursor: 'pointer' }}>
                {g.product.imageUrl ? (
                  <img className="row-thumb" src={g.product.imageUrl} alt="" loading="lazy" />
                ) : (
                  <span className="row-thumb" aria-hidden="true">
                    <DeviceIcon category={categoryIcon(g.product)} />
                  </span>
                )}
                <span className="row-main">
                  <strong>
                    {g.quantity > 1 && `${g.quantity}× `}
                    {g.product.name}
                  </strong>
                  <span>{specsLine(g.product)}</span>
                  <span className="tags">
                    {g.costUsd == null ? <span className="tag tag--warn">Sin costo</span> : <span className="tag">Costo {usd(g.costUsd)}</span>}
                    {g.expectedProfitUsd != null && <span className={`tag ${g.expectedProfitUsd >= 0 ? 'tag--green' : 'tag--warn'}`}>Gana {usd(g.expectedProfitUsd)}</span>}
                    <span className="tag">{days(g.oldest)} días</span>
                    {!g.product.active && <span className="tag tag--off">No publicado en la web</span>}
                  </span>
                </span>
                <span className="row-side">
                  <strong>{g.listPriceUsd != null ? usd(g.listPriceUsd) : '—'}</strong>
                  <span>precio</span>
                </span>
              </span>
            </summary>
            <ul className="breakdown" style={{ marginTop: 'var(--s-md)' }}>
              {g.units.map((u) => (
                <li key={u.id}>
                  <span>
                    Unidad #{u.id}
                    {u.serial && ` · ${u.serial}`}
                    <span className="muted t-caption" style={{ display: 'block' }}>
                      Entró el {dateShort(u.createdAt)}
                      {u.purchase ? ` · ${u.purchase.kind === 'TRADE_IN' ? 'canje' : (u.purchase.supplier ?? 'compra')}` : ' · stock inicial'}
                      {u.note && ` · ${u.note}`}
                    </span>
                  </span>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditing({ unit: u, group: g })}>
                    Editar
                  </button>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
      {editing && (
        <UnitEditor
          {...editing}
          onClose={() => setEditing(null)}
          onSaved={(t) => {
            setEditing(null);
            reload();
            toast(t);
          }}
        />
      )}
    </>
  );
}
