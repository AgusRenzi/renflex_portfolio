import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { calculateQuote } from '@quote';
import { usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { Sheet } from '../../components/ui.jsx';

const TYPES = [
  { value: 'IPHONE', label: 'iPhone' },
  { value: 'MACBOOK', label: 'MacBook' },
  { value: 'IPAD', label: 'iPad' },
  { value: 'PLAYSTATION', label: 'PlayStation' },
];
const typeLabel = (v) => TYPES.find((t) => t.value === v)?.label ?? v;

export default function AdminQuote() {
  const [tab, setTab] = useState('prices');
  return (
    <>
      <div className="admin-top">
        <h2 className="t-title3">Cotizador</h2>
      </div>
      <div className="segmented" role="group" aria-label="Qué querés editar" style={{ background: 'var(--divider-soft)' }}>
        <button type="button" aria-pressed={tab === 'prices'} onClick={() => setTab('prices')}>
          Precios base
        </button>
        <button type="button" aria-pressed={tab === 'rules'} onClick={() => setTab('rules')}>
          Reglas y descuentos
        </button>
      </div>
      {tab === 'prices' ? <BasePrices /> : <Rules />}
    </>
  );
}

/* ── Precios base por modelo y capacidad ──────────────────── */

function BasePrices() {
  const { call, confirm, toast } = useOutletContext();
  const { data, error, loading, reload } = useFetch(() => call('/admin/trade-models'), [call]);
  const [type, setType] = useState('IPHONE');
  const [adding, setAdding] = useState(false);
  const models = (data ?? []).filter((m) => m.deviceType === type);

  const act = async (fn, text) => {
    try {
      await fn();
      reload();
      toast(text);
      return true;
    } catch (e) {
      toast(e.fields ? Object.values(e.fields)[0] : e.message);
      return false;
    }
  };

  return (
    <>
      <p className="explain">
        Lo que pagamos por cada modelo y capacidad <strong>impecable</strong>. Los descuentos por batería, golpes, etc. se configuran en &quot;Reglas y descuentos&quot;.
      </p>
      <div className="toolbar">
        <div role="group" aria-label="Tipo de equipo" className="chips" style={{ padding: 0, flex: '1 1 auto' }}>
          {TYPES.map((t) => (
            <button key={t.value} type="button" className="chip" aria-pressed={type === t.value} onClick={() => setType(t.value)}>
              {t.label} <span className="muted">&nbsp;{(data ?? []).filter((m) => m.deviceType === t.value).length}</span>
            </button>
          ))}
        </div>
        <button type="button" className="btn" onClick={() => setAdding(true)}>
          Nuevo modelo
        </button>
      </div>

      {loading && <p className="loading">Cargando…</p>}
      {error && <p className="alert">{error.message}</p>}
      {data && !models.length && (
        <div className="list empty">
          <strong>Sin modelos de {typeLabel(type)}.</strong>
          <p>Agregá el primero con &quot;Nuevo modelo&quot;.</p>
        </div>
      )}
      <div style={{ display: 'grid', gap: 'var(--s-sm)' }}>
        {models.map((m) => (
          <ModelCard key={m.id} model={m} act={act} call={call} confirm={confirm} />
        ))}
      </div>

      {adding && (
        <NewModel
          type={type}
          onClose={() => setAdding(false)}
          onCreate={async (body, first) => {
            const ok = await act(async () => {
              const m = await call('/admin/trade-models', { method: 'POST', body });
              if (first) await call('/admin/trade-prices', { method: 'POST', body: { modelId: m.id, ...first } });
            }, 'Modelo creado');
            if (ok) {
              setType(body.deviceType);
              setAdding(false);
            }
          }}
        />
      )}
    </>
  );
}

function NewModel({ type, onClose, onCreate }) {
  const [f, setF] = useState({ deviceType: type, name: '', capacity: '', price: '' });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = (e) => {
    e.preventDefault();
    const first = f.capacity.trim() && f.price !== '' ? { capacity: f.capacity.trim(), basePriceUsd: Number(f.price) } : null;
    onCreate({ deviceType: f.deviceType, name: f.name.trim() }, first);
  };
  return (
    <Sheet title="Nuevo modelo" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="nm-type">Tipo</label>
            <select id="nm-type" className="input" value={f.deviceType} onChange={set('deviceType')}>
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="nm-name">Nombre del modelo</label>
            <input id="nm-name" className="input" required placeholder="iPhone 18 Pro" value={f.name} onChange={set('name')} />
          </div>
          <div className="field">
            <label htmlFor="nm-cap">Primera capacidad (opcional)</label>
            <input id="nm-cap" className="input" placeholder="256 GB" value={f.capacity} onChange={set('capacity')} />
          </div>
          <div className="field">
            <label htmlFor="nm-price">Precio base (USD)</label>
            <input id="nm-price" className="input" type="number" inputMode="numeric" min="0" value={f.price} onChange={set('price')} />
          </div>
        </div>
        <button className="btn" disabled={f.name.trim().length < 2}>
          Crear modelo
        </button>
      </form>
    </Sheet>
  );
}

function ModelCard({ model, act, call, confirm }) {
  const [name, setName] = useState(model.name);
  const [newCap, setNewCap] = useState({ capacity: '', price: '' });
  const min = model.prices.length ? Math.min(...model.prices.map((p) => p.basePriceUsd)) : null;

  const remove = async () => {
    const ok = await confirm({
      title: `¿Eliminar ${model.name}?`,
      message: 'Se borra con todas sus capacidades. Si solo querés que no aparezca, ocultalo.',
      confirmLabel: 'Eliminar',
      danger: true,
    });
    if (ok) act(() => call(`/admin/trade-models/${model.id}`, { method: 'DELETE' }), 'Modelo eliminado');
  };

  return (
    <details className="card model-card">
      <summary>
        <span>
          {model.name}{' '}
          {!model.active && (
            <span className="tag tag--off" style={{ marginLeft: 'var(--s-xs)' }}>
              Oculto
            </span>
          )}
          <span className="muted t-caption" style={{ display: 'block', fontWeight: 400 }}>
            {model.prices.length} {model.prices.length === 1 ? 'capacidad' : 'capacidades'}
            {min != null && ` · desde ${usd(min)}`}
          </span>
        </span>
      </summary>

      <div style={{ marginTop: 'var(--s-base)' }}>
        {model.prices.map((p) => (
          <PriceRow key={p.id} price={p} modelName={model.name} act={act} call={call} confirm={confirm} />
        ))}
        <form
          className="rule-row"
          onSubmit={(e) => {
            e.preventDefault();
            act(() => call('/admin/trade-prices', { method: 'POST', body: { modelId: model.id, capacity: newCap.capacity.trim(), basePriceUsd: Number(newCap.price) } }), 'Capacidad agregada').then(
              (ok) => ok && setNewCap({ capacity: '', price: '' }),
            );
          }}
        >
          <input className="input" aria-label="Nueva capacidad" placeholder="Nueva capacidad, ej. 1 TB" value={newCap.capacity} onChange={(e) => setNewCap((x) => ({ ...x, capacity: e.target.value }))} />
          <span className="prefix" data-prefix="USD">
            <input className="input" aria-label="Precio base de la nueva capacidad" type="number" inputMode="numeric" min="0" value={newCap.price} onChange={(e) => setNewCap((x) => ({ ...x, price: e.target.value }))} />
          </span>
          <button className="btn btn--sm btn--plain" disabled={!newCap.capacity.trim() || newCap.price === ''}>
            Agregar
          </button>
        </form>

        <div className="form-grid" style={{ marginTop: 'var(--s-lg)', alignItems: 'end' }}>
          <div className="field">
            <label htmlFor={`mn-${model.id}`}>Nombre</label>
            <input id={`mn-${model.id}`} className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="btn-row" style={{ marginBottom: 'var(--s-base)' }}>
            <button type="button" className="btn btn--sm" disabled={name.trim() === model.name || name.trim().length < 2} onClick={() => act(() => call(`/admin/trade-models/${model.id}`, { method: 'PATCH', body: { name: name.trim() } }), 'Nombre guardado')}>
              Guardar nombre
            </button>
            <button type="button" className="btn btn--sm btn--plain" onClick={() => act(() => call(`/admin/trade-models/${model.id}`, { method: 'PATCH', body: { active: !model.active } }), model.active ? 'Modelo oculto' : 'Modelo visible')}>
              {model.active ? 'Ocultar del cotizador' : 'Mostrar en el cotizador'}
            </button>
            <button type="button" className="btn btn--sm btn--danger-ghost" onClick={remove}>
              Eliminar modelo
            </button>
          </div>
        </div>
      </div>
    </details>
  );
}

function PriceRow({ price, modelName, act, call, confirm }) {
  const [value, setValue] = useState(String(price.basePriceUsd));
  useEffect(() => setValue(String(price.basePriceUsd)), [price.basePriceUsd]);
  const dirty = value !== '' && Number(value) !== price.basePriceUsd;

  const remove = async () => {
    const ok = await confirm({ title: `¿Eliminar ${price.capacity}?`, message: `Deja de aparecer en el cotizador de ${modelName}.`, confirmLabel: 'Eliminar', danger: true });
    if (ok) act(() => call(`/admin/trade-prices/${price.id}`, { method: 'DELETE' }), 'Capacidad eliminada');
  };

  return (
    <form
      className="rule-row"
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty) act(() => call(`/admin/trade-prices/${price.id}`, { method: 'PATCH', body: { basePriceUsd: Number(value) } }), `${modelName} ${price.capacity}: ${usd(Number(value))}`);
      }}
    >
      <label htmlFor={`pr-${price.id}`}>{price.capacity}</label>
      <span className="prefix" data-prefix="USD">
        <input id={`pr-${price.id}`} className="input" type="number" inputMode="numeric" min="0" value={value} onChange={(e) => setValue(e.target.value)} />
      </span>
      <span className="btn-row" style={{ gap: 'var(--s-xs)', flexWrap: 'nowrap' }}>
        <button className="btn btn--sm" disabled={!dirty}>
          Guardar
        </button>
        <button type="button" className="icon-btn" aria-label={`Eliminar ${price.capacity}`} onClick={remove} style={{ color: 'var(--danger)' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
          </svg>
        </button>
      </span>
    </form>
  );
}

/* ── Reglas y descuentos ──────────────────────────────────── */

const toPct = (v) => (v == null || v === '' ? '' : String(Math.round(v * 1000) / 10));
const fromPct = (s) => (s === '' ? 0 : Number(s) / 100);

function PctInput({ value, onChange, label, id }) {
  return (
    <span className="suffix" data-suffix="%">
      <input id={id} className="input" type="number" inputMode="decimal" min="0" max="100" step="0.5" aria-label={label} value={toPct(value)} onChange={(e) => onChange(fromPct(e.target.value))} />
    </span>
  );
}

function AppliesTo({ value, onChange, label }) {
  const toggle = (t) => onChange(value.includes(t) ? value.filter((x) => x !== t) : [...value, t]);
  return (
    <div role="group" aria-label={label} className="chips wrap" style={{ padding: 0, marginBottom: 'var(--s-md)' }}>
      {TYPES.map((t) => (
        <button key={t.value} type="button" className="chip" aria-pressed={value.includes(t.value)} onClick={() => toggle(t.value)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

function Rules() {
  const { call, confirm, toast } = useOutletContext();
  const saved = useFetch(() => call('/admin/quote-rules'), [call]);
  const models = useFetch(() => call('/admin/trade-models'), [call]);
  const [draft, setDraft] = useState(null);
  const [errors, setErrors] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (saved.data) setDraft(structuredClone(saved.data));
  }, [saved.data]);

  const dirty = useMemo(() => draft && saved.data && JSON.stringify(draft) !== JSON.stringify(saved.data), [draft, saved.data]);

  if (saved.error) return <p className="alert">{saved.error.message}</p>;
  if (saved.loading || !draft) return <p className="loading">Cargando…</p>;

  // Edita una ruta dentro del borrador: up('battery.tiers.0.discount', 0.05)
  const up = (path, value) =>
    setDraft((d) => {
      const next = structuredClone(d);
      const keys = path.split('.');
      let o = next;
      for (const k of keys.slice(0, -1)) o = o[k];
      o[keys.at(-1)] = value;
      return next;
    });

  const save = async () => {
    setSaving(true);
    setErrors(null);
    try {
      const res = await call('/admin/quote-rules', { method: 'PUT', body: draft });
      saved.setData(res);
      toast('Reglas guardadas: el cotizador ya las usa');
    } catch (e) {
      setErrors(e.fields ? Object.entries(e.fields) : [['', e.message]]);
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    const ok = await confirm({
      title: '¿Restaurar los valores de ejemplo?',
      message: 'Se pierden los porcentajes y montos que cargaste. Los precios base no cambian.',
      confirmLabel: 'Restaurar',
      danger: true,
    });
    if (!ok) return;
    try {
      saved.setData(await call('/admin/quote-rules', { method: 'DELETE' }));
      toast('Valores de ejemplo restaurados');
    } catch (e) {
      toast(e.message);
    }
  };

  const r = draft;

  return (
    <>
      <div className="notice">
        <strong>Cómo se calcula</strong>
        Precio base del modelo × (1 − suma de descuentos, con tope de {toPct(r.maxTotalDiscount)} %) + accesorios. Se redondea hacia abajo a múltiplos de USD {r.roundTo} y nunca baja de {usd(r.minimumUsd)}. Los valores que vienen cargados son de ejemplo: ajustalos a lo que ustedes pagan.
      </div>

      <Simulator rules={r} models={models.data ?? []} />

      <h2 className="section-title">General</h2>
      <div className="card">
        <div className="rule-row">
          <label htmlFor="r-round">Redondear hacia abajo a múltiplos de</label>
          <span className="prefix" data-prefix="USD">
            <input id="r-round" className="input" type="number" min="1" value={r.roundTo} onChange={(e) => up('roundTo', Number(e.target.value))} />
          </span>
          <span />
        </div>
        <div className="rule-row">
          <label htmlFor="r-min">Nunca ofrecer menos de</label>
          <span className="prefix" data-prefix="USD">
            <input id="r-min" className="input" type="number" min="0" value={r.minimumUsd} onChange={(e) => up('minimumUsd', Number(e.target.value))} />
          </span>
          <span />
        </div>
        <div className="rule-row">
          <label htmlFor="r-max">Descuento total máximo</label>
          <PctInput id="r-max" value={r.maxTotalDiscount} onChange={(v) => up('maxTotalDiscount', v)} />
          <span />
        </div>
      </div>

      <h2 className="section-title">Salud de batería</h2>
      <div className="card">
        <p className="hint" style={{ marginTop: 0 }}>
          Se aplica el primer tramo que se cumpla, de mayor a menor. El último tiene que arrancar en 0 %.
        </p>
        <AppliesTo label="Aplica a" value={r.battery.appliesTo} onChange={(v) => up('battery.appliesTo', v)} />
        {r.battery.tiers.map((t, i) => (
          <div className="rule-row" key={i}>
            <span className="suffix" data-suffix="%" style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-sm)' }}>
              <span className="muted t-callout" style={{ whiteSpace: 'nowrap' }}>
                Desde
              </span>
              <input className="input" type="number" min="0" max="100" aria-label={`Tramo ${i + 1}: batería desde`} value={t.min} onChange={(e) => up(`battery.tiers.${i}.min`, Number(e.target.value))} />
            </span>
            <PctInput label={`Tramo ${i + 1}: descuento`} value={t.discount} onChange={(v) => up(`battery.tiers.${i}.discount`, v)} />
            <RemoveBtn label={`Quitar tramo ${i + 1}`} disabled={r.battery.tiers.length <= 1} onClick={() => up('battery.tiers', r.battery.tiers.filter((_, j) => j !== i))} />
          </div>
        ))}
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => up('battery.tiers', [...r.battery.tiers, { min: 0, discount: 0 }])}>
          Agregar tramo
        </button>
      </div>

      <h2 className="section-title">Ciclos de batería</h2>
      <div className="card">
        <p className="hint" style={{ marginTop: 0 }}>
          Se aplica el primer tramo cuyo tope no se supere. Dejá el tope vacío para &quot;sin tope&quot; (tiene que haber uno, al final).
        </p>
        <AppliesTo label="Aplica a" value={r.cycles.appliesTo} onChange={(v) => up('cycles.appliesTo', v)} />
        {r.cycles.tiers.map((t, i) => (
          <div className="rule-row" key={i}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-sm)' }}>
              <span className="muted t-callout" style={{ whiteSpace: 'nowrap' }}>
                Hasta
              </span>
              <input
                className="input"
                type="number"
                min="0"
                placeholder="sin tope"
                aria-label={`Tramo ${i + 1}: hasta cuántos ciclos`}
                value={t.max ?? ''}
                onChange={(e) => up(`cycles.tiers.${i}.max`, e.target.value === '' ? null : Number(e.target.value))}
              />
            </span>
            <PctInput label={`Tramo ${i + 1}: descuento`} value={t.discount} onChange={(v) => up(`cycles.tiers.${i}.discount`, v)} />
            <RemoveBtn label={`Quitar tramo ${i + 1}`} disabled={r.cycles.tiers.length <= 1} onClick={() => up('cycles.tiers', r.cycles.tiers.filter((_, j) => j !== i))} />
          </div>
        ))}
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => up('cycles.tiers', [...r.cycles.tiers, { max: 0, discount: 0 }])}>
          Agregar tramo
        </button>
      </div>

      {[
        ['repairs', 'Piezas cambiadas o reparaciones'],
        ['cosmetic', 'Estado estético'],
      ].map(([key, title]) => (
        <div key={key}>
          <h2 className="section-title">{title}</h2>
          <div className="card">
            <p className="hint" style={{ marginTop: 0 }}>
              Texto que ve el cliente y cuánto descuenta cada opción.
            </p>
            {r[key].options.map((o, i) => (
              <div className="rule-row" key={o.value}>
                <input className="input" aria-label={`Texto de la opción ${i + 1}`} value={o.label} onChange={(e) => up(`${key}.options.${i}.label`, e.target.value)} />
                <PctInput label={`Descuento de "${o.label}"`} value={o.discount} onChange={(v) => up(`${key}.options.${i}.discount`, v)} />
                <span />
              </div>
            ))}
          </div>
        </div>
      ))}

      <h2 className="section-title">Caja y cargador</h2>
      <div className="card">
        <div className="rule-row">
          <label htmlFor="r-box">Sin caja descuenta</label>
          <PctInput id="r-box" value={r.box.discountIfMissing} onChange={(v) => up('box.discountIfMissing', v)} />
          <span />
        </div>
        <div className="rule-row">
          <label htmlFor="r-charger">Sin cargador descuenta</label>
          <PctInput id="r-charger" value={r.charger.discountIfMissing} onChange={(v) => up('charger.discountIfMissing', v)} />
          <span />
        </div>
        <p className="t-callout" style={{ margin: 'var(--s-md) 0 var(--s-sm)' }}>
          Se pregunta por el cargador en:
        </p>
        <AppliesTo label="Se pregunta por el cargador en" value={r.charger.appliesTo} onChange={(v) => up('charger.appliesTo', v)} />
      </div>

      <h2 className="section-title">Accesorios que suman</h2>
      <div className="card">
        {r.accessories.map((a, i) => (
          <div className="rule-row" key={a.value}>
            <span>
              <input className="input" aria-label={`Nombre del accesorio ${i + 1}`} value={a.label} onChange={(e) => up(`accessories.${i}.label`, e.target.value)} />
              <span className="hint" style={{ display: 'block', marginTop: 'var(--s-xxs)' }}>
                En {a.appliesTo.map(typeLabel).join(', ')}
              </span>
            </span>
            <span className="prefix" data-prefix="+USD">
              <input className="input" type="number" min="0" aria-label={`Cuánto suma ${a.label}`} value={a.addUsd} onChange={(e) => up(`accessories.${i}.addUsd`, Number(e.target.value))} />
            </span>
            <span />
          </div>
        ))}
      </div>

      <div className="sticky-save">
        {errors && (
          <div className="alert" role="alert">
            No se guardó. Revisá:
            <ul style={{ margin: 'var(--s-xs) 0 0', paddingLeft: 'var(--s-lg)' }}>
              {errors.map(([k, v]) => (
                <li key={k}>{v}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="btn-row">
          <button type="button" className="btn" disabled={!dirty || saving} onClick={save}>
            {saving ? 'Guardando…' : dirty ? 'Guardar reglas' : 'Sin cambios'}
          </button>
          {dirty && (
            <button type="button" className="btn btn--plain" onClick={() => setDraft(structuredClone(saved.data))}>
              Descartar cambios
            </button>
          )}
          <button type="button" className="btn btn--ghost" onClick={reset}>
            Restaurar valores de ejemplo
          </button>
        </div>
      </div>
    </>
  );
}

function RemoveBtn({ label, onClick, disabled }) {
  return (
    <button type="button" className="icon-btn" aria-label={label} onClick={onClick} disabled={disabled} style={{ color: disabled ? 'var(--ink-48)' : 'var(--danger)' }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <path d="M6 12h12" />
      </svg>
    </button>
  );
}

// Prueba las reglas sin guardar: mejor caso y un caso típico
function Simulator({ rules, models }) {
  const [modelId, setModelId] = useState('');
  const [priceId, setPriceId] = useState('');
  useEffect(() => {
    if (modelId || !models.length) return;
    const m = models.find((x) => x.name === 'iPhone 13') ?? models[0];
    setModelId(String(m.id));
    setPriceId(String(m.prices[0]?.id ?? ''));
  }, [models, modelId]);

  const model = models.find((m) => m.id === Number(modelId));
  const price = model?.prices.find((p) => p.id === Number(priceId));
  let best = null;
  let typical = null;
  try {
    if (price) {
      const base = { basePriceUsd: price.basePriceUsd, deviceType: model.deviceType };
      best = calculateQuote({ ...base, answers: { batteryHealth: 100, cycles: 0, repairs: 'none', cosmetic: 'perfect', hasBox: true, hasCharger: true } }, rules).estimateUsd;
      typical = calculateQuote({ ...base, answers: { batteryHealth: 84, cycles: 450, repairs: 'none', cosmetic: 'minor', hasBox: false, hasCharger: true } }, rules).estimateUsd;
    }
  } catch {
    /* reglas a medio escribir */
  }

  return (
    <div className="card" style={{ marginTop: 'var(--s-base)' }}>
      <h2 className="t-headline" style={{ marginBottom: 'var(--s-md)' }}>
        Probalo antes de guardar
      </h2>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="sim-model">Modelo</label>
          <select
            id="sim-model"
            className="input"
            value={modelId}
            onChange={(e) => {
              setModelId(e.target.value);
              setPriceId(String(models.find((m) => m.id === Number(e.target.value))?.prices[0]?.id ?? ''));
            }}
          >
            {TYPES.map((t) => (
              <optgroup key={t.value} label={t.label}>
                {models
                  .filter((m) => m.deviceType === t.value)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="sim-cap">Capacidad</label>
          <select id="sim-cap" className="input" value={priceId} onChange={(e) => setPriceId(e.target.value)}>
            {model?.prices.map((p) => (
              <option key={p.id} value={p.id}>
                {p.capacity} · base {usd(p.basePriceUsd)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {price && (
        <ul className="breakdown">
          <li>
            <span>Impecable, batería 100 %, con caja</span>
            <strong>{best != null ? usd(best) : '—'}</strong>
          </li>
          <li>
            <span>Batería 84 %, rayas leves, sin caja{model.deviceType === 'MACBOOK' ? ', 450 ciclos' : ''}</span>
            <strong>{typical != null ? usd(typical) : '—'}</strong>
          </li>
        </ul>
      )}
    </div>
  );
}
