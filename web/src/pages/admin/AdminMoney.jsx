import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ars, dateShort, money, phoneToWhatsapp, usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { Kpi, useAdmin } from './kit.jsx';
import { SaleDetail } from './AdminSales.jsx';
import { SupplierSheet } from './AdminSuppliers.jsx';

const owedText = (o) => [o.USD && usd(o.USD), o.ARS && ars(o.ARS)].filter(Boolean).join(' + ') || 'Nada';

/** Un cliente que debe: al abrirlo, sus ventas con saldo. */
function CustomerDebt({ c, onOpenSale }) {
  return (
    <details className="card money-item">
      <summary>
        <span className="money-who">
          <strong>{c.name}</strong>
          <span className="muted t-caption">
            {c.sales.length} venta{c.sales.length === 1 ? '' : 's'}
            {c.phone ? ` · ${c.phone}` : ''}
          </span>
        </span>
        <strong className="money-amount">{owedText(c.owed)}</strong>
      </summary>
      <ul className="money-lines">
        {c.sales.map((s) => (
          <li key={s.id}>
            <button type="button" className="money-line" onClick={() => onOpenSale(s.id)}>
              <span>
                <strong>{s.description}</strong>
                <span className="muted t-caption" style={{ display: 'block' }}>
                  Venta #{s.id} · {dateShort(s.date)} · cobrado {money(s.collected, s.currency)} de {money(s.agreed, s.currency)}
                  {s.plan ? ` · ${s.plan}` : ''}
                  {s.lastPayment ? ` · último cobro ${dateShort(s.lastPayment)}` : ' · sin cobros todavía'}
                </span>
              </span>
              <span className="money-line-side">
                <strong>{money(s.balance, s.currency)}</strong>
                <span className="t-caption accent">Cobrar ›</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {c.phone && (
        <a className="btn btn--plain btn--sm" href={`https://wa.me/${phoneToWhatsapp(c.phone)}`} target="_blank" rel="noreferrer">
          Escribirle por WhatsApp
        </a>
      )}
    </details>
  );
}

/** Un proveedor al que se le debe: al abrirlo, por qué venta (o compra) se le debe. */
function SupplierDebt({ s, onOpenSale, onPay }) {
  return (
    <details className="card money-item">
      <summary>
        <span className="money-who">
          <strong>{s.name}</strong>
          <span className="muted t-caption">
            {s.debts.length} deuda{s.debts.length === 1 ? '' : 's'}
            {s.phone ? ` · ${s.phone}` : ''}
          </span>
        </span>
        <strong className="money-amount neg">{owedText(s.owed)}</strong>
      </summary>
      <ul className="money-lines">
        {s.debts.map((d) => (
          <li key={d.purchaseId} className="money-line money-line--static">
            <span>
              <strong>{d.sale ? `Por la venta a ${d.sale.customerName ?? 'sin nombre'}` : 'Por una compra'}</strong>
              <span className="muted t-caption" style={{ display: 'block' }}>
                {d.description} · {dateShort(d.sale?.date ?? d.date)}
                {d.paid > 0 ? ` · pagado ${money(d.paid, d.currency)} de ${money(d.total, d.currency)}` : ''}
                {d.plan ? ` · ${d.plan}` : ''}
              </span>
              {d.sale && (
                <button type="button" className="btn btn--ghost btn--sm" style={{ paddingLeft: 0 }} onClick={() => onOpenSale(d.sale.id)}>
                  Ver venta #{d.sale.id}
                </button>
              )}
            </span>
            <strong className="neg">{money(d.balance, d.currency)}</strong>
          </li>
        ))}
      </ul>
      {s.supplier ? (
        <button type="button" className="btn btn--sm" onClick={() => onPay(s.supplier)}>
          Pagarle
        </button>
      ) : (
        <p className="hint">Este proveedor está escrito a mano en la compra: pagale desde Compras → la compra, o cargalo en Proveedores.</p>
      )}
    </details>
  );
}

export default function AdminMoney() {
  const { call } = useAdmin();
  const navigate = useNavigate();
  const { data, error, loading, reload } = useFetch(() => call('/admin/money'), [call]);
  const all = useFetch(() => call('/admin/suppliers'), [call]);
  const clear = (all.data ?? []).filter((s) => !s.owed.USD && !s.owed.ARS);
  const [sale, setSale] = useState(null);
  const [supplier, setSupplier] = useState(null);

  return (
    <>
      <div className="admin-top">
        <h2 className="t-title3">Pagos y cobros</h2>
      </div>
      <p className="explain">Lo que te deben y lo que debés hoy, de cualquier fecha. Tocá cada uno para ver el detalle y cobrar o pagar.</p>
      {loading && !data && <p className="loading">Cargando…</p>}
      {error && <p className="alert">{error.message}</p>}
      {data && (
        <>
          <div className="kpis" style={{ gridTemplateColumns: 'repeat(2, minmax(0,1fr))' }}>
            <Kpi label="Me deben" text={owedText(data.toCollect.totals)} sub={`${data.toCollect.customers.length} cliente${data.toCollect.customers.length === 1 ? '' : 's'}`} hero />
            <Kpi label="Debo" text={owedText(data.toPay.totals)} sub={`${data.toPay.suppliers.length} proveedor${data.toPay.suppliers.length === 1 ? '' : 'es'}`} />
          </div>
          <div className="money-cols">
            <section aria-labelledby="m-collect">
              <h3 id="m-collect" className="section-title">
                Me deben
              </h3>
              {data.toCollect.customers.length ? (
                <div className="money-list">
                  {data.toCollect.customers.map((c) => (
                    <CustomerDebt key={c.key} c={c} onOpenSale={setSale} />
                  ))}
                </div>
              ) : (
                <p className="muted">Nadie te debe nada.</p>
              )}
            </section>
            <section aria-labelledby="m-pay">
              <h3 id="m-pay" className="section-title">
                Debo
              </h3>
              {data.toPay.suppliers.length ? (
                <div className="money-list">
                  {data.toPay.suppliers.map((s) => (
                    <SupplierDebt key={s.key} s={s} onOpenSale={setSale} onPay={setSupplier} />
                  ))}
                </div>
              ) : (
                <p className="muted">No le debés nada a nadie.</p>
              )}
              {clear.length > 0 && (
                <div className="clear-suppliers">
                  <span className="muted t-caption">Al día (tocá uno si en realidad le debés):</span>
                  <div className="btn-row" style={{ gap: 'var(--s-xs)' }}>
                    {clear.map((s) => (
                      <button key={s.id} type="button" className="chip" onClick={() => setSupplier(s)}>
                        {s.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        </>
      )}
      {sale && (
        <SaleDetail
          saleId={sale}
          onClose={() => setSale(null)}
          onChanged={(_msg, close) => {
            reload();
            if (close) setSale(null);
          }}
        />
      )}
      {supplier && <SupplierSheet supplier={supplier} onClose={() => setSupplier(null)} onEdit={() => navigate('/admin/proveedores')} onChanged={() => (reload(), all.reload())} />}
    </>
  );
}
