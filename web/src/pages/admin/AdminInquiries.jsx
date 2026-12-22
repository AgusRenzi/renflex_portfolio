import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { phoneToWhatsapp, usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';

const TYPE = { SELL: 'Venta de equipo', TRADE: 'Canje', BUY: 'Compra' };

export default function AdminInquiries() {
  const { call, confirm, toast } = useOutletContext();
  const [attended, setAttended] = useState('false');
  const { data, error, loading, reload } = useFetch(() => call(`/admin/inquiries?attended=${attended}`), [attended, call]);
  const [busy, setBusy] = useState(null);

  const run = async (id, fn, text) => {
    setBusy(id);
    try {
      await fn();
      reload();
      toast(text);
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(null);
    }
  };

  const toggle = (inq) =>
    run(inq.id, () => call(`/admin/inquiries/${inq.id}`, { method: 'PATCH', body: { attended: !inq.attended } }), inq.attended ? 'Volvió a pendientes' : 'Marcada como atendida');

  const remove = async (inq) => {
    const ok = await confirm({ title: `¿Eliminar la consulta #${inq.id}?`, message: `De ${inq.name}. No se puede deshacer.`, confirmLabel: 'Eliminar', danger: true });
    if (ok) run(inq.id, () => call(`/admin/inquiries/${inq.id}`, { method: 'DELETE' }), 'Consulta eliminada');
  };

  return (
    <>
      <div className="admin-top">
        <h2 className="t-title3">Consultas</h2>
      </div>
      <div role="group" aria-label="Filtrar consultas" className="chips">
        <button type="button" className="chip" aria-pressed={attended === 'false'} onClick={() => setAttended('false')}>
          Pendientes
        </button>
        <button type="button" className="chip" aria-pressed={attended === 'true'} onClick={() => setAttended('true')}>
          Atendidas
        </button>
      </div>
      {loading && <p className="loading">Cargando…</p>}
      {error && <p className="alert">{error.message}</p>}
      {data && !data.length && (
        <div className="list empty">
          <strong>{attended === 'false' ? 'Todo al día.' : 'Sin consultas atendidas.'}</strong>
          <p>Las consultas que confirmen desde la web aparecen acá.</p>
        </div>
      )}
      <div style={{ display: 'grid', gap: 'var(--s-md)' }}>
        {data?.map((inq) => (
          <article key={inq.id} className="card">
            <div className="admin-top" style={{ marginBottom: 'var(--s-xs)', alignItems: 'flex-start' }}>
              <div>
                <strong>
                  #{inq.id} · {TYPE[inq.type]}
                </strong>
                <div className="muted t-caption">
                  {inq.name} · {inq.town} · {new Date(inq.createdAt).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })}
                </div>
              </div>
              <div className="tags" style={{ margin: 0 }}>
                {inq.estimateUsd != null && <span className="tag">Su equipo {usd(inq.estimateUsd)}</span>}
                {inq.wanted && <span className="tag tag--warn">Por encargo</span>}
              </div>
            </div>
            {inq.wanted && (
              <p className="t-callout" style={{ margin: 'var(--s-sm) 0 0' }}>
                <strong>Busca:</strong> {inq.wanted}
              </p>
            )}
            <pre className="muted t-callout" style={{ whiteSpace: 'pre-wrap', font: 'inherit', margin: 'var(--s-sm) 0 var(--s-base)' }}>
              {inq.summary}
            </pre>
            <div className="btn-row">
              <a className="btn btn--sm" href={`https://wa.me/${phoneToWhatsapp(inq.phone)}`} target="_blank" rel="noreferrer">
                WhatsApp {inq.phone}
              </a>
              <button type="button" className="btn btn--plain btn--sm" disabled={busy === inq.id} onClick={() => toggle(inq)}>
                {inq.attended ? 'Volver a pendiente' : 'Marcar atendida'}
              </button>
              <button type="button" className="btn btn--danger-ghost btn--sm" disabled={busy === inq.id} onClick={() => remove(inq)}>
                Eliminar
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
