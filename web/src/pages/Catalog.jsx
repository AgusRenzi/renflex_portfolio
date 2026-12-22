import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { productMessage, usd, whatsappUrl } from '../lib/format.js';
import { useFetch } from '../lib/useFetch.js';
import { FACETS, SHOP_CATEGORIES, buildItems, capacityOptions, filterItems, genOptions, optionsFor, sortItems } from '../lib/shop.js';
import { ProductPhoto } from '../components/ProductCard.jsx';
import { WhatsAppIcon } from '../components/Icons.jsx';
import { Sheet } from '../components/ui.jsx';

const MULTI = ['cap', 'variante', 'linea', 'chip', 'tam', 'lectora'];
const askPrice = (name) => `Hola! ¿Qué precio tiene el ${name}? Lo estoy buscando.`;
const range = (list) => (list.length > 1 ? `${list[0]} a ${list.at(-1)}` : list[0]);
const VARIANT_LABEL = { e: 'e (16e)', Común: 'Común' };

function readFilters(params) {
  const f = {
    cat: params.get('categoria') ?? '',
    all: params.get('vista') === 'todos',
    desde: Number(params.get('desde')) || null,
    hasta: Number(params.get('hasta')) || null,
    estado: params.get('estado') ?? '',
    q: params.get('q') ?? '',
    orden: params.get('orden') ?? '',
  };
  for (const k of MULTI) f[k] = params.get(k)?.split(',').filter(Boolean) ?? [];
  return f;
}

function ChipGroup({ title, options, selected, onToggle, label = (v) => v }) {
  if (!options.length) return null;
  return (
    <fieldset className="shop-group">
      <legend>{title}</legend>
      <div className="chips wrap">
        {options.map((o) => (
          <button key={o} type="button" className="chip" aria-pressed={selected.includes(o)} onClick={() => onToggle(o)}>
            {label(o)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Filters({ f, base, set, toggle, clear }) {
  const gens = genOptions(base);
  return (
    <>
      <fieldset className="shop-group shop-sort-group">
        <legend>Ordenar</legend>
        <select className="input" value={f.orden} onChange={(e) => set({ orden: e.target.value })} aria-label="Ordenar">
          <option value="">Más nuevos primero</option>
          <option value="precio-asc">Menor precio</option>
          <option value="precio-desc">Mayor precio</option>
        </select>
      </fieldset>
      {f.cat === 'iphone' && gens.length > 1 && (
        <fieldset className="shop-group">
          <legend>Generación de iPhone</legend>
          <div className="shop-range">
            <label>
              <span>Desde</span>
              <select className="input" value={f.desde ?? ''} onChange={(e) => set({ desde: e.target.value })}>
                <option value="">Todas</option>
                {gens.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Hasta</span>
              <select className="input" value={f.hasta ?? ''} onChange={(e) => set({ hasta: e.target.value })}>
                <option value="">Todas</option>
                {gens.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </fieldset>
      )}
      {(FACETS[f.cat] ?? []).map(([param, attr, title]) => (
        <ChipGroup key={param} title={title} options={optionsFor(base, attr)} selected={f[param]} onToggle={(v) => toggle(param, v)} label={(v) => VARIANT_LABEL[v] ?? v} />
      ))}
      <ChipGroup title="Capacidad" options={capacityOptions(base)} selected={f.cap} onToggle={(v) => toggle('cap', v)} />
      <ChipGroup
        title="Estado"
        options={['NEW', 'USED']}
        selected={[f.estado]}
        onToggle={(v) => set({ estado: f.estado === v ? '' : v })}
        label={(v) => (v === 'NEW' ? 'Nuevo' : 'Usado')}
      />
      <button type="button" className="link-btn" onClick={clear}>
        Limpiar filtros
      </button>
    </>
  );
}

function Item({ item, index }) {
  const style = { '--i': index % 4 };
  if (item.kind === 'stock') {
    const p = item.product;
    const state = p.condition === 'NEW' ? p.note ?? 'Nuevo' : p.batteryHealth != null ? `Usado · batería ${p.batteryHealth} %` : 'Usado';
    return (
      <li className="shop-item" data-reveal style={style}>
        <Link to={`/equipos/${p.id}`} className="shop-photo" tabIndex={-1} aria-hidden="true">
          <ProductPhoto product={p} />
        </Link>
        <span className="shop-tag shop-tag--stock">En stock</span>
        <Link to={`/equipos/${p.id}`} className="shop-name">
          {[p.name, p.capacity].filter(Boolean).join(' ')}
        </Link>
        <span className="shop-meta">{[p.color, state].filter(Boolean).join(' · ')}</span>
        <span className="shop-price">{usd(p.priceUsd)}</span>
        <a className="shop-cta" href={whatsappUrl(productMessage(p))} target="_blank" rel="noreferrer" aria-label={`Consultar por ${p.name} por WhatsApp`}>
          <WhatsAppIcon width="16" height="16" /> Consultar
        </a>
        <Link className="shop-trade" to={`/cotizar?producto=${p.id}`}>
          Canjear el mío
        </Link>
      </li>
    );
  }
  const m = item.model;
  return (
    <li className="shop-item" data-reveal style={style}>
      <div className="shop-photo">
        <ProductPhoto product={{ name: item.name, imageUrl: item.photo, category: { slug: item.slug, name: item.categoryName } }} illustrative />
      </div>
      <span className="shop-tag">Te lo conseguimos</span>
      <span className="shop-name">{item.name}</span>
      <span className="shop-meta">{[range(m.capacities), m.colors.length === 1 ? m.colors[0] : m.colors.length ? `${m.colors.length} colores` : null].filter(Boolean).join(' · ')}</span>
      <a className="shop-cta" href={whatsappUrl(askPrice(item.name))} target="_blank" rel="noreferrer" aria-label={`Consultar precio del ${item.name} por WhatsApp`}>
        <WhatsAppIcon width="16" height="16" /> Consultar precio
      </a>
      <Link className="shop-trade" to={`/cotizar?quiero=${encodeURIComponent(`n:${item.name}`)}`}>
        Canjear el mío
      </Link>
    </li>
  );
}

export default function Catalog() {
  const [params, setParams] = useSearchParams();
  const f = readFilters(params);
  const [sheet, setSheet] = useState(false);
  const { data, error, loading } = useFetch(() => api.products(), []);

  const update = (patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      const value = Array.isArray(v) ? v.join(',') : v;
      if (value) next.set(k, value);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };
  const toggle = (k, v) => update({ [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });
  // Al cambiar de categoría se limpian los filtros propios de la anterior
  const pickCategory = (cat) => update({ categoria: cat, desde: '', hasta: '', ...Object.fromEntries(MULTI.map((k) => [k, ''])) });
  const clear = () => update({ desde: '', hasta: '', estado: '', q: '', ...Object.fromEntries(MULTI.map((k) => [k, ''])) });

  const items = useMemo(() => (data ? buildItems(data, f.all) : null), [data, f.all]);
  // Las opciones de los filtros salen de todos los modelos: si no, en "En stock" no se podría elegir
  // un iPhone 13 a 15 (no hay) y quien lo busca ni se entera de que se lo conseguimos
  const everything = useMemo(() => (data ? buildItems(data, true) : null), [data]);
  const base = useMemo(() => (everything ?? []).filter((i) => !f.cat || i.slug === f.cat), [everything, f.cat]);
  const toOrder = useMemo(() => (everything && !f.all ? filterItems(everything, f).filter((i) => i.kind === 'order').length : 0), [everything, params]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useMemo(() => (items ? sortItems(filterItems(items, f), f.orden) : null), [items, params]); // eslint-disable-line react-hooks/exhaustive-deps
  const inStock = shown?.filter((i) => i.kind === 'stock').length ?? 0;

  // Categorías: las del catálogo y cualquier otra que tenga algo en stock (ej. accesorios)
  const extra = useMemo(() => {
    const seen = new Map();
    for (const p of data ?? []) if (p.stock > 0 && p.category && !SHOP_CATEGORIES.some(([s]) => s === p.category.slug)) seen.set(p.category.slug, p.category.name);
    return [...seen];
  }, [data]);

  const active = [
    f.desde || f.hasta ? [f.desde && f.hasta ? `iPhone ${f.desde} a ${f.hasta}` : f.desde ? `Desde iPhone ${f.desde}` : `Hasta iPhone ${f.hasta}`, () => update({ desde: '', hasta: '' })] : null,
    ...MULTI.flatMap((k) => f[k].map((v) => [VARIANT_LABEL[v] ?? v, () => toggle(k, v)])),
    f.estado ? [f.estado === 'NEW' ? 'Nuevo' : 'Usado', () => update({ estado: '' })] : null,
    f.q ? [`“${f.q}”`, () => update({ q: '' })] : null,
  ].filter(Boolean);
  const filters = <Filters f={f} base={base} set={update} toggle={toggle} clear={clear} />;

  return (
    <>
      <div className="container page-head">
        <h1 className="t-title1">Equipos.</h1>
        <p>En stock, primero. Cualquier otro modelo te lo conseguimos.</p>
      </div>

      <div className="container page-body">
        <div className="shop-bar">
          <div className="segmented" role="group" aria-label="Qué mostrar">
            <button type="button" aria-pressed={!f.all} onClick={() => update({ vista: '' })}>
              En stock
            </button>
            <button type="button" aria-pressed={f.all} onClick={() => update({ vista: 'todos' })}>
              Todos
            </button>
          </div>
          <input className="input shop-search" type="search" placeholder="Buscar: 15 Pro Max, M4, 256…" value={f.q} onChange={(e) => update({ q: e.target.value })} aria-label="Buscar equipo" />
          <select className="input shop-sort" value={f.orden} onChange={(e) => update({ orden: e.target.value })} aria-label="Ordenar">
            <option value="">Más nuevos primero</option>
            <option value="precio-asc">Menor precio</option>
            <option value="precio-desc">Mayor precio</option>
          </select>
          <button type="button" className="btn btn--plain shop-filters-btn" onClick={() => setSheet(true)}>
            Filtros{active.length ? ` (${active.length})` : ''}
          </button>
        </div>

        <div role="group" aria-label="Categoría" className="chips">
          <button type="button" className="chip" aria-pressed={!f.cat} onClick={() => pickCategory('')}>
            Todo
          </button>
          {[...SHOP_CATEGORIES, ...extra].map(([slug, name]) => (
            <button key={slug} type="button" className="chip" aria-pressed={f.cat === slug} onClick={() => pickCategory(slug)}>
              {name}
            </button>
          ))}
        </div>

        <div className="shop">
          <aside className="shop-aside" aria-label="Filtros">
            {filters}
          </aside>
          <div aria-live="polite">
            {active.length > 0 && (
              <div className="chips wrap shop-active">
                {active.map(([label, remove]) => (
                  <button key={label} type="button" className="chip" aria-pressed="true" onClick={remove} aria-label={`Quitar filtro ${label}`}>
                    {label} ✕
                  </button>
                ))}
              </div>
            )}
            {loading && <p className="loading">Cargando equipos…</p>}
            {error && <p className="alert">{error.message}</p>}
            {shown && (
              <p className="muted t-caption shop-count">
                {[inStock || !f.all ? (inStock === 1 ? '1 en stock' : `${inStock} en stock`) : null, f.all && shown.length > inStock ? `${shown.length - inStock} para conseguir` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
            {shown && !shown.length && (
              <div className="empty">
                <strong>{f.all ? 'No encontramos ese modelo.' : 'Ese te lo conseguimos.'}</strong>
                <p>{f.all ? 'Contanos qué buscás y te lo conseguimos.' : 'Elegí el modelo y consultá el precio por WhatsApp.'}</p>
                {f.all ? (
                  <a className="btn" href={whatsappUrl('Hola! Estoy buscando un equipo que no vi en la web.')} target="_blank" rel="noreferrer">
                    Escribinos por WhatsApp
                  </a>
                ) : (
                  <button type="button" className="btn" onClick={() => update({ vista: 'todos' })}>
                    {toOrder ? `Ver los ${toOrder} modelos que te conseguimos` : 'Ver todos los modelos'}
                  </button>
                )}
              </div>
            )}
            {shown && shown.length > 0 && (
              <ul className="shop-grid">
                {shown.map((item, i) => (
                  <Item key={item.key} item={item} index={i} />
                ))}
              </ul>
            )}
            {shown && !f.all && shown.length > 0 && (
              <p className="shop-more">
                <button type="button" className="link-more link-btn" onClick={() => update({ vista: 'todos' })}>
                  ¿Buscás otro modelo? Ver todos y consultar precio
                </button>
              </p>
            )}
          </div>
        </div>
      </div>

      {sheet && (
        <Sheet title="Filtros" onClose={() => setSheet(false)}>
          {filters}
          <div className="sheet-actions">
            {!shown?.length && toOrder > 0 ? (
              <button
                type="button"
                className="btn btn--block"
                onClick={() => {
                  update({ vista: 'todos' });
                  setSheet(false);
                }}
              >
                Ninguno en stock · ver los {toOrder} que te conseguimos
              </button>
            ) : (
              <button type="button" className="btn btn--block" onClick={() => setSheet(false)}>
                Ver {shown?.length ?? 0} {shown?.length === 1 ? 'resultado' : 'resultados'}
              </button>
            )}
          </div>
        </Sheet>
      )}
    </>
  );
}
