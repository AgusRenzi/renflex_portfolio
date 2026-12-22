import { useMemo, useState } from 'react';
import { ars, dateShort, money, productLabel, today, usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { Sheet } from '../../components/ui.jsx';
import { blankNewProduct, convert, errorList, Kpi, MoneyFields, PaymentForm, PaymentList, PeriodPicker, PRESETS, ProductPicker, productRef, periodQuery, useAdmin } from './kit.jsx';

const blankItem = () => ({ product: { productId: '', isNew: false, newProduct: { ...blankNewProduct } }, quantity: '1', unitCost: '', listPriceUsd: '', serials: '' });
const r2 = (n) => Math.round(n * 100) / 100;

function NewPurchase({ onClose, onSaved }) {
  const { call } = useAdmin();
  const products = useFetch(() => call('/admin/products?includeInactive=true'), [call]);
  const categories = useFetch(() => call('/admin/categories'), [call]);
  const suppliers = useFetch(() => call('/admin/suppliers'), [call]);
  const [date, setDate] = useState(today());
  const [supplier, setSupplier] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [note, setNote] = useState('');
  const [m, setM] = useState({ currency: 'USD', rate: '' });
  const [items, setItems] = useState([blankItem()]);
  const [paid, setPaid] = useState({ mode: 'FULL', first: '' });
  const [errors, setErrors] = useState([]);
  const [saving, setSaving] = useState(false);
  const rate = Number(m.rate) || 0;

  const setItem = (i, patch) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const total = items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.unitCost) || 0), 0);
  const totalBoth = convert(total, m.currency, rate);

  const submit = async (e) => {
    e.preventDefault();
    setErrors([]);
    const body = {
      date,
      supplier: supplier || null,
      supplierId: supplierId ? Number(supplierId) : null,
      currency: m.currency,
      rate,
      note: note || null,
      items: items.map((it) => ({
        ...productRef(it.product),
        quantity: Number(it.quantity) || 0,
        unitCost: Number(it.unitCost) || 0,
        listPriceUsd: it.listPriceUsd === '' ? null : Number(it.listPriceUsd),
        serials: it.serials
          .split(/[\n,]/)
          .map((s) => s.trim())
          .filter(Boolean),
      })),
      paid:
        paid.mode === 'FULL'
          ? { mode: 'FULL' }
          : { mode: 'PENDING', firstPayment: Number(paid.first) > 0 ? { date, amount: Number(paid.first), currency: m.currency, rate } : null },
    };
    setSaving(true);
    try {
      onSaved(await call('/admin/purchases', { method: 'POST', body }));
    } catch (err) {
      setErrors(errorList(err));
      setSaving(false);
    }
  };

  return (
    <Sheet title="Nueva compra" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="p-date">Fecha</label>
            <input id="p-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="p-supid">Proveedor</label>
            <select id="p-supid" className="input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">Otro (escribilo abajo)</option>
              {suppliers.data?.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
            {!supplierId && <input id="p-sup" className="input" aria-label="A quién le compraste" placeholder="Particular u otro" value={supplier} onChange={(e) => setSupplier(e.target.value)} />}
          </div>
        </div>
        <MoneyFields value={m} onChange={setM} idPrefix="p" />

        <h3 className="section-title">Qué compraste</h3>
        <div className="line-items">
          {items.map((it, i) => (
            <div className="line-item" key={i}>
              <ProductPicker id={`p-prod-${i}`} products={products.data ?? []} categories={categories.data ?? []} value={it.product} onChange={(product) => setItem(i, { product })} />
              <div className="form-grid">
                <div className="field">
                  <label htmlFor={`p-q-${i}`}>Cantidad</label>
                  <input id={`p-q-${i}`} className="input" type="number" min="1" value={it.quantity} onChange={(e) => setItem(i, { quantity: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor={`p-c-${i}`}>Costo por unidad ({m.currency})</label>
                  <input id={`p-c-${i}`} className="input" type="number" min="0" step="any" value={it.unitCost} onChange={(e) => setItem(i, { unitCost: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor={`p-l-${i}`}>Precio de venta (USD)</label>
                  <input id={`p-l-${i}`} className="input" type="number" min="0" value={it.listPriceUsd} onChange={(e) => setItem(i, { listPriceUsd: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor={`p-s-${i}`}>IMEI / serie (opcional)</label>
                  <input id={`p-s-${i}`} className="input" placeholder="Separados por coma" value={it.serials} onChange={(e) => setItem(i, { serials: e.target.value })} />
                </div>
              </div>
              {items.length > 1 && (
                <button type="button" className="btn btn--danger-ghost btn--sm" style={{ justifySelf: 'start' }} onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))}>
                  Quitar
                </button>
              )}
            </div>
          ))}
        </div>
        <button type="button" className="btn btn--plain btn--sm" onClick={() => setItems((xs) => [...xs, blankItem()])}>
          + Otro producto
        </button>
        <p className="hint">Si cargás varias unidades con el mismo costo y precio, en Stock se ven agrupadas.</p>

        <h3 className="section-title">Pago al proveedor</h3>
        <div className="seg-mini" role="group" aria-label="Pago al proveedor" style={{ marginBottom: 'var(--s-md)' }}>
          <button type="button" aria-pressed={paid.mode === 'FULL'} onClick={() => setPaid({ ...paid, mode: 'FULL' })}>
            Ya está pagado
          </button>
          <button type="button" aria-pressed={paid.mode === 'PENDING'} onClick={() => setPaid({ ...paid, mode: 'PENDING' })}>
            Le debemos
          </button>
        </div>
        {paid.mode === 'PENDING' && (
          <div className="line-item">
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="p-first">¿Le pagaste algo hoy? ({m.currency}, opcional)</label>
              <input id="p-first" className="input" type="number" min="0" step="any" value={paid.first} onChange={(e) => setPaid({ ...paid, first: e.target.value })} />
            </div>
            <p className="hint" style={{ margin: 0 }}>
              El resto lo pagás después desde la compra: con plata (en dólares o en pesos) o entregándole un equipo del stock, por ejemplo el que te dejaron en un canje.
            </p>
          </div>
        )}

        <div className="field" style={{ marginTop: 'var(--s-base)' }}>
          <label htmlFor="p-note">Nota (opcional)</label>
          <input id="p-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div className="summary-box">
          <ul className="breakdown">
            <li className="sum">
              <span>Total de la compra</span>
              <span>
                {money(r2(total), m.currency)}
                {rate > 0 && ` · ${m.currency === 'USD' ? ars(totalBoth.ars) : usd(r2(totalBoth.usd))}`}
              </span>
            </li>
          </ul>
        </div>
        {errors.length > 0 && (
          <div className="alert" role="alert">
            {errors.map((e) => (
              <div key={e}>{e}</div>
            ))}
          </div>
        )}
        <div className="sheet-actions">
          <button className="btn btn--block" disabled={saving || !rate}>
            {saving ? 'Guardando…' : 'Guardar compra'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function PurchaseDetail({ purchaseId, onClose, onChanged }) {
  const { call, confirm, toast } = useAdmin();
  const { data: purchase, setData } = useFetch(() => call(`/admin/purchases/${purchaseId}`), [call, purchaseId]);
  const stock = useFetch(() => call('/admin/stock'), [call]);
  if (!purchase) return null;
  return <PurchaseDetailBody purchase={purchase} setData={setData} stock={stock} onClose={onClose} onChanged={onChanged} call={call} confirm={confirm} toast={toast} />;
}

function PurchaseDetailBody({ purchase, setData, stock, onClose, onChanged, call, confirm, toast }) {
  const [meta, setMeta] = useState({ date: purchase.date.slice(0, 10), supplier: purchase.supplier ?? '', note: purchase.note ?? '' });
  const isTrade = purchase.kind === 'TRADE_IN';
  // Equipos del stock que se le pueden dar al proveedor (no los de esta compra)
  const own = new Set(purchase.units.map((u) => u.id));
  const devices = (stock.data ?? []).flatMap((g) =>
    g.unitIds.filter((id) => !own.has(id)).map((id) => ({ id, label: `${productLabel(g.product)} #${id}`, costUsd: g.costUsd })),
  );

  const pay = async (body) => {
    setData(await call(`/admin/purchases/${purchase.id}/payments`, { method: 'POST', body }));
    stock.reload();
    onChanged();
    toast('Pago registrado');
  };
  const unpay = async (p) => {
    if (!(await confirm({ title: '¿Borrar este pago?', message: p.kind === 'DEVICE' ? 'El equipo vuelve al stock.' : undefined, confirmLabel: 'Borrar', danger: true }))) return;
    try {
      setData(await call(`/admin/purchases/${purchase.id}/payments/${p.id}`, { method: 'DELETE' }));
      stock.reload();
      onChanged();
    } catch (e) {
      toast(e.message);
    }
  };

  const save = async () => {
    try {
      await call(`/admin/purchases/${purchase.id}`, { method: 'PATCH', body: { date: meta.date, supplier: meta.supplier || null, note: meta.note || null } });
      onChanged('Compra actualizada', true);
    } catch (e) {
      toast(errorList(e).join(' · '));
    }
  };
  const remove = async () => {
    const ok = await confirm({ title: `¿Borrar la compra #${purchase.id}?`, message: 'Sus unidades salen del stock.', confirmLabel: 'Borrar', danger: true });
    if (!ok) return;
    try {
      await call(`/admin/purchases/${purchase.id}`, { method: 'DELETE' });
      onChanged('Compra borrada', true);
    } catch (e) {
      toast(e.message);
    }
  };

  return (
    <Sheet title={isTrade ? `Canje de la venta #${purchase.sale?.id}` : `Compra #${purchase.id}`} onClose={onClose}>
      <p className="muted">
        Dólar a {ars(purchase.rate)} · pagado en {purchase.currency === 'USD' ? 'dólares' : 'pesos'}
      </p>
      <ul className="breakdown">
        {purchase.units.map((u) => (
          <li key={u.id}>
            <span>
              {productLabel(u.product)}
              {u.serial && <span className="muted t-caption"> · {u.serial}</span>}
              <span className="muted t-caption" style={{ display: 'block' }}>
                {u.status === 'SOLD' ? `Vendida (venta #${u.saleItem?.saleId})` : u.status === 'GIVEN' ? 'Entregada a un proveedor' : 'En stock'}
              </span>
            </span>
            <span>{u.costUsd == null ? 'sin costo' : usd(u.costUsd)}</span>
          </li>
        ))}
        <li className="sum">
          <span>Total</span>
          <span>
            {usd(purchase.totalUsd)} · {ars(purchase.totalArs)}
          </span>
        </li>
      </ul>
      {!isTrade && (
        <>
          <h3 className="section-title">Pagos al proveedor</h3>
          <div className="kpis" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
            <Kpi label={purchase.debtCurrency ? 'Acordado' : 'Total'} text={money(purchase.debt, purchase.balanceCurrency)} />
            <Kpi label="Pagado" text={money(purchase.paidAmount, purchase.balanceCurrency)} />
            <Kpi label="Le debemos" text={money(purchase.balance, purchase.balanceCurrency)} hero={purchase.balance > 0} />
          </div>
          {purchase.paymentPlan && <p className="t-callout">Plan: {purchase.paymentPlan}</p>}
          <PaymentList payments={purchase.payments} debtCurrency={purchase.balanceCurrency} onDelete={unpay} />
          {purchase.balance > 0 && (
            <div style={{ marginTop: 'var(--s-md)' }}>
              <PaymentForm debtCurrency={purchase.balanceCurrency} balance={purchase.balance} defaultRate={purchase.rate} onSubmit={pay} submitLabel="Registrar pago" devices={purchase.debtCurrency ? undefined : devices} />
            </div>
          )}
          <h3 className="section-title">Datos</h3>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="pd-date">Fecha</label>
              <input id="pd-date" className="input" type="date" value={meta.date} onChange={(e) => setMeta({ ...meta, date: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="pd-sup">Proveedor</label>
              <input id="pd-sup" className="input" value={meta.supplier} onChange={(e) => setMeta({ ...meta, supplier: e.target.value })} />
            </div>
            <div className="field full">
              <label htmlFor="pd-note">Nota</label>
              <input id="pd-note" className="input" value={meta.note} onChange={(e) => setMeta({ ...meta, note: e.target.value })} />
            </div>
          </div>
          <p className="hint">Para corregir el costo de una unidad, editala desde Stock.</p>
          <div className="btn-row">
            <button type="button" className="btn" onClick={save}>
              Guardar cambios
            </button>
            <button type="button" className="btn btn--danger-ghost" onClick={remove}>
              Borrar compra
            </button>
          </div>
        </>
      )}
      {isTrade && <p className="hint">Este equipo entró en un canje: se borra borrando la venta.</p>}
    </Sheet>
  );
}

export default function AdminPurchases() {
  const { call, toast } = useAdmin();
  const [view, setView] = useState('all');
  const [period, setPeriod] = useState(PRESETS[0][2]());
  const query = view === 'pending' ? '?pending=true' : periodQuery(period);
  const { data, error, loading, reload } = useFetch(() => call(`/admin/purchases${query}`), [call, query]);
  const owedList = useFetch(() => call('/admin/purchases?pending=true'), [call]);
  const owed = (owedList.data ?? []).reduce((o, p) => ({ ...o, [p.balanceCurrency]: o[p.balanceCurrency] + p.balance, count: o.count + 1 }), { USD: 0, ARS: 0, count: 0 });
  const owedText = [owed.USD && usd(Math.round(owed.USD * 100) / 100), owed.ARS && ars(owed.ARS)].filter(Boolean).join(' + ') || 'Nada';
  const refresh = () => {
    reload();
    owedList.reload();
  };
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState(null);

  const totals = useMemo(() => {
    const t = { usd: 0, ars: 0, units: 0 };
    for (const p of data ?? []) {
      t.usd += p.totalUsd;
      t.ars += p.totalArs;
      t.units += p.units.length;
    }
    return t;
  }, [data]);

  const describe = (p) => {
    const counts = {};
    for (const u of p.units) {
      const k = productLabel(u.product);
      counts[k] = (counts[k] ?? 0) + 1;
    }
    return Object.entries(counts)
      .map(([k, n]) => (n > 1 ? `${n}× ${k}` : k))
      .join(', ');
  };

  return (
    <>
      <div className="admin-top">
        <h2 className="t-title3">Compras y pagos</h2>
        <button type="button" className="btn" onClick={() => setAdding(true)}>
          Nueva compra
        </button>
      </div>
      <div className="toolbar">
        <div className="seg-mini" role="group" aria-label="Qué compras ver">
          <button type="button" aria-pressed={view === 'all'} onClick={() => setView('all')}>
            Todas
          </button>
          <button type="button" aria-pressed={view === 'pending'} onClick={() => setView('pending')}>
            A pagar{owed.count ? ` (${owed.count})` : ''}
          </button>
        </div>
      </div>
      {view === 'all' && <PeriodPicker value={period} onChange={setPeriod} allowAll />}
      {data && (
        <div className={`kpis${view === 'all' ? ' kpis--3' : ''}`}>
          {view === 'all' ? (
            <>
              <Kpi label="Invertido" usdValue={totals.usd} arsValue={totals.ars} hero />
              <Kpi label="Unidades" text={totals.units} sub={`${data.length} compras`} />
              <Kpi label="Les debemos (todo)" text={owedText} sub={owed.count ? `${owed.count} compra${owed.count === 1 ? '' : 's'}` : 'todo pagado'} />
            </>
          ) : (
            <Kpi label="Les debemos" text={owedText} sub={`${owed.count} compra${owed.count === 1 ? '' : 's'}`} hero />
          )}
        </div>
      )}
      {loading && <p className="loading">Cargando…</p>}
      {error && <p className="alert">{error.message}</p>}
      {data && !data.length && (
        <div className="list empty">
          <strong>{view === 'pending' ? 'No le deben nada a nadie.' : 'Sin compras en este período.'}</strong>
          <p>{view === 'pending' ? 'Las compras con deuda aparecen acá.' : 'Cargá lo que compraron con "Nueva compra": suma stock solo.'}</p>
        </div>
      )}
      {data?.length > 0 && (
        <div className="list">
          {data.map((p) => (
            <button key={p.id} type="button" className="row" style={{ gridTemplateColumns: '64px minmax(0,1fr) auto' }} onClick={() => setOpen(p.id)}>
              <span className="muted t-caption">{dateShort(p.date)}</span>
              <span className="row-main">
                <strong>{describe(p) || 'Sin unidades'}</strong>
                <span>{p.supplier ?? 'Sin proveedor'}</span>
                {p.balance > 0 && (
                  <span className="tags">
                    <span className="tag tag--warn">Le debemos {money(p.balance, p.balanceCurrency)}</span>
                  </span>
                )}
              </span>
              <span className="row-side">
                <strong>{usd(p.totalUsd)}</strong>
                <span>{ars(p.totalArs)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {adding && (
        <NewPurchase
          onClose={() => setAdding(false)}
          onSaved={(p) => {
            setAdding(false);
            refresh();
            toast(`Compra guardada: ${p.units.length} unidad${p.units.length === 1 ? '' : 'es'} al stock`);
          }}
        />
      )}
      {open && (
        <PurchaseDetail
          purchaseId={open}
          onClose={() => setOpen(null)}
          onChanged={(t, close) => {
            refresh();
            if (close) setOpen(null);
            if (t) toast(t);
          }}
        />
      )}
    </>
  );
}
