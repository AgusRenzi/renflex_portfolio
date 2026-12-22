import { useId, useMemo, useState } from 'react';
import { ars, money, productLabel, today, usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { Sheet } from '../../components/ui.jsx';
import { blankNewProduct, convert, errorList, MoneyFields, ProductPicker, productRef, useAdmin, useCustomerCheck } from './kit.jsx';

const r2 = (n) => Math.round(n * 100) / 100;

// Pregunta visible + opciones
function Seg({ label, value, options, onChange }) {
  const id = useId();
  return (
    <div className="field" style={{ marginBottom: 'var(--s-md)' }}>
      <span className="t-callout" style={{ fontWeight: 600 }} id={id}>
        {label}
      </span>
      <div className="seg-mini" role="group" aria-labelledby={id} style={{ justifySelf: 'start' }}>
        {options.map(([v, text]) => (
          <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Venta por proveedor: el equipo lo tiene el proveedor; al venderlo se le
 * compra a costo. Un solo formulario: costo, venta, canje (quién se lo queda),
 * cómo paga el cliente y si al proveedor ya se le pagó.
 */
export function SupplierSale({ onClose, onSaved }) {
  const { call } = useAdmin();
  const [checkCustomer, customerDialog] = useCustomerCheck();
  const products = useFetch(() => call('/admin/products'), [call]);
  const suppliers = useFetch(() => call('/admin/suppliers'), [call]);
  const categories = useFetch(() => call('/admin/categories'), [call]);

  const [date, setDate] = useState(today());
  const [m, setM] = useState({ currency: 'USD', rate: '' });
  const [productId, setProductId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [cost, setCost] = useState('');
  const [price, setPrice] = useState('');
  const [cust, setCust] = useState({ name: '', phone: '' });
  const [trade, setTrade] = useState(null);
  const [collect, setCollect] = useState({ mode: 'FULL', currency: 'ARS', amount: '', plan: '', first: '' });
  const [paid, setPaid] = useState('PENDING');
  // Lo que se le debe al proveedor: por defecto, igual que el cliente (misma moneda, a medida que paga)
  // Lo que se le debe al proveedor: por defecto en la moneda de la venta (la del costo)
  const [debt, setDebt] = useState({ mirror: true, currency: null, amount: '', plan: '' });
  const mirror = debt.mirror && collect.mode === 'PENDING';
  const debtCurrency = debt.currency ?? m.currency;
  const [errors, setErrors] = useState([]);
  const [saving, setSaving] = useState(false);
  const rate = Number(m.rate) || 0;

  // Primero los productos que tienen proveedor, agrupados por proveedor
  const groups = useMemo(() => {
    const g = {};
    for (const p of products.data ?? []) {
      const key = p.supplier?.name ?? (p.fromSupplier ? 'Sin proveedor asignado' : null);
      if (key) (g[key] ??= []).push(p);
    }
    return Object.entries(g).sort(([a], [b]) => a.localeCompare(b));
  }, [products.data]);
  const others = (products.data ?? []).filter((p) => !p.supplier && !p.fromSupplier);

  const inCur = (usdValue) => (usdValue == null ? '' : String(m.currency === 'USD' ? usdValue : Math.round(usdValue * rate)));
  const pick = (id) => {
    setProductId(id);
    const p = products.data?.find((x) => x.id === Number(id));
    if (!p) return;
    setSupplierId(p.supplierId ? String(p.supplierId) : supplierId);
    setCost(inCur(p.costUsd));
    setPrice(inCur(p.priceUsd));
  };

  const s = useMemo(() => {
    const c = convert(cost, m.currency, rate).usd;
    const pr = convert(price, m.currency, rate).usd;
    const t = trade ? convert(trade.value, m.currency, rate).usd : 0;
    const toSupplierCash = Math.max(0, c - (trade?.keeper === 'SUPPLIER' ? t : 0));
    return { cost: c, price: pr, trade: t, profit: pr - c, customerOwes: Math.max(0, pr - t), toSupplierCash };
  }, [cost, price, trade, m.currency, rate]);
  const dueIn = (cur) => (cur === 'USD' ? r2(s.customerOwes) : Math.round(s.customerOwes * rate));
  const owedIn = (cur) => (cur === 'USD' ? r2(s.toSupplierCash) : Math.round(s.toSupplierCash * rate));
  const debtAmount = debt.amount !== '' ? Number(debt.amount) || 0 : owedIn(debtCurrency);
  const debtOther = rate ? (debtCurrency === 'USD' ? `≈ ${ars(debtAmount * rate)}` : `≈ ${usd(r2(debtAmount / rate))}`) : '';
  // Lo máximo que se le puede pasar de lo cobrado ahora, en la moneda del cobro
  const debtIn = (cur) => (cur === debtCurrency ? debtAmount : cur === 'ARS' ? debtAmount * rate : debtAmount / rate);
  const first = collect.mode === 'PENDING' ? Number(collect.first) || 0 : 0;

  const submit = async (e) => {
    e.preventDefault();
    setErrors([]);
    if (!productId) return setErrors(['Elegí el producto que vendiste.']);
    const body = {
      date,
      productId: Number(productId),
      supplierId: supplierId ? Number(supplierId) : null,
      currency: m.currency,
      rate,
      cost: Number(cost) || 0,
      price: Number(price) || 0,
      customerName: cust.name || null,
      customerPhone: cust.phone || null,
      tradeIn: trade
        ? { ...productRef(trade.product), value: Number(trade.value) || 0, keeper: trade.keeper, listPriceUsd: trade.listPriceUsd === '' ? null : Number(trade.listPriceUsd), serial: trade.serial || null }
        : null,
      collect:
        collect.mode === 'FULL'
          ? { mode: 'FULL' }
          : {
              mode: 'PENDING',
              balanceCurrency: collect.currency,
              balanceAmount: collect.amount !== '' ? Number(collect.amount) : dueIn(collect.currency),
              plan: collect.plan || null,
              firstPayment: first > 0 ? { date, amount: first, currency: collect.currency, rate } : null,
            },
      supplierPaid:
        paid === 'FULL'
          ? { mode: 'FULL' }
          : {
              mode: 'PENDING',
              balanceCurrency: debtCurrency,
              balanceAmount: debtAmount,
              plan: mirror ? 'A medida que me paga el cliente' : debt.plan || null,
              // Si le pasás al proveedor lo que te pagó ahora el cliente, quedan unidos
              firstPayment: mirror && first > 0 ? { date, amount: r2(Math.min(first, debtIn(collect.currency))), currency: collect.currency, rate } : null,
            },
    };
    setSaving(true);
    try {
      // ¿Ya está cargado? Si hay alguien parecido, pregunta
      const who = await checkCustomer({ name: body.customerName, phone: body.customerPhone });
      if (!who) return setSaving(false);
      onSaved(await call('/admin/sales/supplier', { method: 'POST', body: { ...body, ...who } }));
    } catch (err) {
      setErrors(errorList(err));
      setSaving(false);
    }
  };

  return (
    <Sheet title="Venta por proveedor" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p className="hint" style={{ marginTop: 0 }}>
          El equipo lo tiene el proveedor: al guardar se registra solo la compra a costo, la venta y el canje.
        </p>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="ss-date">Fecha</label>
            <input id="ss-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <MoneyFields value={m} onChange={setM} idPrefix="ss" />

        <h3 className="section-title">Qué vendiste</h3>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="ss-prod">Producto</label>
            <select id="ss-prod" className="input" value={productId} onChange={(e) => pick(e.target.value)}>
              <option value="">{products.loading ? 'Cargando…' : 'Elegí el producto'}</option>
              {groups.map(([sup, list]) => (
                <optgroup key={sup} label={sup}>
                  {list.map((p) => (
                    <option key={p.id} value={p.id}>
                      {productLabel(p)}
                      {p.costUsd != null ? ` · costo ${usd(p.costUsd)}` : ''} · venta {usd(p.priceUsd)}
                    </option>
                  ))}
                </optgroup>
              ))}
              {others.length > 0 && (
                <optgroup label="Otros productos">
                  {others.map((p) => (
                    <option key={p.id} value={p.id}>
                      {productLabel(p)}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ss-sup">Proveedor</label>
            <select id="ss-sup" className="input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">Elegí</option>
              {suppliers.data?.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ss-cost">Precio de costo ({m.currency})</label>
            <input id="ss-cost" className="input" type="number" min="0" step="any" value={cost} onChange={(e) => setCost(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="ss-price">Precio de venta ({m.currency})</label>
            <input id="ss-price" className="input" type="number" min="0" step="any" value={price} onChange={(e) => setPrice(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="ss-name">Cliente</label>
            <input id="ss-name" className="input" placeholder="Nombre" value={cust.name} onChange={(e) => setCust({ ...cust, name: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="ss-phone">Teléfono</label>
            <input id="ss-phone" className="input" type="tel" value={cust.phone} onChange={(e) => setCust({ ...cust, phone: e.target.value })} />
          </div>
        </div>

        <h3 className="section-title">Canje</h3>
        <label className="check">
          <input
            type="checkbox"
            checked={Boolean(trade)}
            onChange={(e) =>
              setTrade(e.target.checked ? { product: { productId: '', isNew: true, newProduct: { ...blankNewProduct } }, value: '', keeper: 'SUPPLIER', listPriceUsd: '', serial: '' } : null)
            }
          />
          El cliente entregó un equipo
        </label>
        {trade && (
          <div className="line-item" style={{ marginTop: 'var(--s-sm)' }}>
            <ProductPicker id="ss-trade" products={products.data ?? []} categories={categories.data ?? []} value={trade.product} onChange={(product) => setTrade({ ...trade, product })} />
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="ss-tv">Lo tomaste a ({m.currency})</label>
              <input id="ss-tv" className="input" type="number" min="0" step="any" value={trade.value} onChange={(e) => setTrade({ ...trade, value: e.target.value })} />
            </div>
            <span className="t-callout" style={{ fontWeight: 600 }}>
              ¿Quién se queda el equipo?
            </span>
            <Seg
              label="¿Quién se queda el equipo?"
              value={trade.keeper}
              onChange={(keeper) => setTrade({ ...trade, keeper })}
              options={[
                ['SUPPLIER', 'Se lo queda el proveedor'],
                ['US', 'Me lo quedo yo'],
              ]}
            />
            <p className="hint" style={{ margin: 0 }}>
              {trade.keeper === 'SUPPLIER' ? 'El equipo paga parte de lo que le debés al proveedor.' : 'El equipo entra a tu stock y al proveedor le pagás todo en plata.'}
            </p>
          </div>
        )}

        {customerDialog}
        <h3 className="section-title">El cliente</h3>
        <Seg
          label="¿Cómo te paga el cliente?"
          value={collect.mode}
          onChange={(mode) => setCollect({ ...collect, mode })}
          options={[
            ['FULL', 'Pagó todo ahora'],
            ['PENDING', 'En cuotas o después'],
          ]}
        />
        {collect.mode === 'PENDING' && (
          <div className="line-item">
            <Seg
              label="¿En qué moneda te paga lo que falta?"
              value={collect.currency}
              onChange={(currency) => setCollect({ ...collect, currency, amount: '' })}
              options={[
                ['USD', 'Saldo en dólares'],
                ['ARS', 'Saldo en pesos'],
              ]}
            />
            <div className="form-grid">
              <div className="field">
                <label htmlFor="ss-agreed">Monto acordado ({collect.currency})</label>
                <input id="ss-agreed" className="input" type="number" min="0" step="any" placeholder={String(dueIn(collect.currency))} value={collect.amount} onChange={(e) => setCollect({ ...collect, amount: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="ss-plan">Plan (opcional)</label>
                <input id="ss-plan" className="input" placeholder="$240.000 los miércoles" value={collect.plan} onChange={(e) => setCollect({ ...collect, plan: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="ss-first">Te pagó ahora ({collect.currency}, opcional)</label>
                <input id="ss-first" className="input" type="number" min="0" step="any" placeholder="Seña o primera cuota" value={collect.first} onChange={(e) => setCollect({ ...collect, first: e.target.value })} />
              </div>
            </div>
          </div>
        )}

        <h3 className="section-title">El proveedor</h3>
        <Seg
          label="¿Le pagaste al proveedor?"
          value={paid}
          onChange={setPaid}
          options={[
            ['PENDING', 'Todavía no, le debo'],
            ['FULL', 'Sí, ya le pagué todo'],
          ]}
        />
        {paid === 'PENDING' && s.toSupplierCash > 0 && (
          <div className="line-item">
            {collect.mode === 'PENDING' && (
              <Seg
                label="¿Cuándo le pagás?"
                value={debt.mirror ? 'MIRROR' : 'FREE'}
                onChange={(v) => setDebt({ ...debt, mirror: v === 'MIRROR', amount: '' })}
                options={[
                  ['MIRROR', 'A medida que me paga el cliente'],
                  ['FREE', 'En otro plan'],
                ]}
              />
            )}
            <Seg
              label="¿En qué moneda le debés?"
              value={debtCurrency}
              onChange={(currency) => setDebt({ ...debt, currency, amount: '' })}
              options={[
                ['USD', 'Le debo dólares'],
                ['ARS', 'Le debo pesos'],
              ]}
            />
            <div className="form-grid">
              <div className="field">
                <label htmlFor="ss-debt">Le debo ({debtCurrency})</label>
                <input id="ss-debt" className="input" type="number" min="0" step="any" placeholder={String(owedIn(debtCurrency))} value={debt.amount} onChange={(e) => setDebt({ ...debt, amount: e.target.value })} />
                <span className="hint">
                  {debtAmount > 0 && debtOther ? `${money(debtAmount, debtCurrency)} ${debtOther}. ` : ''}Lo que le debés después del canje. Cada pago se descuenta de acá.
                </span>
              </div>
              {!mirror && (
                <div className="field">
                  <label htmlFor="ss-debt-plan">Plan (opcional)</label>
                  <input id="ss-debt-plan" className="input" placeholder="Todo el viernes" value={debt.plan} onChange={(e) => setDebt({ ...debt, plan: e.target.value })} />
                </div>
              )}
            </div>
            {mirror && (
              <p className="hint">
                Cada vez que cargues un cobro del cliente, le pagás al proveedor lo mismo en el mismo paso, hasta cubrir lo que le debés.
                {first > 0 ? ` Lo que te pagó ahora (${money(first, collect.currency)}) ya se lo pasás.` : ''}
              </p>
            )}
          </div>
        )}

        {trade?.keeper === 'SUPPLIER' && s.trade > s.cost && s.cost > 0 && (
          <p className="alert" role="alert">
            El canje ({usd(r2(s.trade))}) vale más que el costo ({usd(r2(s.cost))}): si se lo queda el proveedor, te tendría que dar plata. Elegí "Me lo quedo yo" o revisá los montos.
          </p>
        )}
        <div className="summary-box" aria-live="polite">
          <ul className="breakdown">
            <li>
              <span>El cliente paga</span>
              <span>
                {usd(r2(s.price))}
                {trade ? ` − equipo ${usd(r2(s.trade))} = ${usd(r2(s.customerOwes))}` : ''}
                {collect.mode === 'PENDING' ? ` (${first > 0 ? `${money(first, collect.currency)} ahora, ` : ''}el resto ${collect.plan || 'después'})` : ' (todo ahora)'}
              </span>
            </li>
            <li>
              <span>El proveedor recibe</span>
              <span>
                {trade?.keeper === 'SUPPLIER' ? `el equipo + ${usd(r2(s.toSupplierCash))}` : usd(r2(s.toSupplierCash))}
                {paid === 'PENDING' && s.toSupplierCash > 0 ? ` (le debés ${money(debtAmount, debtCurrency)}${mirror ? ', a medida que te paga el cliente' : ''})` : ''}
              </span>
            </li>
            <li className="sum">
              <span>Ganancia</span>
              <span className={s.profit < 0 ? 'neg' : 'accent'}>
                {usd(r2(s.profit))}
                {rate ? ` · ≈ ${ars(s.profit * rate)}` : ''}
              </span>
            </li>
          </ul>
          <p className="hint" style={{ margin: 'var(--s-sm) 0 0' }}>
            La ganancia en pesos final sale de lo que realmente cobrás y le pagás: se ajusta al cargar cada cuota y cada pago.
          </p>
        </div>
        {errors.length > 0 && (
          <div className="alert" role="alert">
            {errors.map((x) => (
              <div key={x}>{x}</div>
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

export const supplierSaleToast = (sale) =>
  `Venta guardada: ganancia ${usd(sale.profitUsd)}${sale.balance > 0 ? ` · falta cobrar ${money(sale.balance, sale.balanceCurrency)}` : ''}`;
