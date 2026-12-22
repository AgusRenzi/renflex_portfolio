import { useMemo, useState } from 'react';
import { ars, dateShort, today, usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { Sheet } from '../../components/ui.jsx';
import { errorList, HBars, Kpi, MoneyFields, PeriodPicker, PRESETS, periodQuery, useAdmin } from './kit.jsx';

function ExpenseForm({ expense, categories, onClose, onSaved }) {
  const { call, confirm, toast } = useAdmin();
  const isNew = !expense;
  const [m, setM] = useState({ currency: expense?.currency ?? 'ARS', rate: expense ? String(expense.rate) : '' });
  const [f, setF] = useState({
    date: expense?.date.slice(0, 10) ?? today(),
    category: expense?.category ?? '',
    description: expense?.description ?? '',
    amount: expense ? String(expense.currency === 'USD' ? expense.amountUsd : expense.amountArs) : '',
  });
  const [errors, setErrors] = useState([]);

  const submit = async (e) => {
    e.preventDefault();
    const body = { ...f, description: f.description || null, amount: Number(f.amount) || 0, currency: m.currency, rate: Number(m.rate) || 0 };
    try {
      await call(isNew ? '/admin/expenses' : `/admin/expenses/${expense.id}`, { method: isNew ? 'POST' : 'PATCH', body });
      onSaved(isNew ? 'Gasto cargado' : 'Gasto actualizado');
    } catch (err) {
      setErrors(errorList(err));
    }
  };
  const remove = async () => {
    if (!(await confirm({ title: '¿Borrar este gasto?', confirmLabel: 'Borrar', danger: true }))) return;
    try {
      await call(`/admin/expenses/${expense.id}`, { method: 'DELETE' });
      onSaved('Gasto borrado');
    } catch (err) {
      toast(err.message);
    }
  };

  return (
    <Sheet title={isNew ? 'Nuevo gasto' : 'Editar gasto'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="e-date">Fecha</label>
            <input id="e-date" className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="e-cat">En qué</label>
            <input id="e-cat" className="input" list="e-cats" placeholder="Nafta, publicidad…" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} />
            <datalist id="e-cats">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
        </div>
        <MoneyFields value={m} onChange={setM} idPrefix="e" />
        <div className="form-grid">
          <div className="field">
            <label htmlFor="e-amount">Monto ({m.currency})</label>
            <input id="e-amount" className="input" type="number" min="0" step="any" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="e-desc">Detalle (opcional)</label>
            <input id="e-desc" className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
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
          <button className="btn">{isNew ? 'Cargar gasto' : 'Guardar'}</button>
          {!isNew && (
            <button type="button" className="btn btn--danger-ghost" onClick={remove}>
              Borrar
            </button>
          )}
        </div>
      </form>
    </Sheet>
  );
}

export default function AdminExpenses() {
  const { call, toast } = useAdmin();
  const [period, setPeriod] = useState(PRESETS[0][2]());
  const { data, error, loading, reload } = useFetch(() => call(`/admin/expenses${periodQuery(period)}`), [call, period.from, period.to]);
  const cats = useFetch(() => call('/admin/expense-categories'), [call]);
  const [editing, setEditing] = useState(null); // null | 'new' | gasto

  const byCat = useMemo(() => {
    const g = {};
    for (const e of data ?? []) g[e.category] = (g[e.category] ?? 0) + e.amountUsd;
    return Object.entries(g)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
  }, [data]);
  const total = (data ?? []).reduce((s, e) => ({ usd: s.usd + e.amountUsd, ars: s.ars + e.amountArs }), { usd: 0, ars: 0 });

  return (
    <>
      <div className="admin-top">
        <h2 className="t-title3">Gastos</h2>
        <button type="button" className="btn" onClick={() => setEditing('new')}>
          Nuevo gasto
        </button>
      </div>
      <PeriodPicker value={period} onChange={setPeriod} allowAll />
      {data && (
        <div className="kpis">
          <Kpi label="Gastado" usdValue={total.usd} arsValue={total.ars} hero />
          <Kpi label="Gastos" text={data.length} sub={byCat[0] ? `el mayor: ${byCat[0].label}` : 'ninguno'} />
        </div>
      )}
      {byCat.length > 0 && (
        <div className="card" style={{ marginBottom: 'var(--s-xl)' }}>
          <h3 className="t-headline" style={{ marginBottom: 'var(--s-md)' }}>
            En qué se fue
          </h3>
          <HBars rows={byCat} format={(v) => usd(Math.round(v))} />
        </div>
      )}
      {loading && <p className="loading">Cargando…</p>}
      {error && <p className="alert">{error.message}</p>}
      {data && !data.length && (
        <div className="list empty">
          <strong>Sin gastos en este período.</strong>
          <p>Nafta, publicidad, envíos: todo lo que se resta de la ganancia.</p>
        </div>
      )}
      {data?.length > 0 && (
        <div className="list">
          {data.map((e) => (
            <button key={e.id} type="button" className="row" style={{ gridTemplateColumns: '64px minmax(0,1fr) auto' }} onClick={() => setEditing(e)}>
              <span className="muted t-caption">{dateShort(e.date)}</span>
              <span className="row-main">
                <strong>{e.category}</strong>
                <span>{e.description ?? ' '}</span>
              </span>
              <span className="row-side">
                <strong>{usd(e.amountUsd)}</strong>
                <span>{ars(e.amountArs)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {editing && (
        <ExpenseForm
          expense={editing === 'new' ? null : editing}
          categories={cats.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={(t) => {
            setEditing(null);
            reload();
            cats.reload();
            toast(t);
          }}
        />
      )}
    </>
  );
}
