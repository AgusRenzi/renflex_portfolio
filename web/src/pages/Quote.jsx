import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { calculateQuote, calculateTrade } from '@quote';
import { api } from '../lib/api.js';
import { usd, whatsappUrl } from '../lib/format.js';
import { useFetch } from '../lib/useFetch.js';
import { ContactForm } from '../components/ContactForm.jsx';
import { resolveWanted, wantedPayload, WantedPicker } from '../components/WantedPicker.jsx';
import { UpgradePicker } from '../components/UpgradePicker.jsx';

const DEVICE_TYPES = [
  { value: 'IPHONE', label: 'iPhone' },
  { value: 'MACBOOK', label: 'MacBook' },
  { value: 'IPAD', label: 'iPad' },
  { value: 'PLAYSTATION', label: 'PlayStation' },
];

const BATTERY_HELP = {
  IPHONE: 'Andá a Ajustes › Batería › Estado de la batería y carga. Es el número de "Capacidad máxima".',
  IPAD: 'En iPad con chip M2 o posterior: Ajustes › Batería › Estado de la batería. Si no te aparece, dejalo en 100 % y lo medimos al revisarlo.',
  MACBOOK:
    'Menú Apple › Configuración del Sistema › Batería › ⓘ al lado de "Estado". Los ciclos están en menú Apple › Acerca de esta Mac › Más información › Informe del sistema › Energía › "Recuento de ciclos".',
};

const emptyAnswers = { batteryHealth: null, cycles: '', repairs: '', cosmetic: '', hasBox: null, hasCharger: null, accessories: [] };

function YesNo({ name, legend, value, onChange }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="chips wrap">
        {[
          [true, 'Sí'],
          [false, 'No'],
        ].map(([v, label]) => (
          <label key={label} className="chip">
            <input type="radio" name={name} checked={value === v} onChange={() => onChange(v)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Options({ name, legend, options, value, onChange }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="chips wrap">
        {options.map((o) => (
          <label key={o.value} className="chip">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function Quote() {
  const [params] = useSearchParams();
  const preselected = Number(params.get('producto')) || null;
  const fromType = params.get('tipo') ?? '';
  const fromModel = params.get('modelo') ?? '';
  const fromPrice = Number(params.get('precio')) || null;

  const rules = useFetch(api.quoteRules);
  const products = useFetch(() => api.products());

  const [deviceType, setDeviceType] = useState(DEVICE_TYPES.some((t) => t.value === fromType) ? fromType : '');
  const [modelId, setModelId] = useState(fromType ? fromModel : '');
  const [priceId, setPriceId] = useState(fromType ? fromPrice : null);
  const [answers, setAnswers] = useState(emptyAnswers);
  const fromWanted = params.get('quiero') ?? (preselected ? `p:${preselected}` : '');
  const [wantsTrade, setWantsTrade] = useState(Boolean(fromWanted));
  const [wantedKey, setWantedKey] = useState(fromWanted);
  const [details, setDetails] = useState(params.get('detalle') ?? '');
  const [fullList, setFullList] = useState(false);
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const models = useFetch(() => (deviceType ? api.tradeModels(deviceType) : Promise.resolve([])), [deviceType]);
  const allModels = useFetch(() => api.tradeModels(''));

  const model = models.data?.find((m) => m.id === Number(modelId));
  const price = model?.prices.find((p) => p.id === priceId);
  const wanted = wantsTrade ? resolveWanted(wantedKey, details, products.data ?? [], allModels.data ?? []) : null;
  const encargo = wanted && !wanted.inStock;
  const r = rules.data;
  const appliesTo = (rule) => r && deviceType && (!rule.appliesTo || rule.appliesTo.includes(deviceType));

  const setAnswer = (k) => (v) => setAnswers((a) => ({ ...a, [k]: v }));

  const chooseType = (t) => {
    setDeviceType(t);
    setModelId('');
    setPriceId(null);
    setAnswers(emptyAnswers);
  };

  // Desde /equipos llega "n:<nombre del modelo>": se busca entre los modelos del cotizador
  useEffect(() => {
    if (!wantedKey.startsWith('n:') || !allModels.data) return;
    const name = wantedKey.slice(2);
    const m = allModels.data.find((x) => x.name.toLowerCase() === name.toLowerCase());
    setWantedKey(m ? `m:${m.id}` : 'other');
    if (!m) setDetails(name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allModels.data]);

  // Si el modelo tiene una sola capacidad (ej. PS5), la elegimos sola
  useEffect(() => {
    if (model?.prices.length === 1) setPriceId(model.prices[0].id);
  }, [model]);

  // Qué falta responder (según el tipo de equipo)
  const missing = useMemo(() => {
    if (!r) return [];
    const m = [];
    if (!price) m.push(['modelo y capacidad', model ? '[name=capacity]' : '#model']);
    if (appliesTo(r.battery) && answers.batteryHealth == null) m.push(['salud de batería', '#battery']);
    if (appliesTo(r.cycles) && answers.cycles === '') m.push(['ciclos de batería', '#cycles']);
    if (!answers.repairs) m.push(['reparaciones', '[name=repairs]']);
    if (!answers.cosmetic) m.push(['estado estético', '[name=cosmetic]']);
    if (answers.hasBox == null) m.push(['caja', '[name=box]']);
    if (appliesTo(r.charger) && answers.hasCharger == null) m.push(['cargador', '[name=charger]']);
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r, price, answers, deviceType, model]);
  const complete = price && missing.length === 0;
  const pendingTrade = wantsTrade && (!wanted || wanted.needsDetails);

  // Con el formulario a la vista, el botón de abajo sobra (estaría "Confirmar" dos veces)
  const [atForm, setAtForm] = useState(false);
  useEffect(() => {
    const el = document.getElementById('confirmar');
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => setAtForm(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [Boolean(price)]);

  // "Siguiente pregunta": lleva a lo próximo sin contestar
  const goNext = () => {
    const target = missing[0]?.[1] ?? (pendingTrade ? '#trade' : '#confirmar');
    const el = document.querySelector(target);
    const box = el?.closest('fieldset, .field') ?? el;
    box?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.focus({ preventScroll: true });
  };

  // Respuestas que van a la API (solo las que aplican a este equipo)
  const apiAnswers = useMemo(() => {
    if (!r || !deviceType) return null;
    const a = { repairs: answers.repairs, cosmetic: answers.cosmetic, hasBox: answers.hasBox, accessories: answers.accessories };
    if (appliesTo(r.battery)) a.batteryHealth = answers.batteryHealth;
    if (appliesTo(r.cycles)) a.cycles = answers.cycles === '' ? undefined : Number(answers.cycles);
    if (appliesTo(r.charger)) a.hasCharger = answers.hasCharger;
    a.accessories = answers.accessories.filter((v) => r.accessories.some((x) => x.value === v && appliesTo(x)));
    return a;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r, answers, deviceType]);

  // Precio en vivo. Mientras falten respuestas, se calcula con el mejor caso ("hasta").
  const result = useMemo(() => {
    if (!r || !price || !apiAnswers) return null;
    const best = {
      ...apiAnswers,
      repairs: apiAnswers.repairs || 'none',
      cosmetic: apiAnswers.cosmetic || 'perfect',
      hasBox: apiAnswers.hasBox ?? true,
      hasCharger: apiAnswers.hasCharger ?? true,
      cycles: apiAnswers.cycles ?? 0,
    };
    return calculateQuote({ basePriceUsd: price.basePriceUsd, deviceType, answers: best }, r);
  }, [r, price, apiAnswers, deviceType]);

  const trade = result && wanted?.inStock ? calculateTrade(result.estimateUsd, wanted.product.priceUsd) : null;

  const confirm = async (contact) => {
    setErrors({});
    setFormError('');
    if (!complete) {
      setFormError(`Te falta completar: ${missing.map(([label]) => label).join(', ')}.`);
      return;
    }
    if (wantsTrade && !wanted) {
      setFormError('Elegí el equipo que querés a cambio, o desmarcá el canje.');
      return;
    }
    if (wanted?.needsDetails) {
      setFormError('Contanos qué equipo buscás.');
      return;
    }
    setSending(true);
    try {
      const { message } = await api.createInquiry({
        type: wantsTrade ? 'TRADE' : 'SELL',
        ...contact,
        priceId: price.id,
        answers: apiAnswers,
        ...(wantsTrade && wantedPayload(wanted)),
      });
      window.location.href = whatsappUrl(message);
    } catch (e) {
      const fields = e.fields ?? {};
      setErrors(fields);
      const other = Object.entries(fields)
        .filter(([k]) => !['name', 'phone', 'town'].includes(k))
        .map(([, v]) => v);
      setFormError([e.message, ...other].join('. '));
      setSending(false);
    }
  };

  if (rules.error) return <p className="alert container">{rules.error.message}</p>;

  return (
    <section className="quote-page">
      <div className="container narrow page-head">
        <h1 className="t-title1">¿Cuánto vale tu equipo?</h1>
        <p>Respondé unas preguntas y te damos un valor aproximado. Lo usás como parte de pago o te lo compramos.</p>
        <div className="notice notice--warn" style={{ marginTop: 'var(--s-lg)' }}>
          <strong>Es un precio aproximado.</strong>
          Para saber cuánto vale de verdad tenemos que ver tu equipo en persona: el valor final puede ser un poco más o un poco menos.
        </div>
      </div>
      <div className="container narrow">

        <div className="card step">
          <h2>
              Tu equipo
          </h2>
          <fieldset>
            <legend>Tipo de equipo</legend>
            <div className="device-types">
              {DEVICE_TYPES.map((t) => (
                <label key={t.value} className="chip">
                  <input type="radio" name="deviceType" checked={deviceType === t.value} onChange={() => chooseType(t.value)} />
                  {t.label}
                </label>
              ))}
            </div>
          </fieldset>

          {deviceType && (
            <div className="field">
              <label htmlFor="model">Modelo</label>
              <select
                id="model"
                className="input"
                value={modelId}
                disabled={models.loading}
                onChange={(e) => {
                  setModelId(e.target.value);
                  setPriceId(null);
                }}
              >
                <option value="">{models.loading ? 'Cargando…' : 'Elegí el modelo'}</option>
                {models.data?.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <span className="hint">
                ¿No está tu modelo?{' '}
                <a href={whatsappUrl('Hola! Quiero cotizar mi equipo y no encuentro el modelo en la web.')} target="_blank" rel="noreferrer">
                  Escribinos por WhatsApp
                </a>
              </span>
            </div>
          )}

          {model && model.prices.length > 1 && (
            <fieldset>
              <legend>Capacidad</legend>
              <div className="chips wrap">
                {model.prices.map((p) => (
                  <label key={p.id} className="chip">
                    <input type="radio" name="capacity" checked={priceId === p.id} onChange={() => setPriceId(p.id)} />
                    {p.capacity}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>

        {price && r && (
          <div className="card step">
            <h2>
              Estado
            </h2>

            {appliesTo(r.battery) && (
              <div className="field">
                <label htmlFor="battery">Salud de batería</label>
                <div className="range-row">
                  <input
                    id="battery"
                    type="range"
                    min="60"
                    max="100"
                    step="1"
                    value={answers.batteryHealth ?? 85}
                    onChange={(e) => setAnswer('batteryHealth')(Number(e.target.value))}
                    onClick={(e) => setAnswer('batteryHealth')(Number(e.target.value))}
                    aria-valuetext={answers.batteryHealth == null ? 'Sin elegir' : `${answers.batteryHealth} por ciento`}
                    className={answers.batteryHealth == null ? 'is-unset' : undefined}
                  />
                  <output htmlFor="battery" className="range-value">
                    {answers.batteryHealth == null ? '—' : `${answers.batteryHealth}%`}
                  </output>
                </div>
                {answers.batteryHealth == null && <span className="hint">Mové la barra hasta el número que ves en tu equipo.</span>}
                <details className="help">
                  <summary>¿Dónde lo veo?</summary>
                  <p>{BATTERY_HELP[deviceType]}</p>
                </details>
              </div>
            )}

            {appliesTo(r.cycles) && (
              <div className="field">
                <label htmlFor="cycles">Ciclos de batería</label>
                <input
                  id="cycles"
                  className="input"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="10000"
                  placeholder="Ej. 230"
                  value={answers.cycles}
                  onChange={(e) => setAnswer('cycles')(e.target.value.replace(/\D/g, '').slice(0, 5))}
                />
              </div>
            )}

            <Options name="repairs" legend="¿Tiene piezas cambiadas o reparaciones?" options={r.repairs.options} value={answers.repairs} onChange={setAnswer('repairs')} />
            <Options name="cosmetic" legend="¿Tiene golpes o rayas?" options={r.cosmetic.options} value={answers.cosmetic} onChange={setAnswer('cosmetic')} />
            <YesNo name="box" legend="¿Tenés la caja?" value={answers.hasBox} onChange={setAnswer('hasBox')} />
            {appliesTo(r.charger) && (
              <YesNo
                name="charger"
                legend={deviceType === 'PLAYSTATION' ? '¿Tenés los cables originales?' : '¿Tenés el cargador?'}
                value={answers.hasCharger}
                onChange={setAnswer('hasCharger')}
              />
            )}

            {r.accessories.some(appliesTo) && (
              <fieldset>
                <legend>Accesorios que incluís</legend>
                {r.accessories.filter(appliesTo).map((a) => (
                  <label key={a.value} className="check">
                    <input
                      type="checkbox"
                      checked={answers.accessories.includes(a.value)}
                      onChange={(e) =>
                        setAnswer('accessories')(
                          e.target.checked ? [...answers.accessories, a.value] : answers.accessories.filter((v) => v !== a.value),
                        )
                      }
                    />
                    {a.label} <span className="muted t-callout">(+{usd(a.addUsd)})</span>
                  </label>
                ))}
              </fieldset>
            )}
          </div>
        )}

        {price && (
          <div className="card step" id="trade" tabIndex={-1}>
            <h2>¿Lo cambiás por otro?</h2>
            <label className="check">
              <input type="checkbox" checked={wantsTrade} onChange={(e) => setWantsTrade(e.target.checked)} />
              Sí, quiero usarlo como parte de pago
            </label>
            {wantsTrade && (
              <div className="field" style={{ marginTop: 'var(--s-md)' }}>
                {deviceType === 'IPHONE' && !fullList && !wantedKey.startsWith('n:') && !wantedKey.startsWith('other') && (
                  <>
                    <UpgradePicker
                      current={model?.name}
                      products={products.data ?? []}
                      models={allModels.data ?? []}
                      value={wantedKey}
                      onChange={(k) => {
                        setWantedKey(k);
                        setDetails('');
                      }}
                      onMore={() => setFullList(true)}
                    />
                    {wantedKey.startsWith('m:') && (
                      <input
                        className="input"
                        style={{ marginTop: 'var(--s-sm)' }}
                        value={details}
                        maxLength={80}
                        onChange={(e) => setDetails(e.target.value)}
                        placeholder="Capacidad, color… (opcional)"
                        aria-label="Capacidad, color u otro detalle"
                      />
                    )}
                  </>
                )}
                {(deviceType !== 'IPHONE' || fullList || wantedKey.startsWith('other')) && (
                <>
                <label htmlFor="wanted">Equipo que querés</label>
                <WantedPicker
                  id="wanted"
                  products={products.data ?? []}
                  models={allModels.data ?? []}
                  value={wantedKey}
                  onChange={(k) => {
                    setWantedKey(k);
                    setDetails('');
                  }}
                  details={details}
                  onDetails={setDetails}
                />
                </>
                )}
                <span className="hint">
                  {deviceType === 'IPHONE' && !fullList ? `Te mostramos los más nuevos que tu ${model?.name ?? 'iPhone'}. ` : ''}Si no está en stock, te lo conseguimos.
                </span>
              </div>
            )}
            {encargo && (
              <div className="notice notice--green">
                <strong>Ese te lo conseguimos.</strong>
                Confirmá abajo y te escribimos con el precio y cuánto te queda pagar con tu equipo a cuenta.
              </div>
            )}
          </div>
        )}

        {result && (
          <div className="card step">
            <h2>Detalle</h2>
            <ul className="breakdown">
              <li>
                <span>
                  Precio base · {model.name} {price.capacity}
                </span>
                <span>{usd(result.basePriceUsd)}</span>
              </li>
              {result.discounts.map((d) => (
                <li key={d.key}>
                  <span>{d.label}</span>
                  <span>−{Math.round(d.pct * 100)}%</span>
                </li>
              ))}
              {result.extras.map((x) => (
                <li key={x.key}>
                  <span>{x.label}</span>
                  <span>+{usd(x.addUsd)}</span>
                </li>
              ))}
              <li className="sum">
                <span>Tu equipo</span>
                <span>{usd(result.estimateUsd)}</span>
              </li>
              {trade && (
                <>
                  <li>
                    <span>{wanted.label}</span>
                    <span>{usd(wanted.product.priceUsd)}</span>
                  </li>
                  <li className="sum">
                    <span>{trade.toPay ? 'Te queda pagar' : 'Te queda a favor'}</span>
                    <span className="accent">{usd(trade.amountUsd)}</span>
                  </li>
                </>
              )}
              {encargo && (
                <li>
                  <span>{wanted.label}</span>
                  <span>Por encargo</span>
                </li>
              )}
            </ul>
            <p className="disclaimer">
              Es un valor aproximado. Para saber cuánto vale de verdad tenemos que ver tu equipo en persona: el precio final puede ser un poco más o un poco menos.
            </p>
          </div>
        )}

        {price && (
          <div className="card step" id="confirmar">
            <h2>
              Confirmá por WhatsApp
            </h2>
            <p className="muted t-callout">Guardamos tu cotización y te abrimos WhatsApp con el resumen ya escrito. Coordinamos para ver tu equipo y te confirmamos el precio final.</p>
            {formError && (
              <p className="alert" role="alert">
                {formError}
              </p>
            )}
            <ContactForm onSubmit={confirm} submitting={sending} errors={errors} submitLabel="Confirmar por WhatsApp" />
          </div>
        )}
      </div>

      <div className="total-bar" role="region" aria-label="Precio aproximado">
        <div className="container narrow total-inner">
          <div aria-live="polite" aria-atomic="true">
            {result ? (
              <>
                <div className="total-label">
                  Tu {model.name} vale {complete ? 'aprox.' : 'hasta'} · se confirma al verlo
                </div>
                <div className="total-value">{usd(result.estimateUsd)}</div>
                {trade && (
                  <div className="total-trade">
                    {trade.toPay ? 'Te queda pagar' : 'Te queda a favor'} {usd(trade.amountUsd)}
                  </div>
                )}
                {encargo && <div className="total-trade">El que querés: te pasamos el precio</div>}
              </>
            ) : (
              <>
                <div className="total-label">Precio aproximado</div>
                <div className="total-value muted">
                  Elegí tu equipo
                </div>
              </>
            )}
          </div>
          {price &&
            !(complete && !pendingTrade && atForm) &&
            (complete && !pendingTrade ? (
              <a href="#confirmar" className="btn btn--sm">
                Confirmar
              </a>
            ) : (
              <button type="button" className="btn btn--sm" onClick={goNext}>
                Siguiente pregunta
              </button>
            ))}
        </div>
      </div>
    </section>
  );
}
