import { useState } from 'react';
import { catalogFor, findModel, joinColors, splitColors } from '../../lib/devices.js';

const same = (a, b) => a.toLowerCase() === b.toLowerCase();

/**
 * Categoría → modelo → capacidad → colores, todo elegido de una lista.
 * Cada modelo ofrece solo sus capacidades y los colores en los que salió.
 * Las categorías sin catálogo (accesorios, etc.) y "Otro modelo" se escriben a mano.
 * value: { categoryId, name, capacity, color } · onChange(patch)
 */
export function DeviceFields({ id, categories, value, onChange, errors = {} }) {
  const cat = categories.find((c) => String(c.id) === String(value.categoryId));
  const families = cat ? catalogFor(cat.slug) : null;
  const m = families ? findModel(cat.slug, value.name) : null;
  const [other, setOther] = useState(() => Boolean(families && value.name && !m));
  const typed = !families || other;

  const given = splitColors(value.color);
  const picked = m ? m.colors.filter((c) => given.some((g) => same(g, c))) : [];
  const stray = m ? given.filter((g) => !m.colors.some((c) => same(g, c))) : [];

  const pickCategory = (e) => {
    setOther(false);
    onChange({ categoryId: e.target.value, name: '', capacity: '', color: '' });
  };
  const pickModel = (e) => {
    if (e.target.value === '__other') {
      setOther(true);
      return;
    }
    const next = findModel(cat.slug, e.target.value);
    if (!next) return onChange({ name: '', capacity: '', color: '' });
    const keep = next.colors.filter((c) => given.some((g) => same(g, c)));
    onChange({
      name: next.name,
      capacity: next.capacities.includes(value.capacity) ? value.capacity : next.capacities.length === 1 ? next.capacities[0] : '',
      color: joinColors(keep.length ? keep : next.colors.length === 1 ? next.colors : []),
    });
  };
  const toggleColor = (c) => {
    const list = picked.some((x) => x === c) ? picked.filter((x) => x !== c) : [...picked, c];
    onChange({ color: joinColors(m.colors.filter((x) => list.includes(x))) });
  };
  const err = (k) => errors[k] && <span className="error">{errors[k]}</span>;
  const invalid = (k) => (errors[k] ? 'true' : undefined);

  return (
    <>
      <div className="field">
        <label htmlFor={`${id}-category`}>Categoría</label>
        <select id={`${id}-category`} className="input" value={value.categoryId} onChange={pickCategory} aria-invalid={invalid('categoryId')}>
          <option value="">Elegí</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.active === false ? ' (oculta)' : ''}
            </option>
          ))}
        </select>
        {err('categoryId')}
      </div>

      {typed ? (
        <>
          <div className="field full">
            <label htmlFor={`${id}-name`}>Nombre</label>
            <input id={`${id}-name`} className="input" value={value.name} onChange={(e) => onChange({ name: e.target.value })} aria-invalid={invalid('name')} />
            {families && (
              <button type="button" className="link-btn" onClick={() => setOther(false)}>
                Elegir de la lista de modelos
              </button>
            )}
            {err('name')}
          </div>
          <div className="field">
            <label htmlFor={`${id}-capacity`}>Capacidad</label>
            <input id={`${id}-capacity`} className="input" placeholder="256 GB" value={value.capacity} onChange={(e) => onChange({ capacity: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor={`${id}-color`}>Color</label>
            <input id={`${id}-color`} className="input" value={value.color} onChange={(e) => onChange({ color: e.target.value })} />
          </div>
        </>
      ) : (
        <>
          <div className="field">
            <label htmlFor={`${id}-name`}>Modelo</label>
            <select id={`${id}-name`} className="input" value={m?.name ?? ''} onChange={pickModel} aria-invalid={invalid('name')} disabled={!families}>
              <option value="">{families ? 'Elegí el modelo' : 'Elegí antes la categoría'}</option>
              {(families ?? []).map(([family, list]) => (
                <optgroup key={family} label={family}>
                  {list.map((x) => (
                    <option key={x.name} value={x.name}>
                      {x.name}
                    </option>
                  ))}
                </optgroup>
              ))}
              {families && <option value="__other">Otro modelo (escribirlo)</option>}
            </select>
            {err('name')}
          </div>
          <div className="field">
            <label htmlFor={`${id}-capacity`}>Capacidad</label>
            <select id={`${id}-capacity`} className="input" value={value.capacity} onChange={(e) => onChange({ capacity: e.target.value })} disabled={!m}>
              <option value="">{m ? 'Elegí' : 'Elegí antes el modelo'}</option>
              {m?.capacities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          {m?.colors.length > 0 && (
            <div className="field full">
              <span className="label" id={`${id}-colors`}>
                Color{m.colors.length > 1 ? ' (si tenés varios, marcalos todos)' : ''}
              </span>
              <div className="chips wrap" role="group" aria-labelledby={`${id}-colors`}>
                {m.colors.map((c) => (
                  <button key={c} type="button" className="chip" aria-pressed={picked.includes(c)} onClick={() => toggleColor(c)}>
                    {c}
                  </button>
                ))}
              </div>
              {stray.length > 0 && (
                <span className="hint">
                  Estaba cargado «{stray.join(', ')}», que no existe en el {m.name}. Marcá el color correcto.
                </span>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
