import { useState } from 'react';
import { useFetch } from '../../lib/useFetch.js';
import { errorList, useAdmin } from './kit.jsx';

function CategoryRow({ cat, onChanged }) {
  const { call, confirm, toast } = useAdmin();
  const [name, setName] = useState(cat.name);
  const [order, setOrder] = useState(String(cat.sortOrder));
  const dirty = name.trim() !== cat.name || Number(order) !== cat.sortOrder;

  const run = async (fn, text) => {
    try {
      await fn();
      onChanged(text);
    } catch (e) {
      toast(errorList(e).join(' · '));
    }
  };
  const remove = async () => {
    if (cat.products > 0) return toast(`Tiene ${cat.products} producto${cat.products === 1 ? '' : 's'}: movelos a otra categoría u ocultala.`);
    if (await confirm({ title: `¿Eliminar ${cat.name}?`, confirmLabel: 'Eliminar', danger: true })) {
      run(() => call(`/admin/categories/${cat.id}`, { method: 'DELETE' }), 'Categoría eliminada');
    }
  };

  return (
    <form
      className={`row${cat.active ? '' : ' is-off'}`}
      style={{ gridTemplateColumns: '72px minmax(0,1fr) auto', cursor: 'default' }}
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty) run(() => call(`/admin/categories/${cat.id}`, { method: 'PATCH', body: { name: name.trim(), sortOrder: Number(order) || 0 } }), 'Categoría guardada');
      }}
    >
      <input className="input" type="number" min="0" aria-label={`Orden de ${cat.name}`} value={order} onChange={(e) => setOrder(e.target.value)} />
      <span className="row-main">
        <input className="input" aria-label="Nombre de la categoría" value={name} onChange={(e) => setName(e.target.value)} />
        <span className="tags">
          <span className="tag">
            {cat.products} producto{cat.products === 1 ? '' : 's'} activo{cat.products === 1 ? '' : 's'}
          </span>
          <span className="tag">/{cat.slug}</span>
          {!cat.active && <span className="tag tag--off">Oculta</span>}
        </span>
      </span>
      <span className="btn-row" style={{ justifyContent: 'flex-end', gap: 'var(--s-xs)' }}>
        <button className="btn btn--sm" disabled={!dirty || name.trim().length < 2}>
          Guardar
        </button>
        <button
          type="button"
          className="btn btn--plain btn--sm"
          onClick={() => run(() => call(`/admin/categories/${cat.id}`, { method: 'PATCH', body: { active: !cat.active } }), cat.active ? 'Categoría oculta' : 'Categoría visible')}
        >
          {cat.active ? 'Ocultar' : 'Mostrar'}
        </button>
        <button type="button" className="btn btn--danger-ghost btn--sm" onClick={remove}>
          Eliminar
        </button>
      </span>
    </form>
  );
}

export default function AdminCategories({ embedded = false }) {
  const { call, toast } = useAdmin();
  const { data, error, loading, reload } = useFetch(() => call('/admin/categories'), [call]);
  const [name, setName] = useState('');
  const [errors, setErrors] = useState([]);

  const create = async (e) => {
    e.preventDefault();
    setErrors([]);
    try {
      await call('/admin/categories', { method: 'POST', body: { name: name.trim() } });
      setName('');
      reload();
      toast('Categoría creada');
    } catch (err) {
      setErrors(errorList(err));
    }
  };

  return (
    <>
      {!embedded && (
        <div className="admin-top">
          <h2 className="t-title3">Categorías</h2>
        </div>
      )}
      <form className="toolbar" onSubmit={create}>
        <label htmlFor="cat-new" className="sr-only">
          Nueva categoría
        </label>
        <input id="cat-new" className="input input--search" placeholder="Nueva categoría: Escritorio, Celulares…" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn" disabled={name.trim().length < 2}>
          Crear
        </button>
      </form>
      {errors.length > 0 && <p className="alert">{errors.join(' · ')}</p>}
      <p className="explain">El número ordena los filtros del catálogo. Una categoría oculta no aparece en la web, pero sus productos se mantienen.</p>
      {loading && <p className="loading">Cargando…</p>}
      {error && <p className="alert">{error.message}</p>}
      {data && (
        <div className="list">
          {data.map((c) => (
            <CategoryRow
              key={`${c.id}-${c.name}-${c.sortOrder}-${c.active}`}
              cat={c}
              onChanged={(t) => {
                reload();
                toast(t);
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}
