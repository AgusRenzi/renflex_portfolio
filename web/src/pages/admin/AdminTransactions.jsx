import { useMemo, useState } from 'react';
import { ars, dateShort, money, usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { Kpi, PeriodPicker, PRESETS, periodQuery, useAdmin } from './kit.jsx';
import { SaleDetail } from './AdminSales.jsx';

const TYPES = ['Venta', 'Cobro', 'Canje recibido', 'Compra', 'Pago a proveedor', 'Pago con equipo', 'Gasto', 'Retiro'];
const FLOW = { in: 'Entra', out: 'Sale', none: 'Registro' };

// Planilla para Excel: separador ";" y coma decimal (Excel en español)
function toCsv(rows) {
  const num = (n) => (n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ','));
  // Un nombre que empieza con = + - @ lo correría Excel como fórmula: se le antepone un apóstrofo
  const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
  const head = ['Fecha', 'Tipo', 'Movimiento', 'Detalle', 'Quién', 'Moneda', 'Monto', 'USD', 'Pesos', 'Cotización', 'Nota'];
  const body = rows.map((r) =>
    [new Date(r.date).toLocaleDateString('es-AR'), r.type, FLOW[r.flow], r.detail, r.who, r.currency, num(r.amount), num(r.usd), num(r.ars), num(r.rate), r.method ?? ''].map(cell).join(';'),
  );
  return '﻿' + [head.map(cell).join(';'), ...body].join('\r\n');
}

export default function AdminTransactions() {
  const { call } = useAdmin();
  const [period, setPeriod] = useState(PRESETS[0][2]());
  const query = periodQuery(period);
  const { data, error, loading, reload } = useFetch(() => call(`/admin/transactions${query}`), [call, query]);
  const [types, setTypes] = useState([]);
  const [q, setQ] = useState('');
  const [sale, setSale] = useState(null);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data ?? []).filter((r) => (!types.length || types.includes(r.type)) && (!needle || `${r.detail} ${r.who} ${r.type} ${r.method ?? ''}`.toLowerCase().includes(needle)));
  }, [data, types, q]);
  const totals = useMemo(() => {
    const t = { in: { USD: 0, ARS: 0 }, out: { USD: 0, ARS: 0 } };
    for (const r of rows) if (r.flow !== 'none' && r.type !== 'Canje recibido' && r.type !== 'Pago con equipo') t[r.flow][r.currency] += r.amount;
    return t;
  }, [rows]);
  const both = (o) => [o.USD && usd(Math.round(o.USD * 100) / 100), o.ARS && ars(o.ARS)].filter(Boolean).join(' + ') || 'Nada';
  const toggle = (t) => setTypes((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]));
  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `renflex-transacciones${period.from ? `-${period.from}_${period.to}` : ''}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="admin-top">
        <h2 className="t-title3">Transacciones</h2>
        <button type="button" className="btn btn--plain" onClick={download} disabled={!rows.length}>
          Bajar para Excel
        </button>
      </div>
      <PeriodPicker value={period} onChange={setPeriod} allowAll />
      <div className="toolbar">
        <label htmlFor="t-q" className="sr-only">
          Buscar
        </label>
        <input id="t-q" className="input input--search" type="search" placeholder="Cliente, proveedor, equipo…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="chips tx-chips" role="group" aria-label="Tipo de movimiento" style={{ marginBottom: 'var(--s-base)' }}>
        {TYPES.map((t) => (
          <button key={t} type="button" className="chip" aria-pressed={types.includes(t)} onClick={() => toggle(t)}>
            {t}
          </button>
        ))}
      </div>
      {data && (
        <div className="kpis" style={{ gridTemplateColumns: 'repeat(2, minmax(0,1fr))' }}>
          <Kpi label="Entró (plata)" text={both(totals.in)} sub={`cobros · ${rows.length} movimiento${rows.length === 1 ? '' : 's'}${types.length || q ? ' con el filtro' : ''}`} />
          <Kpi label="Salió (plata)" text={both(totals.out)} sub="pagos a proveedores, gastos y retiros" />
        </div>
      )}
      {loading && !data && <p className="loading">Cargando…</p>}
      {error && <p className="alert">{error.message}</p>}
      {data && !rows.length && (
        <div className="list empty">
          <strong>Sin movimientos{types.length || q ? ' con ese filtro' : ' en este período'}.</strong>
        </div>
      )}
      {rows.length > 0 && (
        <ul className="tx-cards">
          {rows.map((r) => (
            <li key={r.key}>
              <button type="button" className="tx-card" disabled={!r.saleId} onClick={() => r.saleId && setSale(r.saleId)}>
                <span>
                  <span className={`tag tx-tag tx-tag--${r.flow}`}>{r.type}</span> <span className="muted t-caption">{dateShort(r.date)}</span>
                  <strong style={{ display: 'block' }}>{r.who || r.detail}</strong>
                  <span className="muted t-caption">{r.who ? r.detail : ''}</span>
                </span>
                <strong className={r.flow === 'out' ? 'neg' : r.flow === 'in' ? 'accent' : undefined}>
                  {r.flow === 'out' ? '− ' : r.flow === 'in' ? '+ ' : ''}
                  {money(r.amount, r.currency)}
                </strong>
              </button>
            </li>
          ))}
        </ul>
      )}
      {rows.length > 0 && (
        <div className="table-wrap card tx-table-wrap">
          <table className="table tx-table">
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Tipo</th>
                <th scope="col">Detalle</th>
                <th scope="col">Quién</th>
                <th scope="col" className="num">
                  Monto
                </th>
                <th scope="col" className="num">
                  USD
                </th>
                <th scope="col" className="num">
                  Pesos
                </th>
                <th scope="col" className="num">
                  Dólar
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className={`tx-${r.flow}`}>
                  <td>{dateShort(r.date)}</td>
                  <td>
                    <span className={`tag tx-tag tx-tag--${r.flow}`}>{r.type}</span>
                  </td>
                  <td>
                    {r.saleId ? (
                      <button type="button" className="link-btn" onClick={() => setSale(r.saleId)}>
                        {r.detail}
                      </button>
                    ) : (
                      r.detail
                    )}
                    {r.method && <span className="muted t-caption"> · {r.method}</span>}
                  </td>
                  <td>{r.who}</td>
                  <td className="num">
                    <strong className={r.flow === 'out' ? 'neg' : r.flow === 'in' ? 'accent' : undefined}>
                      {r.flow === 'out' ? '− ' : r.flow === 'in' ? '+ ' : ''}
                      {money(r.amount, r.currency)}
                    </strong>
                  </td>
                  <td className="num">{usd(r.usd)}</td>
                  <td className="num">{ars(r.ars)}</td>
                  <td className="num muted">{r.rate ? ars(r.rate) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="hint" style={{ marginTop: 'var(--s-md)' }}>
        "Registro" (ventas y compras) es lo que se acordó; la plata se mueve con los cobros y los pagos. Tocá el detalle de una venta para abrirla y corregirla.
      </p>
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
    </>
  );
}
