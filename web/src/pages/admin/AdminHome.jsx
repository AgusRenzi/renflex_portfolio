import { Link } from 'react-router-dom';
import { ars, dateShort, money, usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { Kpi, PRESETS, periodQuery, useAdmin } from './kit.jsx';

const owedText = (o) => [o.USD && usd(o.USD), o.ARS && ars(o.ARS)].filter(Boolean).join(' + ') || 'Nada';
const FLOW_SIGN = { in: '+ ', out: '− ', none: '' };

/** Resumen: lo que hay que mirar de un vistazo (pensado para el celular). */
export default function AdminHome() {
  const { call } = useAdmin();
  const month = periodQuery(PRESETS[0][2]());
  const money$ = useFetch(() => call('/admin/money'), [call]);
  const stats = useFetch(() => call(`/admin/stats${month}`), [call, month]);
  const tx = useFetch(() => call(`/admin/transactions${month}`), [call, month]);
  const m = money$.data;
  const t = stats.data?.totals;

  return (
    <div className="home">
      <h2 className="t-title3">Resumen</h2>
      {(money$.error || stats.error) && <p className="alert">{(money$.error || stats.error).message}</p>}

      <div className="kpis kpis--3">
        <Kpi
          label="Ganancia del mes"
          text={t ? usd(t.netProfitUsd) : '…'}
          sub={t ? `${ars(t.netProfitArs)} · vendiste ${usd(t.salesUsd)} (${t.unitsSold} ${t.unitsSold === 1 ? 'equipo' : 'equipos'})` : ''}
          hero
        />
        <Kpi label="Me deben" text={m ? owedText(m.toCollect.totals) : '…'} sub={m ? `${m.toCollect.customers.length} cliente${m.toCollect.customers.length === 1 ? '' : 's'}` : ''} />
        <Kpi label="Debo" text={m ? owedText(m.toPay.totals) : '…'} sub={m ? `${m.toPay.suppliers.length} proveedor${m.toPay.suppliers.length === 1 ? '' : 'es'}` : ''} />
      </div>

      {m && (
        <div className="home-cols">
          <section className="card home-card" aria-labelledby="h-collect">
            <div className="home-card-head">
              <h3 id="h-collect" className="t-headline">
                Quién me debe
              </h3>
              <Link to="/admin/pagos">Ver todo ›</Link>
            </div>
            {m.toCollect.customers.length ? (
              <ul className="home-list">
                {m.toCollect.customers.slice(0, 5).map((c) => (
                  <li key={c.key}>
                    <span>
                      {c.name}
                      <span className="muted t-caption" style={{ display: 'block' }}>
                        {c.sales.map((s) => s.plan).filter(Boolean)[0] ?? `${c.sales.length} venta${c.sales.length === 1 ? '' : 's'}`}
                      </span>
                    </span>
                    <strong>{owedText(c.owed)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Nadie te debe nada.</p>
            )}
          </section>
          <section className="card home-card" aria-labelledby="h-pay">
            <div className="home-card-head">
              <h3 id="h-pay" className="t-headline">
                A quién le debo
              </h3>
              <Link to="/admin/pagos">Ver todo ›</Link>
            </div>
            {m.toPay.suppliers.length ? (
              <ul className="home-list">
                {m.toPay.suppliers.slice(0, 5).map((s) => (
                  <li key={s.key}>
                    <span>
                      {s.name}
                      <span className="muted t-caption" style={{ display: 'block' }}>
                        {s.debts[0]?.sale ? `por la venta a ${s.debts[0].sale.customerName ?? 'sin nombre'}` : `${s.debts.length} deuda${s.debts.length === 1 ? '' : 's'}`}
                      </span>
                    </span>
                    <strong className="neg">{owedText(s.owed)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No le debés nada a nadie.</p>
            )}
          </section>
        </div>
      )}

      <section className="card home-card" aria-labelledby="h-tx">
        <div className="home-card-head">
          <h3 id="h-tx" className="t-headline">
            Últimos movimientos
          </h3>
          <Link to="/admin/transacciones">Ver todos ›</Link>
        </div>
        {tx.data?.length ? (
          <ul className="home-list">
            {tx.data.slice(0, 8).map((r) => (
              <li key={r.key}>
                <span>
                  {r.type} · {r.who || r.detail}
                  <span className="muted t-caption" style={{ display: 'block' }}>
                    {dateShort(r.date)} · {r.detail}
                  </span>
                </span>
                <strong className={r.flow === 'out' ? 'neg' : r.flow === 'in' ? 'accent' : undefined}>
                  {FLOW_SIGN[r.flow]}
                  {money(r.amount, r.currency)}
                </strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">{tx.data ? 'Sin movimientos este mes.' : 'Cargando…'}</p>
        )}
      </section>
    </div>
  );
}
