import { useState } from 'react';
import { ars, dateShort, today, usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { Sheet } from '../../components/ui.jsx';
import { errorList, Kpi, MoneyFields, PeriodPicker, PRESETS, periodQuery, useAdmin } from './kit.jsx';

function WithdrawalForm({ withdrawal, partners, onClose, onSaved }) {
  const { call, confirm, toast, user } = useAdmin();
  const isNew = !withdrawal;
  const [m, setM] = useState({ currency: withdrawal?.currency ?? 'USD', rate: withdrawal ? String(withdrawal.rate) : '' });
  const [f, setF] = useState({
    date: withdrawal?.date.slice(0, 10) ?? today(),
    partnerId: String(withdrawal?.partnerId ?? user.id),
    amount: withdrawal ? String(withdrawal.currency === 'USD' ? withdrawal.amountUsd : withdrawal.amountArs) : '',
    note: withdrawal?.note ?? '',
  });
  const [errors, setErrors] = useState([]);

  const submit = async (e) => {
    e.preventDefault();
    const body = { date: f.date, partnerId: Number(f.partnerId), amount: Number(f.amount) || 0, note: f.note || null, currency: m.currency, rate: Number(m.rate) || 0 };
    try {
      await call(isNew ? '/admin/withdrawals' : `/admin/withdrawals/${withdrawal.id}`, { method: isNew ? 'POST' : 'PATCH', body });
      onSaved(isNew ? 'Retiro cargado' : 'Retiro actualizado');
    } catch (err) {
      setErrors(errorList(err));
    }
  };
  const remove = async () => {
    if (!(await confirm({ title: '¿Borrar este retiro?', confirmLabel: 'Borrar', danger: true }))) return;
    try {
      await call(`/admin/withdrawals/${withdrawal.id}`, { method: 'DELETE' });
      onSaved('Retiro borrado');
    } catch (err) {
      toast(err.message);
    }
  };

  return (
    <Sheet title={isNew ? 'Nuevo retiro' : 'Editar retiro'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="w-who">Quién retira</label>
            <select id="w-who" className="input" value={f.partnerId} onChange={(e) => setF({ ...f, partnerId: e.target.value })}>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="w-date">Fecha</label>
            <input id="w-date" className="input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </div>
        </div>
        <MoneyFields value={m} onChange={setM} idPrefix="w" />
        <div className="form-grid">
          <div className="field">
            <label htmlFor="w-amount">Monto ({m.currency})</label>
            <input id="w-amount" className="input" type="number" min="0" step="any" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="w-note">Nota (opcional)</label>
            <input id="w-note" className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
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
          <button className="btn">{isNew ? 'Cargar retiro' : 'Guardar'}</button>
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

export default function AdminPartners() {
  const { call, toast } = useAdmin();
  const [period, setPeriod] = useState(PRESETS[4][2]()); // este año
  const q = periodQuery(period);
  const stats = useFetch(() => call(`/admin/stats${q}`), [call, q]);
  const list = useFetch(() => call(`/admin/withdrawals${q}`), [call, q]);
  const partners = useFetch(() => call('/admin/partners'), [call]);
  const [editing, setEditing] = useState(null);

  const reload = () => {
    stats.reload();
    list.reload();
  };

  return (
    <>
      <div className="admin-top">
        <h2 className="t-title3">Socios y retiros</h2>
        <button type="button" className="btn" onClick={() => setEditing('new')} disabled={!partners.data?.length}>
          Nuevo retiro
        </button>
      </div>
      <PeriodPicker value={period} onChange={(p) => setPeriod(p.from ? p : PRESETS[4][2]())} />
      <p className="explain">
        La ganancia neta del período (ventas − costo − gastos) se reparte según el % de cada socio. El saldo es lo que le corresponde menos lo que ya retiró.
      </p>
      {stats.data && (
        <>
          <div className="kpis">
            <Kpi label="Ganancia neta del período" usdValue={stats.data.totals.netProfitUsd} arsValue={stats.data.totals.netProfitArs} signed hero />
            {stats.data.partners.map((p) => (
              <Kpi
                key={p.id}
                label={`${p.name} · ${p.sharePct} %`}
                usdValue={p.shareUsd}
                arsValue={p.shareArs}
                signed
                sub={`Retiró ${usd(p.withdrawnUsd)} · saldo ${usd(p.balanceUsd)}`}
              />
            ))}
          </div>
          {stats.data.partners.reduce((s, p) => s + p.sharePct, 0) !== 100 && (
            <div className="notice notice--warn">Los porcentajes de los socios no suman 100 %. Cambialos en Usuarios.</div>
          )}
        </>
      )}
      <h3 className="section-title">Retiros</h3>
      {list.data && !list.data.length && (
        <div className="list empty">
          <strong>Sin retiros en este período.</strong>
          <p>Cargá lo que saca cada uno para llevar la cuenta de su parte.</p>
        </div>
      )}
      {list.data?.length > 0 && (
        <div className="list">
          {list.data.map((w) => (
            <button key={w.id} type="button" className="row" style={{ gridTemplateColumns: '64px minmax(0,1fr) auto' }} onClick={() => setEditing(w)}>
              <span className="muted t-caption">{dateShort(w.date)}</span>
              <span className="row-main">
                <strong>{w.partner.name}</strong>
                <span>{w.note ?? ' '}</span>
              </span>
              <span className="row-side">
                <strong>{usd(w.amountUsd)}</strong>
                <span>{ars(w.amountArs)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {editing && (
        <WithdrawalForm
          withdrawal={editing === 'new' ? null : editing}
          partners={partners.data ?? []}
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
