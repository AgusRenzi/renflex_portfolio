import { useMemo, useState } from 'react';
import { ars, dateShort, money, productLabel, today, usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { Sheet } from '../../components/ui.jsx';
import {
  blankNewProduct,
  convert,
  errorList,
  Kpi,
  MoneyFields,
  PaymentForm,
  PaymentList,
  PeriodPicker,
  PRESETS,
  ProductPicker,
  productRef,
  periodQuery,
  useAdmin,
  useCustomerCheck,
} from './kit.jsx';
import { SupplierSale, supplierSaleToast } from './SupplierSale.jsx';
import { OwedNowForm, PurchaseDebtEditor } from './debts.jsx';

const PAYMENTS = ['Efectivo USD', 'Efectivo pesos', 'Transferencia', 'Pesos en cuotas', 'Mixto'];
const r2 = (n) => Math.round(n * 100) / 100;

function groupLabel(g) {
  const cost = g.costUsd != null ? `costo ${usd(g.costUsd)}` : 'sin costo';
  return `${productLabel(g.product)}${g.product.condition === 'USED' ? ' · usado' : ''} · ${cost} · ${g.quantity} u.`;
}

function NewSale({ onClose, onSaved }) {
  const { call } = useAdmin();
  const [checkCustomer, customerDialog] = useCustomerCheck();
  const stock = useFetch(() => call('/admin/stock'), [call]);
  const products = useFetch(() => call('/admin/products?includeInactive=true'), [call]);
  const categories = useFetch(() => call('/admin/categories'), [call]);
  const customers = useFetch(() => call('/admin/users?role=CUSTOMER&active=true'), [call]);

  const [date, setDate] = useState(today());
  const [cust, setCust] = useState({ userId: '', name: '', phone: '' });
  const [m, setM] = useState({ currency: 'USD', rate: '' });
  const [payment, setPayment] = useState(PAYMENTS[0]);
  const [note, setNote] = useState('');
  const [lines, setLines] = useState([{ kind: 'stock', groupKey: '', price: '' }]);
  const [trade, setTrade] = useState(null);
  // Cómo paga lo que falta: todo ahora, o queda saldo (en USD o en pesos)
  const [collect, setCollect] = useState({ mode: 'FULL', currency: 'ARS', amount: '', plan: '', first: '' });
  const [errors, setErrors] = useState([]);
  const [saving, setSaving] = useState(false);

  const groups = stock.data ?? [];
  const rate = Number(m.rate) || 0;

  // Asigna a cada línea de stock una unidad distinta de su grupo
  const assigned = useMemo(() => {
    const used = new Set();
    return lines.map((l) => {
      if (l.kind !== 'stock' || !l.groupKey) return null;
      const g = groups.find((x) => x.key === l.groupKey);
      const unitId = g?.unitIds.find((id) => !used.has(id));
      if (unitId) used.add(unitId);
      return unitId ? { unitId, group: g } : { unitId: null, group: g };
    });
  }, [lines, groups]);

  const setLine = (i, patch) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const pickGroup = (i, key) => {
    const g = groups.find((x) => x.key === key);
    const price = g?.listPriceUsd != null ? (m.currency === 'USD' ? g.listPriceUsd : Math.round(g.listPriceUsd * rate)) : '';
    setLine(i, { groupKey: key, price: String(price) });
  };

  const summary = useMemo(() => {
    let totalUsd = 0;
    let costUsd = 0;
    let missingCost = 0;
    lines.forEach((l, i) => {
      totalUsd += convert(l.price, m.currency, rate).usd;
      if (l.kind === 'stock') {
        const c = assigned[i]?.group?.costUsd;
        if (c == null) missingCost += l.groupKey ? 1 : 0;
        costUsd += c ?? 0;
      } else if (l.cost !== '' && l.cost != null) costUsd += convert(l.cost, m.currency, rate).usd;
    });
    const tradeUsd = trade ? convert(trade.value, m.currency, rate).usd : 0;
    const dueUsd = totalUsd - tradeUsd;
    return { totalUsd, costUsd, profitUsd: totalUsd - costUsd, tradeUsd, dueUsd, missingCost };
  }, [lines, assigned, trade, m, rate]);

  // Lo que falta, en la moneda en que lo va a pagar (si no escribieron otro monto)
  const dueIn = (cur) => (cur === 'USD' ? r2(summary.dueUsd) : Math.round(summary.dueUsd * rate));
  const agreed = collect.amount !== '' ? Number(collect.amount) : dueIn(collect.currency);

  const submit = async (e) => {
    e.preventDefault();
    setErrors([]);
    const items = [];
    for (const [i, l] of lines.entries()) {
      if (l.kind === 'stock') {
        if (!assigned[i]?.unitId) return setErrors([`Línea ${i + 1}: elegí un producto del stock (o no quedan unidades de ese grupo).`]);
        items.push({ unitId: assigned[i].unitId, price: Number(l.price) || 0 });
      } else {
        if (!l.description?.trim()) return setErrors([`Línea ${i + 1}: escribí qué vendiste.`]);
        items.push({ description: l.description.trim(), price: Number(l.price) || 0, cost: l.cost === '' || l.cost == null ? null : Number(l.cost) });
      }
    }
    const body = {
      date,
      currency: m.currency,
      rate,
      paymentMethod: payment,
      note: note || null,
      customerId: cust.userId ? Number(cust.userId) : null,
      customerName: cust.name || null,
      customerPhone: cust.phone || null,
      items,
      tradeIn: trade
        ? { ...productRef(trade.product), value: Number(trade.value) || 0, listPriceUsd: trade.listPriceUsd === '' ? null : Number(trade.listPriceUsd), serial: trade.serial || null }
        : null,
      collect:
        collect.mode === 'FULL'
          ? { mode: 'FULL' }
          : {
              mode: 'PENDING',
              balanceCurrency: collect.currency,
              balanceAmount: agreed,
              plan: collect.plan || null,
              firstPayment: Number(collect.first) > 0 ? { date, amount: Number(collect.first), currency: collect.currency, rate } : null,
            },
    };
    setSaving(true);
    try {
      // ¿Ya está cargado? Si hay alguien parecido, pregunta
      const who = await checkCustomer({ customerId: body.customerId, name: body.customerName, phone: body.customerPhone });
      if (!who) return setSaving(false);
      onSaved(await call('/admin/sales', { method: 'POST', body: { ...body, ...who } }));
    } catch (err) {
      setErrors(errorList(err));
      setSaving(false);
    }
  };

  return (
    <Sheet title="Nueva venta" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="s-date">Fecha</label>
            <input id="s-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="s-pay">Forma de pago</label>
            <select id="s-pay" className="input" value={payment} onChange={(e) => setPayment(e.target.value)}>
              {PAYMENTS.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </div>
        </div>
        <MoneyFields value={m} onChange={setM} idPrefix="s" />

        {customerDialog}
        <h3 className="section-title">Cliente</h3>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="s-cust">Cliente ya cargado (opcional)</label>
            <select
              id="s-cust"
              className="input"
              value={cust.userId}
              onChange={(e) => {
                const u = customers.data?.find((x) => x.id === Number(e.target.value));
                setCust(u ? { userId: String(u.id), name: u.name, phone: u.phone ?? '' } : { ...cust, userId: '' });
              }}
            >
              <option value="">Nuevo o escribirlo abajo</option>
              {customers.data?.map((u) => (
                <option key={u.id} value={u.id}>
                  {[u.name, u.phone, u.email].filter(Boolean).join(' · ')}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="s-name">Nombre</label>
            <input id="s-name" className="input" value={cust.name} onChange={(e) => setCust({ ...cust, name: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="s-phone">Teléfono</label>
            <input id="s-phone" className="input" type="tel" value={cust.phone} onChange={(e) => setCust({ ...cust, phone: e.target.value })} />
          </div>
        </div>

        <h3 className="section-title">Qué vendiste</h3>
        <div className="line-items">
          {lines.map((l, i) => (
            <div className="line-item" key={i}>
              {l.kind === 'stock' ? (
                <div className="field" style={{ marginBottom: 0 }}>
                  <label htmlFor={`s-g-${i}`}>Del stock</label>
                  <select id={`s-g-${i}`} className="input" value={l.groupKey} onChange={(e) => pickGroup(i, e.target.value)}>
                    <option value="">{stock.loading ? 'Cargando…' : 'Elegí un producto'}</option>
                    {groups.map((g) => (
                      <option key={g.key} value={g.key}>
                        {groupLabel(g)}
                      </option>
                    ))}
                  </select>
                  {l.groupKey && !assigned[i]?.unitId && <span className="error">No quedan más unidades de ese grupo.</span>}
                </div>
              ) : (
                <div className="form-grid">
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor={`s-d-${i}`}>Descripción</label>
                    <input id={`s-d-${i}`} className="input" placeholder="Funda, cargador, service…" value={l.description ?? ''} onChange={(e) => setLine(i, { description: e.target.value })} />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor={`s-c-${i}`}>Costo ({m.currency})</label>
                    <input id={`s-c-${i}`} className="input" type="number" min="0" step="any" value={l.cost ?? ''} onChange={(e) => setLine(i, { cost: e.target.value })} />
                  </div>
                </div>
              )}
              <div className="btn-row" style={{ alignItems: 'end' }}>
                <div className="field" style={{ marginBottom: 0, flex: '1 1 160px' }}>
                  <label htmlFor={`s-p-${i}`}>Precio de venta ({m.currency})</label>
                  <input id={`s-p-${i}`} className="input" type="number" min="0" step="any" value={l.price} onChange={(e) => setLine(i, { price: e.target.value })} />
                </div>
                {lines.length > 1 && (
                  <button type="button" className="btn btn--danger-ghost btn--sm" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>
                    Quitar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="btn-row">
          <button type="button" className="btn btn--plain btn--sm" onClick={() => setLines((ls) => [...ls, { kind: 'stock', groupKey: '', price: '' }])}>
            + Del stock
          </button>
          <button type="button" className="btn btn--plain btn--sm" onClick={() => setLines((ls) => [...ls, { kind: 'free', description: '', cost: '', price: '' }])}>
            + Otro ítem
          </button>
        </div>

        <h3 className="section-title">Canje</h3>
        <label className="check">
          <input
            type="checkbox"
            checked={Boolean(trade)}
            onChange={(e) => setTrade(e.target.checked ? { product: { productId: '', isNew: false, newProduct: blankNewProduct }, value: '', listPriceUsd: '', serial: '' } : null)}
          />
          Recibí un equipo como parte de pago
        </label>
        {trade && (
          <div className="line-item" style={{ marginTop: 'var(--s-sm)' }}>
            <ProductPicker id="s-trade" products={products.data ?? []} categories={categories.data ?? []} value={trade.product} onChange={(product) => setTrade({ ...trade, product })} />
            <div className="form-grid">
              <div className="field">
                <label htmlFor="s-tv">Lo tomaste a ({m.currency})</label>
                <input id="s-tv" className="input" type="number" min="0" step="any" value={trade.value} onChange={(e) => setTrade({ ...trade, value: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="s-tl">Lo vas a vender a (USD, opcional)</label>
                <input id="s-tl" className="input" type="number" min="0" value={trade.listPriceUsd} onChange={(e) => setTrade({ ...trade, listPriceUsd: e.target.value })} />
              </div>
              <div className="field full">
                <label htmlFor="s-ts">IMEI o serie (opcional)</label>
                <input id="s-ts" className="input" value={trade.serial} onChange={(e) => setTrade({ ...trade, serial: e.target.value })} />
              </div>
            </div>
            <p className="hint" style={{ margin: 0 }}>
              Entra al stock con ese valor como costo. Si después se lo das a un proveedor como pago, lo cargás en Compras.
            </p>
          </div>
        )}

        <h3 className="section-title">Cobro</h3>
        <div className="seg-mini" role="group" aria-label="Cómo paga" style={{ marginBottom: 'var(--s-md)' }}>
          <button type="button" aria-pressed={collect.mode === 'FULL'} onClick={() => setCollect({ ...collect, mode: 'FULL' })}>
            Pagó todo
          </button>
          <button type="button" aria-pressed={collect.mode === 'PENDING'} onClick={() => setCollect({ ...collect, mode: 'PENDING' })}>
            Queda debiendo
          </button>
        </div>
        {collect.mode === 'PENDING' && (
          <div className="line-item">
            <div className="form-grid">
              <div className="field">
                <span className="t-callout" style={{ fontWeight: 600 }}>
                  Lo que falta lo paga en
                </span>
                <div className="seg-mini" role="group" aria-label="Moneda del saldo" style={{ justifySelf: 'start' }}>
                  {['USD', 'ARS'].map((c) => (
                    <button key={c} type="button" aria-pressed={collect.currency === c} onClick={() => setCollect({ ...collect, currency: c, amount: '' })}>
                      {c === 'USD' ? 'Saldo en dólares' : 'Saldo en pesos'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <label htmlFor="s-agreed">Monto acordado ({collect.currency})</label>
                <input id="s-agreed" className="input" type="number" min="0" step="any" placeholder={String(dueIn(collect.currency))} value={collect.amount} onChange={(e) => setCollect({ ...collect, amount: e.target.value })} />
                <span className="hint">Si lo dejás vacío: {money(dueIn(collect.currency), collect.currency)}{collect.currency === 'ARS' && rate ? ` (al dólar ${ars(rate)})` : ''}.</span>
              </div>
              <div className="field">
                <label htmlFor="s-plan">Plan de pago (opcional)</label>
                <input id="s-plan" className="input" placeholder="$240.000 todos los miércoles" value={collect.plan} onChange={(e) => setCollect({ ...collect, plan: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="s-first">¿Pagó algo hoy? ({collect.currency})</label>
                <input id="s-first" className="input" type="number" min="0" step="any" value={collect.first} onChange={(e) => setCollect({ ...collect, first: e.target.value })} />
              </div>
            </div>
            <p className="hint" style={{ margin: 0 }}>
              Las cuotas que vayan llegando las cargás después, desde la venta.
            </p>
          </div>
        )}

        <div className="field" style={{ marginTop: 'var(--s-base)' }}>
          <label htmlFor="s-note">Nota (opcional)</label>
          <input id="s-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>

        <div className="summary-box" aria-live="polite">
          <ul className="breakdown">
            <li>
              <span>Total de la venta</span>
              <span>{usd(r2(summary.totalUsd))}</span>
            </li>
            {trade && (
              <li>
                <span>Equipo recibido</span>
                <span>− {usd(r2(summary.tradeUsd))}</span>
              </li>
            )}
            <li>
              <span>{collect.mode === 'FULL' ? 'Cobrado hoy' : 'Queda a cobrar'}</span>
              <span>{collect.mode === 'FULL' ? money(dueIn(m.currency), m.currency) : money(Math.max(0, agreed - (Number(collect.first) || 0)), collect.currency)}</span>
            </li>
            <li>
              <span>Costo</span>
              <span>{usd(r2(summary.costUsd))}</span>
            </li>
            <li className="sum">
              <span>Ganancia</span>
              <span className={summary.profitUsd < 0 ? 'neg' : 'accent'}>{usd(r2(summary.profitUsd))}</span>
            </li>
          </ul>
          <p className="hint" style={{ margin: 'var(--s-sm) 0 0' }}>
            La ganancia en pesos se calcula con lo que realmente entra y sale: se ajusta sola cuando cargás los cobros y lo que le pagás al proveedor.
          </p>
          {summary.missingCost > 0 && (
            <p className="hint" style={{ margin: 'var(--s-xs) 0 0' }}>
              {summary.missingCost} unidad{summary.missingCost === 1 ? '' : 'es'} sin costo cargado: la ganancia sale más alta de lo real.
            </p>
          )}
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
            {saving ? 'Guardando…' : 'Guardar venta'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** Corregir una venta ya cargada (lo que no cambia qué equipo se vendió). */
function EditSale({ sale, onCancel, onSaved }) {
  const { call } = useAdmin();
  const [checkCustomer, customerDialog] = useCustomerCheck();
  const inCur = (usdValue) => String(sale.currency === 'USD' ? usdValue : Math.round(usdValue * sale.rate));
  const [f, setF] = useState({
    date: sale.date.slice(0, 10),
    customerName: sale.customerName ?? '',
    customerPhone: sale.customerPhone ?? '',
    paymentMethod: sale.paymentMethod ?? '',
    note: sale.note ?? '',
    paymentPlan: sale.paymentPlan ?? '',
    balanceAmount: '',
    prices: Object.fromEntries(sale.items.map((i) => [i.id, inCur(i.priceUsd)])),
  });
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const pending = sale.balanceAmount > sale.collectedAmount + 0.009 || sale.paymentPlan;

  const submit = async (e) => {
    e.preventDefault();
    setErrors([]);
    setBusy(true);
    try {
      const body = { date: f.date, paymentMethod: f.paymentMethod || null, note: f.note || null, paymentPlan: f.paymentPlan || null };
      if (f.customerName !== (sale.customerName ?? '')) {
        // ¿Ya está cargado? Si hay alguien parecido, pregunta
        const who = await checkCustomer({ name: f.customerName, phone: f.customerPhone });
        if (!who) return setBusy(false);
        Object.assign(body, { customerName: f.customerName || null, ...who });
      }
      if (f.customerPhone !== (sale.customerPhone ?? '')) body.customerPhone = f.customerPhone || null;
      const items = sale.items.filter((i) => f.prices[i.id] !== inCur(i.priceUsd)).map((i) => ({ id: i.id, price: Number(f.prices[i.id]) || 0 }));
      if (items.length) body.items = items;
      if (f.balanceAmount !== '') body.balanceAmount = Number(f.balanceAmount) || 0;
      onSaved(await call(`/admin/sales/${sale.id}`, { method: 'PATCH', body }));
    } catch (err) {
      setErrors(errorList(err));
      setBusy(false);
    }
  };

  return (
    <form className="line-item" onSubmit={submit} noValidate style={{ marginBottom: 'var(--s-base)' }}>
      {customerDialog}
      <div className="form-grid">
        <div className="field">
          <label htmlFor="es-date">Fecha</label>
          <input id="es-date" className="input" type="date" value={f.date} onChange={set('date')} />
        </div>
        <div className="field">
          <label htmlFor="es-method">Cómo pagó</label>
          <select id="es-method" className="input" value={f.paymentMethod} onChange={set('paymentMethod')}>
            <option value="">Sin indicar</option>
            {[...new Set([...PAYMENTS, ...(sale.paymentMethod ? [sale.paymentMethod] : [])])].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="es-name">Cliente</label>
          <input id="es-name" className="input" value={f.customerName} onChange={set('customerName')} />
        </div>
        <div className="field">
          <label htmlFor="es-phone">Teléfono</label>
          <input id="es-phone" className="input" type="tel" value={f.customerPhone} onChange={set('customerPhone')} />
        </div>
        {sale.items.map((i) => (
          <div className="field" key={i.id}>
            <label htmlFor={`es-price-${i.id}`}>
              Precio de {i.description} ({sale.currency})
            </label>
            <input id={`es-price-${i.id}`} className="input" type="number" min="0" step="any" value={f.prices[i.id]} onChange={(e) => setF((x) => ({ ...x, prices: { ...x.prices, [i.id]: e.target.value } }))} />
          </div>
        ))}
        {pending && (
          <>
            <div className="field">
              <label htmlFor="es-agreed">Monto acordado ({sale.balanceCurrency})</label>
              <input id="es-agreed" className="input" type="number" min="0" step="any" placeholder={String(sale.balanceAmount)} value={f.balanceAmount} onChange={set('balanceAmount')} />
              <span className="hint">Vacío: se ajusta solo si cambiás el precio.</span>
            </div>
            <div className="field">
              <label htmlFor="es-plan">Plan</label>
              <input id="es-plan" className="input" value={f.paymentPlan} onChange={set('paymentPlan')} />
            </div>
          </>
        )}
        <div className="field full">
          <label htmlFor="es-note">Nota</label>
          <input id="es-note" className="input" value={f.note} onChange={set('note')} />
        </div>
      </div>
      <p className="hint">Para cambiar qué equipo vendiste o el canje, borrá la venta y cargala de nuevo.</p>
      {errors.length > 0 && (
        <div className="alert" role="alert">
          {errors.map((x) => (
            <div key={x}>{x}</div>
          ))}
        </div>
      )}
      <div className="btn-row">
        <button className="btn btn--sm" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar cambios'}
        </button>
        <button type="button" className="btn btn--plain btn--sm" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function SaleDetail({ saleId, onClose, onChanged }) {
  const { call, confirm, toast } = useAdmin();
  const { data: sale, setData } = useFetch(() => call(`/admin/sales/${saleId}`), [call, saleId]);
  const [editing, setEditing] = useState(false);
  const [fixOwed, setFixOwed] = useState(false);
  const [fixSupplier, setFixSupplier] = useState(false);

  if (!sale) return null;
  const refreshSale = async () => {
    setData(await call(`/admin/sales/${sale.id}`));
    onChanged();
  };

  const pay = async (body) => {
    setData(await call(`/admin/sales/${sale.id}/payments`, { method: 'POST', body }));
    onChanged();
    toast('Cobro registrado');
  };
  const unpay = async (p) => {
    if (!(await confirm({ title: '¿Borrar este cobro?', confirmLabel: 'Borrar', danger: true }))) return;
    try {
      setData(await call(`/admin/sales/${sale.id}/payments/${p.id}`, { method: 'DELETE' }));
      onChanged();
    } catch (e) {
      toast(e.message);
    }
  };
  const remove = async () => {
    const ok = await confirm({
      title: `¿Borrar la venta #${sale.id}?`,
      message: sale.tradeIn ? 'Las unidades vuelven al stock y el equipo del canje sale del stock.' : 'Las unidades vuelven al stock.',
      confirmLabel: 'Borrar',
      danger: true,
    });
    if (!ok) return;
    try {
      await call(`/admin/sales/${sale.id}`, { method: 'DELETE' });
      onChanged('Venta borrada', true);
    } catch (e) {
      toast(e.message);
    }
  };
  const trade = sale.tradeIn?.units?.[0];

  return (
    <Sheet title={`Venta #${sale.id}`} onClose={onClose}>
      {editing && (
        <EditSale
          sale={sale}
          onCancel={() => setEditing(false)}
          onSaved={(s2) => {
            setData(s2);
            setEditing(false);
            onChanged();
            toast('Venta corregida');
          }}
        />
      )}
      <p className="muted">
        {[dateShort(sale.date), sale.customerName ?? 'Sin nombre', sale.customerPhone, sale.paymentMethod, `dólar a ${ars(sale.rate)}`].filter(Boolean).join(' · ')}
      </p>
      <ul className="breakdown">
        {sale.items.map((i) => (
          <li key={i.id}>
            <span>
              {i.description}
              {i.unit?.serial && <span className="muted t-caption"> · {i.unit.serial}</span>}
              <span className="muted t-caption" style={{ display: 'block' }}>
                costo {i.costUsd == null ? 'sin cargar' : usd(i.costUsd)}
              </span>
            </span>
            <span>{usd(i.priceUsd)}</span>
          </li>
        ))}
        {trade && (
          <li>
            <span>
              Recibido: {productLabel(trade.product)}
              {trade.serial && <span className="muted t-caption"> · {trade.serial}</span>}
              <span className="muted t-caption" style={{ display: 'block' }}>
                {trade.givenIn
                  ? `Se lo quedó el proveedor${trade.givenIn.purchase.supplier ? ` (${trade.givenIn.purchase.supplier})` : ''} como parte de pago`
                  : trade.saleItem
                    ? `Lo vendiste (venta #${trade.saleItem.saleId})`
                    : 'Está en tu stock'}
              </span>
            </span>
            <span>− {usd(sale.tradeInUsd)}</span>
          </li>
        )}
        <li className="sum">
          <span>Ganancia</span>
          <span className={sale.profitUsd < 0 ? 'neg' : 'accent'}>
            {usd(sale.profitUsd)} · {ars(sale.profitArs)}
          </span>
        </li>
      </ul>

      <h3 className="section-title">Cobros</h3>
      <div className="kpis" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
        <Kpi label="Acordado" text={money(sale.balanceAmount, sale.balanceCurrency)} />
        <Kpi label="Cobrado" text={money(sale.collectedAmount, sale.balanceCurrency)} />
        <Kpi label="Falta" text={money(sale.balance, sale.balanceCurrency)} hero={sale.balance > 0} />
      </div>
      {sale.paymentPlan && <p className="t-callout">Plan: {sale.paymentPlan}</p>}
      <PaymentList payments={sale.payments} debtCurrency={sale.balanceCurrency} onDelete={unpay} />
      {sale.balance > 0 && (
        <div style={{ marginTop: 'var(--s-md)' }}>
          <PaymentForm debtCurrency={sale.balanceCurrency} balance={sale.balance} defaultRate={sale.rate} onSubmit={pay} submitLabel="Registrar cobro" supplier={sale.supplierDebt} />
        </div>
      )}
      {sale.balance > 0 && (
        <p className="hint">Mientras falte cobrar, la ganancia en pesos estima lo que falta con el dólar del día de la venta ({ars(sale.rate)}).</p>
      )}
      <button type="button" className="btn btn--ghost btn--sm" aria-expanded={fixOwed} onClick={() => setFixOwed((x) => !x)} style={{ paddingLeft: 0 }}>
        {fixOwed ? 'Cerrar corrección' : 'Corregir lo que me debe'}
      </button>
      {fixOwed && (
        <OwedNowForm
          label="Hoy me debe"
          currency={sale.balanceCurrency}
          balance={sale.balance}
          rate={sale.rate}
          onSave={async (body) => {
            setData(await call(`/admin/sales/${sale.id}/owed`, { method: 'PUT', body }));
            setFixOwed(false);
            onChanged();
            toast('Deuda del cliente corregida');
          }}
        />
      )}

      {sale.supplierDebt && (
        <>
          <h3 className="section-title">Proveedor{sale.supplierDebt.supplier ? ` · ${sale.supplierDebt.supplier}` : ''}</h3>
          <div className="kpis" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
            <Kpi label="Le debías" text={money(sale.supplierDebt.total, sale.supplierDebt.currency)} />
            <Kpi label="Pagado" text={money(sale.supplierDebt.paid, sale.supplierDebt.currency)} />
            <Kpi label="Le debés" text={money(sale.supplierDebt.balance, sale.supplierDebt.currency)} hero={sale.supplierDebt.balance > 0} />
          </div>
          {sale.supplierDebt.plan && <p className="t-callout">Plan: {sale.supplierDebt.plan}</p>}
          <p className="hint">Al registrar un cobro podés pagarle al proveedor en el mismo paso.</p>
          <button type="button" className="btn btn--ghost btn--sm" aria-expanded={fixSupplier} onClick={() => setFixSupplier((x) => !x)} style={{ paddingLeft: 0 }}>
            {fixSupplier ? 'Cerrar' : 'Ver pagos al proveedor y corregir'}
          </button>
          {fixSupplier && <PurchaseDebtEditor purchaseId={sale.supplierDebt.purchaseId} onChanged={refreshSale} />}
        </>
      )}

      {sale.note && <p className="t-callout">{sale.note}</p>}
      <div className="btn-row" style={{ marginTop: 'var(--s-base)' }}>
        {!editing && (
          <button
            type="button"
            className="btn btn--plain"
            onClick={() => {
              setEditing(true);
              document.querySelector('.sheet')?.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            Editar venta
          </button>
        )}
        <button type="button" className="btn btn--danger-ghost" onClick={remove}>
          Borrar venta
        </button>
      </div>
    </Sheet>
  );
}

export default function AdminSales() {
  const { call, toast } = useAdmin();
  const [view, setView] = useState('all');
  const [period, setPeriod] = useState(PRESETS[0][2]());
  const query = view === 'pending' ? '?pending=true' : periodQuery(period);
  const { data, error, loading, reload } = useFetch(() => call(`/admin/sales${query}`), [call, query]);
  const pending = useFetch(() => call('/admin/sales?pending=true'), [call]);
  const [adding, setAdding] = useState(false);
  const [addingSupplier, setAddingSupplier] = useState(false);
  const [open, setOpen] = useState(null);

  const totals = useMemo(() => {
    const t = { usd: 0, ars: 0, profitUsd: 0, profitArs: 0, units: 0 };
    for (const s of data ?? []) {
      t.usd += s.totalUsd;
      t.ars += s.totalArs;
      t.profitUsd += s.profitUsd;
      t.profitArs += s.profitArs;
      t.units += s.items.length;
    }
    return t;
  }, [data]);
  const owed = useMemo(() => {
    const o = { USD: 0, ARS: 0, count: 0 };
    for (const s of pending.data ?? []) {
      o[s.balanceCurrency] += s.balance;
      o.count += 1;
    }
    return o;
  }, [pending.data]);
  const owedText = [owed.USD && usd(r2(owed.USD)), owed.ARS && ars(owed.ARS)].filter(Boolean).join(' + ') || 'Nada';

  const refresh = () => {
    reload();
    pending.reload();
  };

  return (
    <>
      <div className="admin-top">
        <h2 className="t-title3">Ventas y cobros</h2>
        <div className="btn-row">
          <button type="button" className="btn" onClick={() => setAddingSupplier(true)}>
            Venta por proveedor
          </button>
          <button type="button" className="btn btn--plain" onClick={() => setAdding(true)}>
            Venta de mi stock
          </button>
        </div>
      </div>
      <div className="toolbar">
        <div className="seg-mini" role="group" aria-label="Qué ventas ver">
          <button type="button" aria-pressed={view === 'all'} onClick={() => setView('all')}>
            Todas
          </button>
          <button type="button" aria-pressed={view === 'pending'} onClick={() => setView('pending')}>
            A cobrar{owed.count ? ` (${owed.count})` : ''}
          </button>
        </div>
      </div>
      {view === 'all' && <PeriodPicker value={period} onChange={setPeriod} allowAll />}
      {data && (
        <div className="kpis">
          {view === 'all' ? (
            <>
              <Kpi label="Ganancia bruta" usdValue={totals.profitUsd} arsValue={totals.profitArs} signed hero />
              <Kpi label="Vendido" usdValue={totals.usd} sub={`${data.length} venta${data.length === 1 ? '' : 's'} · ${totals.units} ${totals.units === 1 ? 'ítem' : 'ítems'}`} />
              <Kpi label="Margen" text={totals.usd ? `${Math.round((totals.profitUsd / totals.usd) * 100)} %` : '—'} sub="sobre lo vendido" />
              <Kpi label="Falta cobrar (todo)" text={owedText} sub={owed.count ? `${owed.count} venta${owed.count === 1 ? '' : 's'}` : 'todo cobrado'} />
            </>
          ) : (
            <Kpi label="Falta cobrar" text={owedText} sub={`${owed.count} venta${owed.count === 1 ? '' : 's'}`} hero />
          )}
        </div>
      )}
      {loading && <p className="loading">Cargando…</p>}
      {error && <p className="alert">{error.message}</p>}
      {data && !data.length && (
        <div className="list empty">
          <strong>{view === 'pending' ? 'No hay nada para cobrar.' : 'Sin ventas en este período.'}</strong>
          <p>{view === 'pending' ? 'Las ventas que quedan debiendo aparecen acá.' : 'Cargá la primera con "Venta por proveedor" o "Venta de mi stock".'}</p>
        </div>
      )}
      {data?.length > 0 && (
        <div className="list">
          {data.map((s) => (
            <button key={s.id} type="button" className="row" style={{ gridTemplateColumns: '64px minmax(0,1fr) auto' }} onClick={() => setOpen(s.id)}>
              <span className="muted t-caption">{dateShort(s.date)}</span>
              <span className="row-main">
                <strong>{s.items.map((i) => i.description).join(', ')}</strong>
                <span>
                  {s.customerName ?? 'Sin nombre'}
                  {s.tradeIn ? (s.tradeIn.units?.[0]?.givenIn ? ' · canje para el proveedor' : ' · con canje') : ''}
                  {s.paymentPlan ? ` · ${s.paymentPlan}` : ''}
                </span>
                {s.balance > 0 && (
                  <span className="tags">
                    <span className="tag tag--warn">Falta cobrar {money(s.balance, s.balanceCurrency)}</span>
                  </span>
                )}
              </span>
              <span className="row-side">
                <strong>{usd(s.totalUsd)}</strong>
                <span className={s.profitUsd < 0 ? 'neg' : 'accent'}>
                  {s.profitUsd < 0 ? 'Pérdida' : 'Gana'} {usd(Math.abs(s.profitUsd))}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
      {adding && (
        <NewSale
          onClose={() => setAdding(false)}
          onSaved={(s) => {
            setAdding(false);
            refresh();
            toast(`Venta guardada: ganancia ${usd(s.profitUsd)}${s.balance > 0 ? ` · falta cobrar ${money(s.balance, s.balanceCurrency)}` : ''}`);
          }}
        />
      )}
      {addingSupplier && (
        <SupplierSale
          onClose={() => setAddingSupplier(false)}
          onSaved={(s) => {
            setAddingSupplier(false);
            refresh();
            toast(supplierSaleToast(s));
          }}
        />
      )}
      {open && (
        <SaleDetail
          saleId={open}
          onClose={() => setOpen(null)}
          onChanged={(msg, close) => {
            refresh();
            if (close) setOpen(null);
            if (msg) toast(msg);
          }}
        />
      )}
    </>
  );
}
