// Corregir deudas a mano: lo que se le debe a un proveedor (por compra) y lo
// que debe un cliente (por venta). Muestra los pagos, deja borrarlos, poner
// "lo que se debe hoy" y registrar un pago nuevo.
import { useState } from 'react';
import { money } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { errorList, Kpi, PaymentForm, PaymentList, useAdmin, useFx } from './kit.jsx';

/** "Hoy debe: [moneda] [monto] [Guardar]" */
export function OwedNowForm({ label, currency, balance, rate, onSave }) {
  const { fx } = useFx();
  const [f, setF] = useState({ currency, amount: String(balance) });
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  const r = fx?.sell || rate;
  const other = f.amount !== '' && r ? (f.currency === 'USD' ? `≈ $ ${Math.round(Number(f.amount) * r).toLocaleString('es-AR')}` : `≈ USD ${(Number(f.amount) / r).toLocaleString('es-AR', { maximumFractionDigits: 2 })}`) : '';
  const save = async () => {
    setErrors([]);
    setBusy(true);
    try {
      await onSave({ currency: f.currency, amount: Number(f.amount) || 0 });
    } catch (err) {
      setErrors(errorList(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="line-item">
      <span className="t-callout" style={{ fontWeight: 600 }}>
        {label}
      </span>
      <div className="owed-row">
        <div className="seg-mini" role="group" aria-label="Moneda">
          {['USD', 'ARS'].map((c) => (
            <button key={c} type="button" aria-pressed={f.currency === c} onClick={() => setF({ ...f, currency: c })}>
              {c === 'USD' ? 'Dólares' : 'Pesos'}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="owed-amount">
          Monto
        </label>
        <input id="owed-amount" className="input" type="number" min="0" step="any" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
        <button type="button" className="btn btn--sm" onClick={save} disabled={busy || f.amount === ''}>
          {busy ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
      <span className="hint">
        {other && `${other} · `}Los pagos ya cargados se conservan: esto es lo que falta hoy.
      </span>
      {errors.length > 0 && <p className="alert">{errors.join(' · ')}</p>}
    </div>
  );
}

/** Deuda con el proveedor por una compra (o venta por proveedor). */
export function PurchaseDebtEditor({ purchaseId, onChanged }) {
  const { call, confirm, toast } = useAdmin();
  const { data: p, setData, reload } = useFetch(() => call(`/admin/purchases/${purchaseId}`), [call, purchaseId]);
  if (!p) return <p className="loading">Cargando…</p>;
  const changed = (next, msg) => {
    setData(next);
    onChanged?.();
    if (msg) toast(msg);
  };
  const unpay = async (pay) => {
    if (!(await confirm({ title: '¿Borrar este pago?', message: pay.kind === 'DEVICE' ? 'El equipo vuelve a tu stock.' : 'Vuelve a figurar como deuda.', confirmLabel: 'Borrar', danger: true }))) return;
    try {
      changed(await call(`/admin/purchases/${p.id}/payments/${pay.id}`, { method: 'DELETE' }), 'Pago borrado');
    } catch (e) {
      toast(e.message);
      reload();
    }
  };
  return (
    <div className="debt-editor">
      <div className="kpis" style={{ gridTemplateColumns: 'repeat(2, minmax(0,1fr))', marginBottom: 'var(--s-md)' }}>
        <Kpi label="Le debés hoy" text={money(p.balance, p.balanceCurrency)} hero={p.balance > 0} />
        <Kpi label="Pagado" text={money(p.paidAmount, p.balanceCurrency)} sub={`${p.payments.length} pago${p.payments.length === 1 ? '' : 's'}`} />
      </div>
      <h4 className="t-callout" style={{ fontWeight: 600, margin: '0 0 var(--s-xs)' }}>
        Pagos
      </h4>
      <PaymentList payments={p.payments} debtCurrency={p.balanceCurrency} onDelete={unpay} />
      <OwedNowForm
        key={`${p.balance}-${p.balanceCurrency}`}
        label="Corregir: hoy le debo"
        currency={p.balanceCurrency}
        balance={p.balance}
        rate={p.rate}
        onSave={async (body) => changed(await call(`/admin/purchases/${p.id}/owed`, { method: 'PUT', body }), 'Deuda corregida')}
      />
      {p.balance > 0 ? (
        <>
          <h4 className="t-callout" style={{ fontWeight: 600, margin: 'var(--s-md) 0 var(--s-xs)' }}>
            Registrar un pago
          </h4>
          <PaymentForm
            key={p.payments.length}
            debtCurrency={p.balanceCurrency}
            balance={p.balance}
            defaultRate={p.rate}
            submitLabel="Registrar pago"
            onSubmit={async (body) => changed(await call(`/admin/purchases/${p.id}/payments`, { method: 'POST', body }), 'Pago registrado')}
          />
        </>
      ) : (
        <p className="hint">No le debés nada. Si no es así, corregí arriba cuánto le debés hoy (o borrá el pago que está de más) y después registrá lo que le pagaste.</p>
      )}
    </div>
  );
}
