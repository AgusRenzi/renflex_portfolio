import { useEffect, useMemo, useState } from 'react';
import { ars, dateShort, money, today, usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { Sheet } from '../../components/ui.jsx';
import { errorList, Kpi, useAdmin, useFx } from './kit.jsx';
import { PurchaseDebtEditor } from './debts.jsx';

const owedText = (o) => [o.USD && usd(o.USD), o.ARS && ars(o.ARS)].filter(Boolean).join(' + ') || 'Nada';
const r2 = (n) => Math.round(n * 100) / 100;
// Lo que falta de una deuda, en la moneda del pago (igual que la API)
const dueIn = (d, currency, rate) => (d.currency === currency ? d.balance : r2(d.currency === 'USD' ? d.balance * rate : d.balance / rate));

function SupplierForm({ supplier, onClose, onSaved }) {
  const { call, confirm, toast } = useAdmin();
  const isNew = !supplier;
  const [f, setF] = useState({ name: supplier?.name ?? '', phone: supplier?.phone ?? '', note: supplier?.note ?? '', active: supplier?.active ?? true });
  const [errors, setErrors] = useState([]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    try {
      await call(isNew ? '/admin/suppliers' : `/admin/suppliers/${supplier.id}`, { method: isNew ? 'POST' : 'PATCH', body: { name: f.name, phone: f.phone || null, note: f.note || null, ...(isNew ? {} : { active: f.active }) } });
      onSaved(isNew ? 'Proveedor creado' : 'Proveedor guardado');
    } catch (err) {
      setErrors(errorList(err));
    }
  };
  const remove = async () => {
    if (!(await confirm({ title: `¿Eliminar a ${supplier.name}?`, message: 'Solo se puede si no tiene compras ni productos. Si no, desactivalo.', confirmLabel: 'Eliminar', danger: true }))) return;
    try {
      await call(`/admin/suppliers/${supplier.id}`, { method: 'DELETE' });
      onSaved('Proveedor eliminado');
    } catch (err) {
      toast(err.message);
    }
  };

  return (
    <Sheet title={isNew ? 'Nuevo proveedor' : supplier.name} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="sp-name">Nombre</label>
            <input id="sp-name" className="input" value={f.name} onChange={set('name')} />
          </div>
          <div className="field">
            <label htmlFor="sp-phone">Teléfono</label>
            <input id="sp-phone" className="input" type="tel" value={f.phone} onChange={set('phone')} />
          </div>
          <div className="field full">
            <label htmlFor="sp-note">Notas</label>
            <input id="sp-note" className="input" placeholder="Qué trae, cómo paga, cada cuánto actualiza precios…" value={f.note} onChange={set('note')} />
          </div>
        </div>
        {!isNew && (
          <label className="check">
            <input type="checkbox" checked={f.active} onChange={set('active')} /> Activo
          </label>
        )}
        {errors.length > 0 && <p className="alert">{errors.join(' · ')}</p>}
        <div className="btn-row" style={{ marginTop: 'var(--s-md)' }}>
          <button className="btn">{isNew ? 'Crear proveedor' : 'Guardar'}</button>
          {!isNew && (
            <button type="button" className="btn btn--danger-ghost" onClick={remove}>
              Eliminar
            </button>
          )}
        </div>
      </form>
    </Sheet>
  );
}

/** Pago general: se reparte solo, de la deuda más vieja a la más nueva. */
function SupplierPayment({ supplierId, debts, onPaid }) {
  const { call } = useAdmin();
  const { fx } = useFx();
  const [f, setF] = useState({ date: today(), currency: debts[0]?.currency ?? 'ARS', amount: '', rate: '', method: '' });
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  // El dólar del día apenas llega (se puede corregir)
  useEffect(() => {
    if (fx?.sell) setF((x) => (x.rate ? x : { ...x, rate: String(fx.sell) }));
  }, [fx]);
  const rate = Number(f.rate) || 0;
  const mixed = debts.some((d) => d.currency !== f.currency);
  const ready = !mixed || rate > 0;
  const max = ready ? r2(debts.reduce((t, d) => t + dueIn(d, f.currency, rate), 0)) : 0;

  // Vista previa del reparto
  const preview = useMemo(() => {
    let left = Number(f.amount) || 0;
    const out = [];
    for (const d of debts) {
      if (left <= 0.009 || !rate) break;
      const due = dueIn(d, f.currency, rate);
      const portion = r2(Math.min(left, due));
      const rest = d.currency === f.currency ? d.balance - portion : d.currency === 'USD' ? d.balance - portion / rate : d.balance - portion * rate;
      out.push({ d, portion, settles: portion >= due - 0.01, rest: r2(rest) });
      left = r2(left - portion);
    }
    return out;
  }, [f.amount, f.currency, rate, debts]);

  const submit = async (e) => {
    e.preventDefault();
    setErrors([]);
    setBusy(true);
    try {
      const res = await call(`/admin/suppliers/${supplierId}/payments`, {
        method: 'POST',
        body: { date: f.date, amount: Number(f.amount) || 0, currency: f.currency, rate, method: f.method || null },
      });
      setF((x) => ({ ...x, amount: '' }));
      onPaid(res);
    } catch (err) {
      setErrors(errorList(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="line-item" onSubmit={submit} noValidate>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="sup-date">Fecha</label>
          <input id="sup-date" className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </div>
        <div className="field" style={{ alignContent: 'start' }}>
          <span className="t-callout" style={{ fontWeight: 600 }} id="sup-cur">
            Le pagás en
          </span>
          <div className="seg-mini" role="group" aria-labelledby="sup-cur" style={{ justifySelf: 'start' }}>
            {['ARS', 'USD'].map((c) => (
              <button key={c} type="button" aria-pressed={f.currency === c} onClick={() => setF({ ...f, currency: c, amount: '' })}>
                {c === 'USD' ? 'Dólares' : 'Pesos'}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label htmlFor="sup-amount">Monto ({f.currency})</label>
          <input id="sup-amount" className="input" type="number" min="0" step="any" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          {max > 0 && (
            <button type="button" className="btn btn--ghost btn--sm" style={{ justifySelf: 'start', minHeight: 0, padding: 0 }} onClick={() => setF({ ...f, amount: String(max) })}>
              Todo lo que le debo ({money(max, f.currency)})
            </button>
          )}
        </div>
        {mixed && (
          <div className="field">
            <label htmlFor="sup-rate">Cotización ($ por USD)</label>
            <input id="sup-rate" className="input" type="number" min="1" step="any" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} />
            <span className="hint">{rate ? `Para pasar a ${f.currency === 'USD' ? 'dólares' : 'pesos'} las deudas en la otra moneda.` : 'Buscando el dólar de hoy…'}</span>
          </div>
        )}
        <div className="field">
          <label htmlFor="sup-method">Cómo (opcional)</label>
          <input id="sup-method" className="input" placeholder="Efectivo, transferencia…" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })} />
        </div>
      </div>
      {preview.length > 0 && (
        <ul className="breakdown" aria-live="polite">
          {preview.map(({ d, portion, settles, rest }) => (
            <li key={d.purchaseId}>
              <span>
                {d.description}
                <span className="muted t-caption"> · {settles ? 'queda saldada' : `quedan ${money(rest, d.currency)}`}</span>
              </span>
              <span>{money(portion, f.currency)}</span>
            </li>
          ))}
        </ul>
      )}
      {errors.length > 0 && (
        <div className="alert" role="alert">
          {errors.map((x) => (
            <div key={x}>{x}</div>
          ))}
        </div>
      )}
      <button className="btn btn--sm" style={{ justifySelf: 'start' }} disabled={busy || !ready || !(Number(f.amount) > 0)}>
        {busy ? 'Guardando…' : 'Registrar pago'}
      </button>
    </form>
  );
}

/** Una deuda: ver sus pagos, pagar solo esa o corregir lo que se debe hoy. */
function DebtRow({ debt, onChanged }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="debt">
      <div className="debt-head">
        <span>
          <strong>{debt.sale ? `Por la venta a ${debt.sale.customerName ?? 'sin nombre'}` : 'Por una compra'}</strong>
          <span className="muted t-caption" style={{ display: 'block' }}>
            {debt.description} · {dateShort(debt.date)}
            {debt.plan ? ` · ${debt.plan}` : ''}
            {debt.paid > 0 ? ` · pagado ${money(debt.paid, debt.currency)}` : ''}
          </span>
        </span>
        <strong className={debt.balance > 0 ? 'neg' : undefined}>{debt.balance > 0 ? money(debt.balance, debt.currency) : 'Pagada'}</strong>
      </div>
      <button type="button" className="btn btn--ghost btn--sm" aria-expanded={open} onClick={() => setOpen((x) => !x)} style={{ justifySelf: 'start', paddingLeft: 0 }}>
        {open ? 'Cerrar' : 'Ver pagos, pagar o corregir'}
      </button>
      {open && <PurchaseDebtEditor purchaseId={debt.purchaseId} onChanged={() => onChanged(null)} />}
    </li>
  );
}

/** Ficha del proveedor: lo que se le debe, pago general y cada deuda. */
export function SupplierSheet({ supplier, onClose, onEdit, onChanged }) {
  const { call, toast } = useAdmin();
  const { data, error, loading, reload } = useFetch(() => call(`/admin/suppliers/${supplier.id}/debts`), [call, supplier.id]);
  const changed = (msg) => {
    reload();
    onChanged();
    if (msg) toast(msg);
  };
  return (
    <Sheet title={supplier.name} onClose={onClose}>
      <p className="muted">{[supplier.phone, supplier.note].filter(Boolean).join(' · ') || 'Sin datos de contacto'}</p>
      {loading && !data && <p className="loading">Cargando…</p>}
      {error && <p className="alert">{error.message}</p>}
      {data && (
        <>
          <div className="kpis" style={{ gridTemplateColumns: 'repeat(2, minmax(0,1fr))' }}>
            <Kpi label="Le debés" text={owedText(data.owed)} hero={data.debts.length > 0} />
            <Kpi label="Deudas abiertas" text={String(data.debts.length)} />
          </div>
          {data.debts.length > 0 ? (
            <>
              <h3 className="section-title">Registrar un pago</h3>
              <p className="hint">Se descuenta de las deudas en orden, de la más vieja a la más nueva.</p>
              <SupplierPayment
                key={data.debts.map((d) => `${d.purchaseId}:${d.balance}`).join()}
                supplierId={supplier.id}
                debts={data.debts}
                onPaid={(res) => changed(res.debts.length ? `Pago registrado · le debés ${owedText(res.owed)}` : 'Pago registrado · no le debés nada')}
              />
              <h3 className="section-title">Deudas</h3>
              <ul className="debt-list">
                {data.debts.map((d) => (
                  <DebtRow key={`${d.purchaseId}:${d.balance}:${d.total}`} debt={d} onChanged={changed} />
                ))}
              </ul>
            </>
          ) : (
            <p className="t-callout">No le debés nada.</p>
          )}
          {data.settled?.length > 0 && (
            <details className="settled">
              <summary>Ya pagadas ({data.settled.length}) · abrí una si quedó mal</summary>
              <ul className="debt-list">
                {data.settled.map((d) => (
                  <DebtRow key={`${d.purchaseId}:${d.balance}:${d.total}`} debt={d} onChanged={changed} />
                ))}
              </ul>
            </details>
          )}
        </>
      )}
      <button type="button" className="btn btn--ghost" onClick={onEdit} style={{ marginTop: 'var(--s-base)' }}>
        Editar datos del proveedor
      </button>
    </Sheet>
  );
}

export default function AdminSuppliers() {
  const { call, toast } = useAdmin();
  const { data, error, loading, reload } = useFetch(() => call('/admin/suppliers?includeInactive=true'), [call]);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const total = (data ?? []).reduce((t, s) => ({ USD: t.USD + s.owed.USD, ARS: t.ARS + s.owed.ARS, profit: t.profit + s.profitUsd }), { USD: 0, ARS: 0, profit: 0 });

  return (
    <>
      <div className="admin-top">
        <h2 className="t-title3">Proveedores</h2>
        <button type="button" className="btn" onClick={() => setEditing('new')}>
          Nuevo proveedor
        </button>
      </div>
      {data?.length > 0 && (
        <div className="kpis">
          <Kpi label="Les debemos" text={owedText(total)} hero />
          <Kpi label="Ganancia con sus equipos" usdValue={total.profit} sub="desde siempre" />
        </div>
      )}
      {loading && <p className="loading">Cargando…</p>}
      {error && <p className="alert">{error.message}</p>}
      {data && !data.length && (
        <div className="list empty">
          <strong>Sin proveedores.</strong>
          <p>Cargá a quién le compran. Después, en cada producto elegís de qué proveedor es.</p>
        </div>
      )}
      {data?.length > 0 && (
        <div className="list">
          {data.map((s) => (
            <button key={s.id} type="button" className={`row${s.active ? '' : ' is-off'}`} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }} onClick={() => setViewing(s)}>
              <span className="row-main">
                <strong>{s.name}</strong>
                <span>
                  {[s.phone, s.note].filter(Boolean).join(' · ') || 'Sin datos'}
                </span>
                <span className="tags">
                  <span className="tag">{s.products} producto{s.products === 1 ? '' : 's'}</span>
                  <span className="tag">{s.soldUnits} vendido{s.soldUnits === 1 ? '' : 's'}</span>
                  {s.lastPurchase && <span className="tag">Última compra {dateShort(s.lastPurchase)}</span>}
                  {!s.active && <span className="tag tag--off">Inactivo</span>}
                </span>
              </span>
              <span className="row-side">
                <strong className={s.owed.USD || s.owed.ARS ? 'neg' : undefined}>{owedText(s.owed)}</strong>
                <span>gana {usd(s.profitUsd)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {viewing && (
        <SupplierSheet
          supplier={viewing}
          onClose={() => setViewing(null)}
          onEdit={() => {
            setEditing(viewing);
            setViewing(null);
          }}
          onChanged={reload}
        />
      )}
      {editing && (
        <SupplierForm
          supplier={editing === 'new' ? null : editing}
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
