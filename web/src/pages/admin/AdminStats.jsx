import { useEffect, useState } from 'react';
import { ars, money, monthLabel, usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { HBars, Kpi, MonthBars, PeriodPicker, PRESETS, periodQuery, useAdmin } from './kit.jsx';

export default function AdminStats() {
  const { call } = useAdmin();
  const [period, setPeriod] = useState(PRESETS[3][2]()); // 6 meses
  const [cur, setCur] = useState('USD');
  const q = periodQuery(period);
  const { data, error, loading } = useFetch(() => call(`/admin/stats${q}`), [call, q]);
  const [productKey, setProductKey] = useState('');

  useEffect(() => {
    if (data?.products.length && !data.products.some((p) => String(p.productId ?? p.name) === productKey)) {
      setProductKey(String(data.products[0].productId ?? data.products[0].name));
    }
  }, [data, productKey]);

  const v = (row, base) => (cur === 'USD' ? row[`${base}Usd`] : row[`${base}Ars`]);
  // Dólares con centavos (para que las partes sumen el total); pesos sin decimales
  const fmt = (n) => money(cur === 'USD' ? Math.round(n * 100) / 100 : Math.round(n), cur);
  const product = data?.products.find((p) => String(p.productId ?? p.name) === productKey);

  return (
    <>
      <div className="admin-top">
        <h2 className="t-title3">Estadísticas</h2>
        <div className="seg-mini" role="group" aria-label="Moneda">
          {['USD', 'ARS'].map((c) => (
            <button key={c} type="button" aria-pressed={cur === c} onClick={() => setCur(c)}>
              {c === 'USD' ? 'Dólares' : 'Pesos'}
            </button>
          ))}
        </div>
      </div>
      <PeriodPicker value={period} onChange={(p) => setPeriod(p.from ? p : PRESETS[3][2]())} />
      {loading && <p className="loading">Cargando…</p>}
      {error && <p className="alert">{error.message}</p>}
      {data && (
        <>
          {data.itemsWithoutCost > 0 && (
            <div className="notice notice--warn">
              <strong>
                {data.itemsWithoutCost} ítem{data.itemsWithoutCost === 1 ? '' : 's'} vendido{data.itemsWithoutCost === 1 ? '' : 's'} sin costo cargado.
              </strong>
              La ganancia de esas ventas figura más alta de lo real.
            </div>
          )}
          <div className="kpis">
            <Kpi
              label="Ganancia neta"
              text={fmt(v(data.totals, 'netProfit'))}
              sub={`promedio ${fmt(cur === 'USD' ? data.average.netProfitUsd : data.average.netProfitArs)} por mes`}
              hero
            />
            <Kpi label="Vendido" text={fmt(v(data.totals, 'sales'))} sub={`${data.totals.unitsSold} ${data.totals.unitsSold === 1 ? 'ítem' : 'ítems'} · margen ${data.average.marginPct} %`} />
            <Kpi label="Comprado" text={fmt(v(data.totals, 'purchases'))} sub="a proveedores, sin canjes" />
            <Kpi label="Gastos" text={fmt(v(data.totals, 'expenses'))} sub={data.expensesByCategory[0] ? `el mayor: ${data.expensesByCategory[0].category}` : 'ninguno'} />
          </div>

          <div className="kpis kpis--3">
            <Kpi label="Canjes que te quedaste" text={fmt(v(data.totals, 'tradeIns'))} sub="los que se quedó el proveedor no cuentan" />
            <Kpi
              label="Falta cobrar (hoy)"
              text={[data.pending.toCollect.USD && usd(data.pending.toCollect.USD), data.pending.toCollect.ARS && ars(data.pending.toCollect.ARS)].filter(Boolean).join(' + ') || 'Nada'}
              sub="ventas en cuotas o con saldo"
            />
            <Kpi
              label="Les debemos a proveedores (hoy)"
              text={[data.pending.toPay.USD && usd(data.pending.toPay.USD), data.pending.toPay.ARS && ars(data.pending.toPay.ARS)].filter(Boolean).join(' + ') || 'Nada'}
              sub="compras sin terminar de pagar"
            />
          </div>
          <p className="hint" style={{ marginTop: 'calc(var(--s-md) * -1)', marginBottom: 'var(--s-xl)' }}>
            En pesos, la ganancia es lo que realmente entró (equipo recibido + cobros) menos lo que salió (equipos entregados + pagos al proveedor). Lo que todavía falta cobrar o pagar se estima con el dólar del día de la venta o de la compra.
          </p>

          <div className="card" style={{ marginBottom: 'var(--s-xl)' }}>
            <h3 className="t-headline">Ganancia neta por mes</h3>
            <MonthBars currency={cur} label="Ganancia neta" data={data.months.map((m) => ({ month: m.month, value: v(m, 'netProfit') }))} />
          </div>

          <h3 className="section-title">Para cada uno</h3>
          <div className="kpis">
            {data.partners.map((p) => (
              <Kpi
                key={p.id}
                label={`${p.name} · ${p.sharePct} %`}
                text={fmt(cur === 'USD' ? p.shareUsd : p.shareArs)}
                sub={`Retiró ${usd(p.withdrawnUsd)} · le quedan ${usd(p.balanceUsd)}`}
              />
            ))}
            <Kpi label="Plata en stock" usdValue={data.stock.investedUsd} sub={`${data.stock.units} unidades · si vendés todo, ${usd(data.stock.expectedProfitUsd)} de ganancia`} />
          </div>

          <div className="form-grid" style={{ gap: 'var(--s-md)', alignItems: 'start' }}>
            <div className="card">
              <h3 className="t-headline" style={{ marginBottom: 'var(--s-md)' }}>
                En qué se fue la plata
              </h3>
              <ul className="breakdown">
                <li>
                  <span>Vendido</span>
                  <span>{fmt(v(data.totals, 'sales'))}</span>
                </li>
                <li>
                  <span>Costo de lo vendido</span>
                  <span>− {cur === 'USD' ? usd(Math.round(data.totals.costUsd)) : '—'}</span>
                </li>
                <li className="sum">
                  <span>Ganancia bruta</span>
                  <span>{fmt(v(data.totals, 'grossProfit'))}</span>
                </li>
                {data.expensesByCategory.map((c) => (
                  <li key={c.category}>
                    <span>{c.category}</span>
                    <span>− {fmt(cur === 'USD' ? c.amountUsd : c.amountArs)}</span>
                  </li>
                ))}
                <li className="sum">
                  <span>Ganancia neta</span>
                  <span className={data.totals.netProfitUsd < 0 ? 'neg' : 'accent'}>{fmt(v(data.totals, 'netProfit'))}</span>
                </li>
              </ul>
              {cur === 'ARS' && <p className="hint">El costo se carga en dólares: en pesos se muestra la ganancia ya calculada con la cotización de cada venta.</p>}
            </div>
            <div className="card">
              <h3 className="t-headline" style={{ marginBottom: 'var(--s-md)' }}>
                Gastos por categoría
              </h3>
              {data.expensesByCategory.length ? (
                <HBars rows={data.expensesByCategory.map((c) => ({ label: c.category, value: cur === 'USD' ? c.amountUsd : c.amountArs }))} format={fmt} />
              ) : (
                <p className="muted">Sin gastos en el período.</p>
              )}
            </div>
          </div>

          <h3 className="section-title">Mes a mes: qué compramos y qué vendimos</h3>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Mes</th>
                  <th>Comprado</th>
                  <th>Vendido</th>
                  <th>Ítems</th>
                  <th>Ganancia bruta</th>
                  <th>Gastos</th>
                  <th>Neta</th>
                </tr>
              </thead>
              <tbody>
                {data.months.map((m) => (
                  <tr key={m.month}>
                    <td>{monthLabel(m.month)}</td>
                    <td>{fmt(v(m, 'purchases'))}</td>
                    <td>{fmt(v(m, 'sales'))}</td>
                    <td>{m.unitsSold}</td>
                    <td>{fmt(v(m, 'grossProfit'))}</td>
                    <td>{fmt(v(m, 'expenses'))}</td>
                    <td className={m.netProfitUsd < 0 ? 'neg' : undefined}>{fmt(v(m, 'netProfit'))}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td>{fmt(v(data.totals, 'purchases'))}</td>
                  <td>{fmt(v(data.totals, 'sales'))}</td>
                  <td>{data.totals.unitsSold}</td>
                  <td>{fmt(v(data.totals, 'grossProfit'))}</td>
                  <td>{fmt(v(data.totals, 'expenses'))}</td>
                  <td>{fmt(v(data.totals, 'netProfit'))}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <h3 className="section-title">Por producto</h3>
          {!data.products.length ? (
            <p className="muted">Sin ventas en el período.</p>
          ) : (
            <div className="card">
              <div className="field">
                <label htmlFor="st-prod">Producto</label>
                <select id="st-prod" className="input" value={productKey} onChange={(e) => setProductKey(e.target.value)}>
                  {data.products.map((p) => (
                    <option key={p.productId ?? p.name} value={p.productId ?? p.name}>
                      {p.name} · {p.unitsSold} vendido{p.unitsSold === 1 ? '' : 's'}
                    </option>
                  ))}
                </select>
              </div>
              {product && (
                <>
                  <div className="kpis">
                    <Kpi label="Vendidos" text={product.unitsSold} />
                    <Kpi label="Facturado" usdValue={product.revenueUsd} />
                    <Kpi label="Ganancia" usdValue={product.profitUsd} signed hero />
                    <Kpi label="Ganancia por unidad" usdValue={product.avgProfitUsd} signed />
                  </div>
                  <MonthBars currency="USD" label={`Ganancia de ${product.name}`} data={product.byMonth.map((m) => ({ month: m.month, value: m.profitUsd }))} />
                </>
              )}
              <h4 className="t-callout" style={{ fontWeight: 600, margin: 'var(--s-lg) 0 var(--s-sm)' }}>
                Los que más dejaron
              </h4>
              <HBars rows={data.products.slice(0, 8).map((p) => ({ label: p.name, value: Math.max(0, p.profitUsd) }))} format={(n) => usd(Math.round(n))} />
            </div>
          )}
        </>
      )}
    </>
  );
}
