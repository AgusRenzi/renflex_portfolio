import { useState } from 'react';
import { usd } from '../lib/format.js';
import { attrsFor } from '../lib/shop.js';

const short = (name) => name.replace(/^iPhone /, '');

/**
 * Para quien cambia un iPhone por otro mejor: primero la generación (solo las más
 * nuevas que la suya) y después cuál. Lo que está en stock muestra su precio.
 * value / onChange: las mismas claves que WantedPicker ("p:<id>" o "m:<id>").
 */
export function UpgradePicker({ current, products, models, value, onChange, onMore }) {
  const from = attrsFor('iphone', current).gen ?? 0;
  const options = [];
  const stockNames = new Set();
  for (const p of products) {
    if (p.stock <= 0 || p.category?.slug !== 'iphone') continue;
    const { gen } = attrsFor('iphone', p.name);
    if (!(gen > from)) continue;
    stockNames.add(p.name.toLowerCase());
    options.push({ gen, key: `p:${p.id}`, label: [short(p.name), p.capacity].filter(Boolean).join(' '), price: p.priceUsd, used: p.condition === 'USED' });
  }
  for (const m of models) {
    if (m.deviceType !== 'IPHONE' || stockNames.has(m.name.toLowerCase())) continue;
    const { gen } = attrsFor('iphone', m.name);
    if (gen > from) options.push({ gen, key: `m:${m.id}`, label: short(m.name) });
  }
  const gens = [...new Set(options.map((o) => o.gen))].sort((a, b) => a - b);
  const [picked, setPicked] = useState(null);
  const gen = options.find((o) => o.key === value)?.gen ?? picked;
  const list = options.filter((o) => o.gen === gen);

  if (!gens.length) return null;
  return (
    <>
      <fieldset>
        <legend>¿Qué iPhone querés?</legend>
        <div className="chips wrap">
          {gens.map((g) => (
            <button
              key={g}
              type="button"
              className="chip"
              aria-pressed={gen === g}
              onClick={() => {
                setPicked(g);
                if (gen !== g) onChange('');
              }}
            >
              iPhone {g}
              {options.some((o) => o.gen === g && o.price) ? ' · en stock' : ''}
            </button>
          ))}
        </div>
      </fieldset>
      {gen != null && (
        <fieldset>
          <legend>¿Cuál iPhone {gen}?</legend>
          <div className="chips wrap">
            {list.map((o) => (
              <button key={o.key} type="button" className="chip" aria-pressed={value === o.key} onClick={() => onChange(o.key)}>
                {o.label}
                {o.price ? ` · ${o.used ? 'usado' : 'nuevo'} · ${usd(o.price)}` : ''}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <button type="button" className="link-btn" onClick={onMore}>
        Busco otro equipo (Mac, iPad, otro modelo)
      </button>
    </>
  );
}
