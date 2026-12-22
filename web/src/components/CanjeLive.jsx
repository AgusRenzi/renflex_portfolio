import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { calculateQuote, calculateTrade } from '@quote';
import { api } from '../lib/api.js';
import { usd, whatsappUrl } from '../lib/format.js';
import { useFetch } from '../lib/useFetch.js';
import { resolveWanted, WantedPicker } from './WantedPicker.jsx';

const TYPES = { IPHONE: 'iPhone', MACBOOK: 'MacBook', IPAD: 'iPad', PLAYSTATION: 'PlayStation' };

// Mejor caso: así lo calcula el cotizador antes de responder las preguntas
const BEST = { batteryHealth: 100, cycles: 0, repairs: 'none', cosmetic: 'perfect', hasBox: true, hasCharger: true, accessories: [] };

/**
 * El logo hecho herramienta: la píldora verde es tu equipo, la clara es el
 * que te llevás, y la línea del medio es lo que pagás.
 */
export function CanjeLive({ products }) {
  const models = useFetch(() => api.tradeModels(''));
  const rules = useFetch(api.quoteRules);
  const [modelId, setModelId] = useState('');
  const [priceId, setPriceId] = useState('');
  const [wantedKey, setWantedKey] = useState('');
  const [details, setDetails] = useState('');

  const groups = useMemo(() => {
    const g = {};
    for (const m of models.data ?? []) (g[m.deviceType] ??= []).push(m);
    return g;
  }, [models.data]);

  // Valores iniciales: un iPhone 13 de 128 GB contra el iPhone más caro en stock
  useEffect(() => {
    if (!models.data?.length || modelId) return;
    const m = models.data.find((x) => x.name === 'iPhone 13') ?? models.data[0];
    setModelId(String(m.id));
    setPriceId(String(m.prices.find((p) => p.capacity === '128 GB')?.id ?? m.prices[0].id));
  }, [models.data, modelId]);
  useEffect(() => {
    if (!products?.length || wantedKey) return;
    const first = [...products].filter((p) => p.stock > 0 && p.category?.slug === 'iphone').sort((a, b) => b.priceUsd - a.priceUsd)[0];
    if (first) setWantedKey(`p:${first.id}`);
  }, [products, wantedKey]);

  const model = models.data?.find((m) => m.id === Number(modelId));
  const price = model?.prices.find((p) => p.id === Number(priceId));
  const estimate = price && rules.data ? calculateQuote({ basePriceUsd: price.basePriceUsd, deviceType: model.deviceType, answers: BEST }, rules.data).estimateUsd : null;
  const wanted = resolveWanted(wantedKey, details, products, models.data);
  const trade = estimate != null && wanted?.inStock ? calculateTrade(estimate, wanted.product.priceUsd) : null;

  const chooseModel = (id) => {
    setModelId(id);
    const m = models.data.find((x) => x.id === Number(id));
    // Si el modelo nuevo tiene la misma capacidad, se mantiene (ej. 13 de 128 GB → 12 de 128 GB)
    const same = m.prices.find((p) => p.capacity === price?.capacity);
    setPriceId(String((same ?? m.prices[0]).id));
  };

  const params = new URLSearchParams();
  if (model && price) {
    params.set('tipo', model.deviceType);
    params.set('modelo', model.id);
    params.set('precio', price.id);
  }
  if (wantedKey) params.set('quiero', wantedKey);
  if (details.trim()) params.set('detalle', details.trim());
  const quoteLink = `/cotizar?${params}`;

  const askMessage =
    wanted && !wanted.inStock && model && price
      ? `Hola! Quiero canjear mi ${model.name} ${price.capacity} (aprox. hasta USD ${estimate}, a confirmar cuando lo vean) por: ${wanted.label}. ¿Me lo pueden conseguir?`
      : null;

  if (models.error || rules.error) return <p className="alert">{(models.error ?? rules.error).message}</p>;

  return (
    <div>
      <div className="swap">
        <div className="swap-pill mine" data-reveal>
          <h3>Tu equipo</h3>
          <label htmlFor="swap-model">Modelo</label>
          <select id="swap-model" value={modelId} onChange={(e) => chooseModel(e.target.value)} disabled={!models.data}>
            {!models.data && <option>Cargando…</option>}
            {Object.entries(groups).map(([type, list]) => (
              <optgroup key={type} label={TYPES[type]}>
                {list.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {model && model.prices.length > 1 && (
            <>
              <label htmlFor="swap-capacity">Capacidad</label>
              <select id="swap-capacity" value={priceId} onChange={(e) => setPriceId(e.target.value)}>
                {model.prices.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.capacity}
                  </option>
                ))}
              </select>
            </>
          )}
          <div className="value-row">
            <p className="value" aria-live="polite">
              <small>Aprox. hasta</small>
              {estimate != null ? usd(estimate) : '…'}
            </p>
          </div>
        </div>

        <div className="swap-line" aria-hidden="true" />

        <div className="swap-pill theirs" data-reveal style={{ '--i': 1 }}>
          <h3>El que te llevás</h3>
          <label htmlFor="swap-wanted">Cualquier equipo</label>
          <WantedPicker
            id="swap-wanted"
            selectClass=""
            products={products ?? []}
            models={models.data ?? []}
            value={wantedKey}
            onChange={(k) => {
              setWantedKey(k);
              setDetails('');
            }}
            details={details}
            onDetails={setDetails}
          />
          <div className="value-row">
            <p className="value">
              <small>{wanted?.inStock ? 'En stock' : wanted ? 'Por encargo' : 'Elegí uno'}</small>
              {wanted?.inStock ? usd(wanted.product.priceUsd) : wanted ? 'A cotizar' : '…'}
            </p>
            {wanted?.product?.imageUrl && <img className="swap-thumb" src={wanted.product.imageUrl} alt="" width="96" height="120" />}
          </div>
        </div>
      </div>

      <div className="swap-result" aria-live="polite">
        {trade && (
          <>
            <p className="total">
              {trade.toPay ? 'Te queda pagar aprox.' : 'Te queda a favor aprox.'} <span className="accent">{usd(trade.amountUsd)}</span>
            </p>
            <p>Es un valor aproximado, calculado con tu equipo impecable y la batería al 100 %. El precio final lo definimos cuando vemos tu equipo en persona: puede ser más o menos.</p>
          </>
        )}
        {wanted && !wanted.inStock && (
          <>
            <p className="total">Te lo conseguimos.</p>
            <p>Escribinos y te pasamos el precio y cuánto te queda pagar con tu equipo a cuenta.</p>
          </>
        )}
        <div className="btn-row center">
          {askMessage && (
            <a className="btn" href={whatsappUrl(askMessage)} target="_blank" rel="noreferrer">
              Pedirlo por WhatsApp
            </a>
          )}
          <Link className={askMessage ? 'btn btn--outline' : 'btn'} to={quoteLink}>
            Ajustar mi cotización
          </Link>
        </div>
      </div>
    </div>
  );
}
