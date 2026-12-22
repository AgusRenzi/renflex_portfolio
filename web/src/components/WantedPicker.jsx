import { productLabel, usd } from '../lib/format.js';

const TYPES = { IPHONE: 'iPhone', MACBOOK: 'MacBook', IPAD: 'iPad', PLAYSTATION: 'PlayStation' };

/**
 * Traduce lo elegido en el selector a lo que necesitan el cálculo y la consulta.
 * key: "p:<productId>" (catálogo), "m:<modelId>" (por encargo) u "other".
 */
export function resolveWanted(key, details, productList, modelList) {
  const products = productList ?? [];
  const models = modelList ?? [];
  const extra = details?.trim();
  if (key?.startsWith('p:')) {
    const product = products.find((p) => p.id === Number(key.slice(2)));
    if (!product) return null;
    if (product.stock > 0) return { inStock: true, product, label: productLabel(product) };
    return { inStock: false, product, label: productLabel(product), wanted: extra || undefined };
  }
  if (key?.startsWith('m:')) {
    const model = models.find((m) => m.id === Number(key.slice(2)));
    if (!model) return null;
    const label = [model.name, extra].filter(Boolean).join(' · ');
    return { inStock: false, label, wanted: label };
  }
  if (key === 'other') return { inStock: false, label: extra || 'Otro equipo', wanted: extra || undefined, needsDetails: !extra };
  return null;
}

/** Datos para enviar en la consulta */
export function wantedPayload(sel) {
  if (!sel) return {};
  if (sel.product) return { productId: sel.product.id, ...(sel.wanted && { wanted: sel.wanted }) };
  return sel.wanted ? { wanted: sel.wanted } : {};
}

/**
 * Todo lo que alguien puede querer: primero lo que está en stock,
 * después lo del catálogo sin stock y cualquier modelo por encargo.
 */
export function WantedPicker({ id, products: productList, models: modelList, value, onChange, details, onDetails, selectClass = 'input' }) {
  // llegan en null mientras cargan
  const products = productList ?? [];
  const models = modelList ?? [];
  const inStock = products.filter((p) => p.stock > 0).sort((a, b) => b.priceUsd - a.priceUsd);
  const outOfStock = products.filter((p) => p.stock <= 0);
  const byType = {};
  for (const m of models) (byType[m.deviceType] ??= []).push(m);
  const showDetails = value && !value.startsWith('p:') ? true : value && products.find((p) => `p:${p.id}` === value)?.stock <= 0;

  return (
    <>
      <select id={id} className={selectClass} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Elegí un equipo</option>
        {inStock.length > 0 && (
          <optgroup label="En stock">
            {inStock.map((p) => (
              <option key={p.id} value={`p:${p.id}`}>
                {productLabel(p)} · {usd(p.priceUsd)}
              </option>
            ))}
          </optgroup>
        )}
        {outOfStock.length > 0 && (
          <optgroup label="Por encargo: te lo conseguimos">
            {outOfStock.map((p) => (
              <option key={p.id} value={`p:${p.id}`}>
                {productLabel(p)}
              </option>
            ))}
          </optgroup>
        )}
        {Object.entries(byType).map(([type, list]) => (
          <optgroup key={type} label={`${TYPES[type]} por encargo`}>
            {list.map((m) => (
              <option key={m.id} value={`m:${m.id}`}>
                {m.name}
              </option>
            ))}
          </optgroup>
        ))}
        <optgroup label="Otro">
          <option value="other">Otro equipo (contanos cuál)</option>
        </optgroup>
      </select>
      {showDetails && (
        <>
          <label htmlFor={`${id}-details`} className="sr-only">
            {value === 'other' ? '¿Qué equipo buscás?' : 'Capacidad, color u otro detalle'}
          </label>
          <input
            id={`${id}-details`}
            className={selectClass}
            value={details}
            maxLength={80}
            onChange={(e) => onDetails(e.target.value)}
            placeholder={value === 'other' ? '¿Qué equipo buscás? Ej. Galaxy S25 Ultra' : 'Capacidad, color… (opcional)'}
          />
        </>
      )}
    </>
  );
}
