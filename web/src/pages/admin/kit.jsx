// Piezas compartidas del panel: moneda, período, indicadores, gráficos y productos.
import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useChoice } from '../../components/ui.jsx';
import { DeviceFields } from './DeviceFields.jsx';
import { ars, monthLabel, money, productLabel, usd } from '../../lib/format.js';

export const useAdmin = () => useOutletContext();

// ── Cliente de una venta ────────────────────────────────────
/**
 * Antes de guardar una venta: si hay clientes con nombre o teléfono parecido,
 * pregunta si es la misma persona. Devuelve lo que hay que mandar
 * ({ customerId } o { newCustomer: true }) o null si el admin volvió atrás.
 * const [checkCustomer, dialog] = useCustomerCheck(); render {dialog}
 */
export function useCustomerCheck() {
  const { call } = useAdmin();
  const [choose, dialog] = useChoice();
  const check = async ({ customerId, name, phone }) => {
    if (customerId || !name?.trim()) return {};
    const params = new URLSearchParams({ name: name.trim(), ...(phone ? { phone } : {}) });
    const matches = await call(`/admin/customers/similar?${params}`);
    if (!matches.length) return {};
    const v = await choose({
      title: '¿Es la misma persona?',
      message: `Ya ${matches.length === 1 ? 'hay un cliente parecido' : 'hay clientes parecidos'} a "${name.trim()}". Elegí para no duplicar la ficha.`,
      options: [
        ...matches.map((m) => ({
          value: m.id,
          strong: true,
          label: `Sí, es ${m.name}`,
          hint: [m.phone, m.sales ? `${m.sales} compra${m.sales === 1 ? '' : 's'}` : 'sin compras', m.lastPurchase && `última ${new Date(m.lastPurchase).toLocaleDateString('es-AR')}`, m.match === 'same' && m.phone && phone && 'mismo teléfono']
            .filter(Boolean)
            .join(' · '),
        })),
        { value: 'NEW', label: 'No, es otra persona', hint: `Se crea el cliente "${name.trim()}"` },
      ],
    });
    if (v == null) return null;
    return v === 'NEW' ? { newCustomer: true } : { customerId: v };
  };
  return [check, dialog];
}

// ── Cotización del dólar ────────────────────────────────────
// Blue de venta (infodolar) + margen por las dudas. La comparten todos los formularios.
let fxCache = null;
const fxListeners = new Set();
export function useFx() {
  const { call } = useAdmin();
  const [fx, setFx] = useState(fxCache);
  const [error, setError] = useState('');
  useEffect(() => {
    fxListeners.add(setFx);
    if (!fxCache) {
      call('/admin/fx')
        .then((d) => {
          fxCache = d;
          fxListeners.forEach((f) => f(d));
        })
        .catch((e) => setError(e.message));
    }
    return () => fxListeners.delete(setFx);
  }, [call]);
  const saveMargin = async (margin) => {
    const d = await call('/admin/fx', { method: 'PUT', body: { margin } });
    fxCache = d;
    fxListeners.forEach((f) => f(d));
    return d;
  };
  return { fx, error, saveMargin };
}

/** Moneda + cotización. La cotización arranca con el blue de venta + margen y se puede corregir. */
export function MoneyFields({ value, onChange, idPrefix = 'm' }) {
  const { fx, error, saveMargin } = useFx();
  const [editMargin, setEditMargin] = useState(null);
  useEffect(() => {
    if (fx?.sell && !value.rate) onChange({ ...value, rate: String(fx.sell) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fx]);
  const applyMargin = async () => {
    const d = await saveMargin(Number(editMargin) || 0);
    setEditMargin(null);
    onChange({ ...value, rate: String(d.sell) });
  };
  return (
    <div className="form-grid">
      <div className="field" style={{ alignContent: 'start' }}>
        <span className="t-callout" style={{ fontWeight: 600 }} id={`${idPrefix}-cur`}>
          Moneda
        </span>
        <div className="seg-mini" role="group" aria-labelledby={`${idPrefix}-cur`} style={{ justifySelf: 'start', alignSelf: 'start' }}>
          {['USD', 'ARS'].map((c) => (
            <button key={c} type="button" aria-pressed={value.currency === c} onClick={() => onChange({ ...value, currency: c })}>
              {c === 'USD' ? 'Dólares' : 'Pesos'}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-rate`}>Cotización del dólar ($ por USD)</label>
        <input id={`${idPrefix}-rate`} className="input" type="number" inputMode="decimal" min="1" step="any" value={value.rate} onChange={(e) => onChange({ ...value, rate: e.target.value })} />
        <span className="hint">
          {fx ? (
            <>
              <span title={fx.source}>
                Blue venta {ars(fx.market)} + {ars(fx.margin)} = {ars(fx.sell)}
                {fx.stale ? ' (sin actualizar)' : ''}
              </span>
              {' · '}
              {editMargin == null ? (
                <button type="button" className="btn btn--ghost btn--sm" style={{ minHeight: 0, padding: 0 }} onClick={() => setEditMargin(String(fx.margin))}>
                  cambiar margen
                </button>
              ) : (
                <span className="btn-row" style={{ display: 'inline-flex', gap: 'var(--s-xs)', alignItems: 'center' }}>
                  <label htmlFor={`${idPrefix}-margin`} className="sr-only">
                    Margen en pesos
                  </label>
                  <input id={`${idPrefix}-margin`} className="input" type="number" min="0" step="1" style={{ width: 96, minHeight: 0 }} value={editMargin} onChange={(e) => setEditMargin(e.target.value)} />
                  <button type="button" className="btn btn--ghost btn--sm" style={{ minHeight: 0, padding: 0 }} onClick={applyMargin}>
                    guardar
                  </button>
                </span>
              )}
              {Number(value.rate) !== fx.sell && (
                <>
                  {' · '}
                  <button type="button" className="btn btn--ghost btn--sm" style={{ minHeight: 0, padding: 0 }} onClick={() => onChange({ ...value, rate: String(fx.sell) })}>
                    usar este
                  </button>
                </>
              )}
            </>
          ) : (
            error || 'Buscando el dólar en infodolar…'
          )}
        </span>
      </div>
    </div>
  );
}

const r2 = (n) => Math.round(n * 100) / 100;

/** Convierte un monto en su moneda a USD y ARS (igual que la API). */
export function convert(amount, currency, rate) {
  const a = Number(amount) || 0;
  const r = Number(rate) || 0;
  if (!r) return { usd: 0, ars: 0 };
  return currency === 'USD' ? { usd: a, ars: a * r } : { usd: a / r, ars: a };
}

// ── Período ─────────────────────────────────────────────────
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const shift = (n) => {
  const d = new Date();
  return key(new Date(d.getFullYear(), d.getMonth() + n, 1));
};
export const PRESETS = [
  ['month', 'Este mes', () => ({ from: shift(0), to: shift(0) })],
  ['last', 'Mes pasado', () => ({ from: shift(-1), to: shift(-1) })],
  ['3m', '3 meses', () => ({ from: shift(-2), to: shift(0) })],
  ['6m', '6 meses', () => ({ from: shift(-5), to: shift(0) })],
  ['year', 'Este año', () => ({ from: `${new Date().getFullYear()}-01`, to: shift(0) })],
  ['12m', '12 meses', () => ({ from: shift(-11), to: shift(0) })],
];
export const periodQuery = (p) => (p.from ? `?from=${p.from}&to=${p.to}` : '');

export function PeriodPicker({ value, onChange, allowAll = false }) {
  const [custom, setCustom] = useState(false);
  const active = PRESETS.find(([, , f]) => {
    const r = f();
    return r.from === value.from && r.to === value.to;
  })?.[0];
  return (
    <div>
      <div role="group" aria-label="Período" className="chips" style={{ paddingBottom: 'var(--s-sm)' }}>
        {allowAll && (
          <button type="button" className="chip" aria-pressed={!value.from && !custom} onClick={() => (setCustom(false), onChange({}))}>
            Todo
          </button>
        )}
        {PRESETS.map(([id, label, f]) => (
          <button key={id} type="button" className="chip" aria-pressed={active === id && !custom} onClick={() => (setCustom(false), onChange(f()))}>
            {label}
          </button>
        ))}
        <button type="button" className="chip" aria-pressed={custom || (Boolean(value.from) && !active)} onClick={() => setCustom(true)}>
          Elegir meses
        </button>
      </div>
      {(custom || (value.from && !active)) && (
        <div className="btn-row" style={{ marginBottom: 'var(--s-md)', alignItems: 'center' }}>
          <label className="t-callout" htmlFor="pp-from">
            Desde
          </label>
          <input id="pp-from" className="input" type="month" style={{ width: 'auto' }} value={value.from ?? shift(0)} onChange={(e) => e.target.value && onChange({ from: e.target.value, to: value.to ?? shift(0) })} />
          <label className="t-callout" htmlFor="pp-to">
            hasta
          </label>
          <input id="pp-to" className="input" type="month" style={{ width: 'auto' }} value={value.to ?? shift(0)} onChange={(e) => e.target.value && onChange({ from: value.from ?? shift(0), to: e.target.value })} />
        </div>
      )}
    </div>
  );
}

// ── Indicadores ─────────────────────────────────────────────
export function Kpi({ label, usdValue, arsValue, sub, text, hero = false, signed = false }) {
  const loss = signed && usdValue < 0;
  return (
    <div className={`kpi${hero ? ' is-hero' : ''}${loss ? ' is-loss' : ''}`}>
      <div className="k-label">{label}</div>
      <div className="k-value">{text ?? (usdValue == null ? '—' : usd(Math.round(usdValue * 100) / 100))}</div>
      {arsValue != null && <div className="k-sub">{ars(arsValue)}</div>}
      {sub && <div className="k-sub">{sub}</div>}
    </div>
  );
}

// ── Gráfico de barras: una serie por mes ────────────────────
export function MonthBars({ data, label, currency = 'USD' }) {
  // data: [{ month, value }]
  const max = Math.max(0, ...data.map((d) => d.value));
  const min = Math.min(0, ...data.map((d) => d.value));
  const span = max - min || 1;
  return (
    <figure style={{ margin: 0 }}>
      <div className="chart" role="img" aria-label={`${label}: ${data.map((d) => `${monthLabel(d.month)} ${money(Math.round(d.value), currency)}`).join(', ')}`}>
        {data.map((d) => (
          <div key={d.month} className="chart-col" tabIndex={0} style={{ '--pos': `${max / span}fr`, '--neg': `${-min / span}fr` }}>
            <div className="up">{d.value > 0 && <span className="bar" style={{ height: `${(d.value / max) * 100}%` }} />}</div>
            <div className="down">{d.value < 0 && <span className="bar" style={{ height: `${(d.value / min) * 100}%` }} />}</div>
            <span className="x">{monthLabel(d.month)}</span>
            <span className="tip">
              {monthLabel(d.month)}: {money(Math.round(d.value), currency)}
              {d.value < 0 ? ' (pérdida)' : ''}
            </span>
          </div>
        ))}
      </div>
      <details className="help">
        <summary>Ver como tabla</summary>
        <table className="table" style={{ marginTop: 'var(--s-sm)' }}>
          <thead>
            <tr>
              <th>Mes</th>
              <th>{label}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.month}>
                <td>{monthLabel(d.month)}</td>
                <td className={d.value < 0 ? 'neg' : undefined}>{money(Math.round(d.value), currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** Barras horizontales (magnitud de una sola serie, ordenadas). */
export function HBars({ rows, format }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="hbars">
      {rows.map((r, i) => (
        <li key={`${r.label}-${i}`}>
          <span>{r.label}</span>
          <span className="track" aria-hidden="true">
            <span className="fill" style={{ display: 'block', width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="val">{format(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}

// ── Producto existente o nuevo ──────────────────────────────
export const blankNewProduct = { name: '', categoryId: '', condition: 'USED', capacity: '', color: '', batteryHealth: '' };

export function toNewProduct(p) {
  return {
    name: p.name.trim(),
    categoryId: Number(p.categoryId),
    condition: p.condition,
    capacity: p.capacity || null,
    color: p.color || null,
    batteryHealth: p.condition === 'USED' && p.batteryHealth !== '' ? Number(p.batteryHealth) : null,
  };
}

/** value: { productId: '' | id, isNew: bool, newProduct: {...} } */
export function ProductPicker({ id, products, categories, value, onChange }) {
  const grouped = useMemo(() => {
    const g = {};
    for (const p of products) (g[p.category?.name ?? 'Sin categoría'] ??= []).push(p);
    return Object.entries(g);
  }, [products]);
  const np = value.newProduct;
  const setNp = (k) => (e) => onChange({ ...value, newProduct: { ...np, [k]: e.target.value } });

  return (
    <div className="field" style={{ marginBottom: 0 }}>
      <label htmlFor={id}>Producto</label>
      <select
        id={id}
        className="input"
        value={value.isNew ? '__new' : value.productId}
        onChange={(e) =>
          e.target.value === '__new' ? onChange({ ...value, isNew: true, productId: '' }) : onChange({ ...value, isNew: false, productId: e.target.value })
        }
      >
        <option value="">Elegí un producto</option>
        <option value="__new">+ Producto nuevo</option>
        {grouped.map(([cat, list]) => (
          <optgroup key={cat} label={cat}>
            {list.map((p) => (
              <option key={p.id} value={p.id}>
                {productLabel(p)}
                {p.condition === 'USED' ? ' · usado' : ''}
                {p.active ? '' : ' (no publicado)'}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {value.isNew && (
        <div className="form-grid" style={{ marginTop: 'var(--s-sm)' }}>
          <div className="field">
            <label htmlFor={`${id}-cond`}>Estado</label>
            <select id={`${id}-cond`} className="input" value={np.condition} onChange={setNp('condition')}>
              <option value="USED">Usado</option>
              <option value="NEW">Nuevo</option>
            </select>
          </div>
          <DeviceFields id={id} categories={categories} value={np} onChange={(patch) => onChange({ ...value, newProduct: { ...np, ...patch } })} />
          {np.condition === 'USED' && (
            <div className="field">
              <label htmlFor={`${id}-bat`}>Batería (%)</label>
              <input id={`${id}-bat`} className="input" type="number" min="0" max="100" value={np.batteryHealth} onChange={setNp('batteryHealth')} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Lo que va a la API: { productId } o { newProduct } */
export function productRef(value) {
  return value.isNew ? { newProduct: toNewProduct(value.newProduct) } : { productId: Number(value.productId) || undefined };
}

/** Mensajes de error de la API en una lista legible */
export function errorList(err) {
  return [err.message, ...Object.values(err.fields ?? {})].filter((v, i, a) => a.indexOf(v) === i);
}

// ── Registrar un cobro o un pago ────────────────────────────
function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Pago de una deuda en `debtCurrency`. Si se paga en la otra moneda se puede
 * poner cuánto cancela (la cotización sale sola) o la cotización.
 * Con `devices` (compras), deja pagar entregando un equipo del stock.
 */
export function PaymentForm({ debtCurrency, balance, defaultRate, onSubmit, submitLabel = 'Registrar', devices, supplier }) {
  const [kind, setKind] = useState('MONEY');
  const { fx } = useFx();
  const [f, setF] = useState({ date: todayIso(), currency: debtCurrency, amount: '', rate: String(fxCache?.sell ?? defaultRate ?? ''), covers: '', unitId: '', method: '' });
  // El dólar del día (blue venta + margen) apenas llega
  useEffect(() => {
    if (fx?.sell) setF((x) => (x.rate === String(defaultRate ?? '') ? { ...x, rate: String(fx.sell) } : x));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fx]);
  // Venta por proveedor: con cada cobro se le paga al proveedor (la misma cuota, hasta cubrir lo que se le debe)
  const [toSupplier, setToSupplier] = useState({ on: Boolean(supplier?.balance > 0), amount: '' });
  const supplierLeft = supplier ? (supplier.currency === f.currency ? supplier.balance : convert(supplier.balance, supplier.currency, Number(f.rate) || defaultRate)[f.currency === 'USD' ? 'usd' : 'ars']) : 0;
  const supplierAuto = Math.max(0, Math.min(Number(f.amount) || 0, supplierLeft));
  const supplierAmount = toSupplier.amount !== '' ? Number(toSupplier.amount) || 0 : supplierAuto;
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const other = f.currency !== debtCurrency;
  const impliedRate = f.covers && f.amount ? (f.currency === 'ARS' ? Number(f.amount) / Number(f.covers) : Number(f.covers) / Number(f.amount)) : null;

  const submit = async (e) => {
    e.preventDefault();
    setErrors([]);
    setBusy(true);
    try {
      const body =
        kind === 'DEVICE'
          ? { kind: 'DEVICE', date: f.date, unitId: Number(f.unitId) }
          : {
              date: f.date,
              currency: f.currency,
              amount: Number(f.amount) || 0,
              ...(other && f.covers ? { covers: Number(f.covers) } : { rate: Number(f.rate) || undefined }),
              method: f.method || null,
              ...(supplier && toSupplier.on && supplierAmount > 0 ? { supplierAmount } : {}),
            };
      await onSubmit(body);
      setF((x) => ({ ...x, amount: '', covers: '', unitId: '' }));
      setToSupplier((x) => ({ ...x, amount: '' }));
    } catch (err) {
      setErrors(errorList(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="line-item" onSubmit={submit} noValidate>
      {devices && (
        <div className="seg-mini" role="group" aria-label="Cómo pagás" style={{ justifySelf: 'start' }}>
          <button type="button" aria-pressed={kind === 'MONEY'} onClick={() => setKind('MONEY')}>
            Con plata
          </button>
          <button type="button" aria-pressed={kind === 'DEVICE'} onClick={() => setKind('DEVICE')}>
            Con un equipo
          </button>
        </div>
      )}
      <div className="form-grid">
        <div className="field">
          <label htmlFor="pf-date">Fecha</label>
          <input id="pf-date" className="input" type="date" value={f.date} onChange={set('date')} />
        </div>
        {kind === 'DEVICE' ? (
          <div className="field">
            <label htmlFor="pf-unit">Equipo del stock</label>
            <select id="pf-unit" className="input" value={f.unitId} onChange={set('unitId')}>
              <option value="">Elegí</option>
              {devices.map((d) => (
                <option key={d.id} value={d.id} disabled={d.costUsd == null}>
                  {d.label} · {d.costUsd == null ? 'sin costo (cargalo en Stock)' : usd(d.costUsd)}
                </option>
              ))}
            </select>
            <span className="hint">Cancela lo que vale ese equipo (su costo) y sale del stock.</span>
          </div>
        ) : (
          <>
            <div className="field">
              <span className="t-callout" style={{ fontWeight: 600 }}>
                Pagado en
              </span>
              <div className="seg-mini" role="group" aria-label="Moneda del pago" style={{ justifySelf: 'start' }}>
                {['USD', 'ARS'].map((c) => (
                  <button key={c} type="button" aria-pressed={f.currency === c} onClick={() => setF((x) => ({ ...x, currency: c }))}>
                    {c === 'USD' ? 'Dólares' : 'Pesos'}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label htmlFor="pf-amount">Monto ({f.currency})</label>
              <input id="pf-amount" className="input" type="number" min="0" step="any" value={f.amount} onChange={set('amount')} />
              {balance > 0 && !other && (
                <button type="button" className="btn btn--ghost btn--sm" style={{ justifySelf: 'start', minHeight: 0, padding: 0 }} onClick={() => setF((x) => ({ ...x, amount: String(balance) }))}>
                  Todo lo que falta ({money(balance, debtCurrency)})
                </button>
              )}
            </div>
            {other && (
              <div className="field">
                <label htmlFor="pf-covers">Cuánto cancela ({debtCurrency})</label>
                <input id="pf-covers" className="input" type="number" min="0" step="any" value={f.covers} onChange={set('covers')} />
                <span className="hint">{impliedRate ? `Cotización que resulta: ${ars(Math.round(impliedRate * 100) / 100)}` : 'Si lo dejás vacío, se usa la cotización.'}</span>
              </div>
            )}
            {other && !f.covers && (
              <div className="field">
                <label htmlFor="pf-rate">Cotización ($ por USD)</label>
                <input id="pf-rate" className="input" type="number" min="1" step="any" value={f.rate} onChange={set('rate')} />
              </div>
            )}
            <div className="field">
              <label htmlFor="pf-method">Cómo (opcional)</label>
              <input id="pf-method" className="input" placeholder="Efectivo, transferencia…" value={f.method} onChange={set('method')} />
            </div>
          </>
        )}
      </div>
      {supplier && supplier.balance > 0 && kind === 'MONEY' && (
        <div className="line-item">
          <label className="check">
            <input type="checkbox" checked={toSupplier.on} onChange={(e) => setToSupplier((x) => ({ ...x, on: e.target.checked }))} />
            <span>
              Pagarle también al proveedor{supplier.supplier ? ` (${supplier.supplier})` : ''} · le debés {money(supplier.balance, supplier.currency)}
            </span>
          </label>
          {toSupplier.on && (
            <div className="field">
              <label htmlFor="pf-supplier">Al proveedor ({f.currency})</label>
              <input
                id="pf-supplier"
                className="input"
                type="number"
                min="0"
                step="any"
                placeholder={String(r2(supplierAuto))}
                value={toSupplier.amount}
                onChange={(e) => setToSupplier((x) => ({ ...x, amount: e.target.value }))}
              />
              <span className="hint">Por defecto, lo mismo que paga el cliente hasta cubrir lo que le debés. Se descuenta de esa deuda.</span>
            </div>
          )}
        </div>
      )}
      {errors.length > 0 && (
        <div className="alert" role="alert">
          {errors.map((x) => (
            <div key={x}>{x}</div>
          ))}
        </div>
      )}
      <button className="btn btn--sm" style={{ justifySelf: 'start' }} disabled={busy}>
        {busy ? 'Guardando…' : submitLabel}
      </button>
    </form>
  );
}

/** Lista de cobros o pagos, con botón para borrar cada uno. */
export function PaymentList({ payments, debtCurrency, onDelete }) {
  if (!payments.length) return <p className="muted t-callout">Todavía no hay ninguno.</p>;
  return (
    <ul className="breakdown">
      {payments.map((p) => (
        <li key={p.id}>
          <span>
            {new Date(p.date).toLocaleDateString('es-AR')} ·{' '}
            {p.kind === 'DEVICE' ? `Equipo: ${p.unit ? productLabel(p.unit.product) : 'del stock'}` : `${money(p.amount, p.currency)}${p.method ? ` · ${p.method}` : ''}`}
            {p.currency !== debtCurrency && p.kind !== 'DEVICE' && <span className="muted t-caption"> · a {ars(p.rate)}</span>}
          </span>
          <span className="btn-row" style={{ gap: 'var(--s-xs)', flexWrap: 'nowrap', alignItems: 'center' }}>
            <span>− {p.kind === 'DEVICE' ? usd(p.amountUsd) : money(p.covers, debtCurrency)}</span>
            <button type="button" className="icon-btn" aria-label="Borrar este pago" onClick={() => onDelete(p)} style={{ color: 'var(--danger)', width: 32, height: 32 }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
              </svg>
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
}
