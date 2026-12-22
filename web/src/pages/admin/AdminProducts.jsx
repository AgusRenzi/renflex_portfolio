import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { categoryIcon, conditionLabel, specsLine, usd } from '../../lib/format.js';
import { useFetch } from '../../lib/useFetch.js';
import { DeviceIcon } from '../../components/Icons.jsx';
import { Sheet } from '../../components/ui.jsx';
import { DeviceFields } from './DeviceFields.jsx';
import { PhotoDrop } from './PhotoDrop.jsx';

const blank = { name: '', categoryId: '', condition: 'USED', capacity: '', color: '', batteryHealth: '', priceUsd: '', imageUrl: '', note: '', featured: false, active: true, supplierId: '', costUsd: '', fromSupplier: false };

const toForm = (p) => ({
  ...blank,
  ...p,
  capacity: p.capacity ?? '',
  color: p.color ?? '',
  batteryHealth: p.batteryHealth ?? '',
  imageUrl: p.imageUrl ?? '',
  note: p.note ?? '',
  categoryId: String(p.categoryId),
  supplierId: p.supplierId ? String(p.supplierId) : '',
  costUsd: p.costUsd ?? '',
  priceUsd: String(p.priceUsd),
});

const toBody = (f) => ({
  name: f.name,
  categoryId: Number(f.categoryId) || 0,
  condition: f.condition,
  capacity: f.capacity || null,
  color: f.color || null,
  batteryHealth: f.condition === 'USED' && f.batteryHealth !== '' ? Number(f.batteryHealth) : null,
  priceUsd: Number(f.priceUsd),
  imageUrl: f.imageUrl || null,
  note: f.note || null,
  featured: f.featured,
  active: f.active,
  supplierId: f.supplierId ? Number(f.supplierId) : null,
  costUsd: f.costUsd === '' ? null : Number(f.costUsd),
  fromSupplier: f.fromSupplier,
});

const FILTERS = [
  ['all', 'Todos'],
  ['stock', 'En stock'],
  ['out', 'Sin stock'],
  ['featured', 'Destacados'],
  ['off', 'No publicados'],
];

function matches(p, filter, q) {
  if (filter === 'stock' && !(p.active && p.stock > 0)) return false;
  if (filter === 'out' && !(p.active && p.stock <= 0)) return false;
  if (filter === 'featured' && !(p.active && p.featured)) return false;
  if (filter === 'off' && p.active) return false;
  // Todos: lo publicado y lo que está en la mano aunque no esté publicado (ej. un canje)
  if (filter === 'all' && !p.active && p.stock <= 0) return false;
  if (!q) return true;
  const hay = [p.name, p.capacity, p.color, p.note, p.category?.name].filter(Boolean).join(' ').toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((w) => hay.includes(w));
}

function ProductEditor({ initial, categories, suppliers, onSave, onClose, onDeactivate, onReactivate, onDelete }) {
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const isNew = !initial.id;

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setMsg('');
    try {
      await onSave(toBody(f));
    } catch (err) {
      setErrors(err.fields ?? {});
      setMsg(err.message);
      setSaving(false);
    }
  };

  const field = (k, label, props = {}, className = 'field') => (
    <div className={className}>
      <label htmlFor={`p-${k}`}>{label}</label>
      <input id={`p-${k}`} className="input" value={f[k]} onChange={set(k)} aria-invalid={errors[k] ? 'true' : undefined} {...props} />
      {errors[k] && <span className="error">{errors[k]}</span>}
    </div>
  );

  return (
    <Sheet title={isNew ? 'Nuevo producto' : f.name || 'Producto'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {msg && (
          <p className="alert" role="alert">
            {msg}
          </p>
        )}
        <div className="form-grid">
          <div className="field">
            <label htmlFor="p-condition">Estado</label>
            <select id="p-condition" className="input" value={f.condition} onChange={set('condition')}>
              <option value="USED">Usado</option>
              <option value="NEW">Nuevo</option>
            </select>
          </div>
          <DeviceFields id="p" categories={categories} value={f} onChange={(patch) => setF((x) => ({ ...x, ...patch }))} errors={errors} />
          {field('priceUsd', 'Precio de venta (USD)', { type: 'number', inputMode: 'numeric', min: 0, required: true })}
          <div className="field">
            <span className="t-callout" style={{ fontWeight: 600 }}>
              Stock
            </span>
            <span className="input" style={{ background: 'var(--parchment)' }}>
              {f.fromSupplier ? 'Disponible (lo tiene el proveedor)' : `${isNew ? 0 : initial.stock} unidad${!isNew && initial.stock === 1 ? '' : 'es'}`}
            </span>
            <span className="hint">
              Se mueve con <Link to="/admin/compras">Compras</Link> y <Link to="/admin">Ventas</Link>.
            </span>
          </div>
          {f.condition === 'USED' && field('batteryHealth', 'Batería (%)', { type: 'number', inputMode: 'numeric', min: 0, max: 100 })}
          {field('note', 'Nota (opcional)', { placeholder: 'Sellado · Garantía Apple hasta…', maxLength: 80 }, f.condition === 'USED' ? 'field' : 'field full')}
          <PhotoDrop value={f.imageUrl} onChange={(imageUrl) => setF((x) => ({ ...x, imageUrl }))} error={errors.imageUrl} />
        </div>
        <div className="line-item" style={{ marginBottom: 'var(--s-base)' }}>
          <strong className="t-callout">Solo para ustedes (no se ve en la web)</strong>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="p-supplier">Proveedor</label>
              <select id="p-supplier" className="input" value={f.supplierId} onChange={set('supplierId')}>
                <option value="">Propio / sin proveedor</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            {field('costUsd', 'Precio de costo (USD)', { type: 'number', inputMode: 'numeric', min: 0 })}
          </div>
          <label className="check">
            <input type="checkbox" checked={f.fromSupplier} onChange={set('fromSupplier')} /> Lo tiene el proveedor (lo compramos al venderlo)
          </label>
          <span className="hint">Así se muestra &quot;Disponible&quot; en la web sin necesidad de stock, y se vende con &quot;Venta por proveedor&quot;.</span>
        </div>
        <label className="check">
          <input type="checkbox" checked={f.featured} onChange={set('featured')} /> Destacado en el inicio
        </label>
        <p className="hint" style={{ marginTop: 0 }}>
          Sin stock se sigue mostrando como &quot;Sin stock: te lo conseguimos&quot;. Para ocultarlo, dalo de baja.{isNew && ' Después de crearlo, cargá una compra para sumarle stock y costo.'}
        </p>
        <div className="btn-row" style={{ marginTop: 'var(--s-lg)' }}>
          <button className="btn" disabled={saving}>
            {saving ? 'Guardando…' : isNew ? 'Crear producto' : 'Guardar cambios'}
          </button>
          {!isNew && initial.active && (
            <button type="button" className="btn btn--plain" onClick={onDeactivate}>
              Sacar de la web
            </button>
          )}
          {!isNew && !initial.active && (
            <button type="button" className="btn btn--plain" onClick={onReactivate}>
              Publicar en la web
            </button>
          )}
          {!isNew && (
            <button type="button" className="btn btn--danger-ghost" onClick={onDelete}>
              Eliminar
            </button>
          )}
        </div>
      </form>
    </Sheet>
  );
}

export default function AdminProducts({ embedded = false }) {
  const { call, confirm, toast } = useOutletContext();
  const { data, error, loading, reload } = useFetch(() => call('/admin/products?includeInactive=true'), [call]);
  const categories = useFetch(() => call('/admin/categories'), [call]);
  const suppliers = useFetch(() => call('/admin/suppliers'), [call]);
  const [editing, setEditing] = useState(null); // null | 'new' | producto
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');

  const list = useMemo(() => (data ?? []).filter((p) => matches(p, filter, q.trim())), [data, filter, q]);
  const counts = useMemo(() => {
    const active = (data ?? []).filter((p) => p.active);
    return { active: active.length, stock: active.filter((p) => p.stock > 0).length, units: active.reduce((n, p) => n + p.stock, 0) };
  }, [data]);

  const close = () => setEditing(null);
  const done = (text) => {
    close();
    reload();
    toast(text);
  };

  const save = async (body) => {
    if (editing === 'new') {
      await call('/admin/products', { method: 'POST', body });
      done('Producto creado');
    } else {
      await call(`/admin/products/${editing.id}`, { method: 'PATCH', body });
      done('Cambios guardados');
    }
  };

  const deactivate = async (p) => {
    const ok = await confirm({ title: `¿Sacar ${p.name} de la web?`, message: 'Deja de verse en la web. Lo podés volver a publicar cuando quieras.', confirmLabel: 'Sacar de la web', danger: true });
    if (!ok) return;
    await call(`/admin/products/${p.id}`, { method: 'DELETE' });
    done('Producto sacado de la web');
  };
  const reactivate = async (p) => {
    await call(`/admin/products/${p.id}`, { method: 'PATCH', body: { active: true } });
    done('Producto publicado en la web');
  };
  const remove = async (p) => {
    const ok = await confirm({
      title: `¿Eliminar ${p.name}?`,
      message: 'Se borra para siempre. Las consultas que lo nombran se conservan. Si solo querés ocultarlo, sacalo de la web.',
      confirmLabel: 'Eliminar',
      danger: true,
    });
    if (!ok) return;
    await call(`/admin/products/${p.id}/permanent`, { method: 'DELETE' });
    done('Producto eliminado');
  };
  const safe = (fn) => async () => {
    try {
      await fn();
    } catch (e) {
      toast(e.message);
    }
  };

  return (
    <>
      {!embedded && (
        <div className="admin-top">
          <h2 className="t-title3">Productos</h2>
        </div>
      )}
      <div className="toolbar">
        <label htmlFor="search" className="sr-only">
          Buscar producto
        </label>
        <input id="search" className="input input--search" type="search" placeholder="Buscar: modelo, color, nota…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="btn" onClick={() => setEditing('new')}>
          Nuevo producto
        </button>
      </div>
      <div role="group" aria-label="Filtrar productos" className="chips">
        {FILTERS.map(([v, l]) => (
          <button key={v} type="button" className="chip" aria-pressed={filter === v} onClick={() => setFilter(v)}>
            {l}
          </button>
        ))}
      </div>
      {data && (
        <p className="muted t-caption" style={{ margin: '0 0 var(--s-md)' }}>
          {counts.active} activos · {counts.stock} con stock · {counts.units} unidades
        </p>
      )}

      {loading && <p className="loading">Cargando…</p>}
      {error && <p className="alert">{error.message}</p>}
      {data && !list.length && (
        <div className="list empty">
          <strong>Nada por acá.</strong>
          <p>{q ? 'Probá con otra búsqueda.' : 'No hay productos con este filtro.'}</p>
        </div>
      )}
      {list.length > 0 && (
        <div className="list">
          {list.map((p) => (
            <button key={p.id} type="button" className={`row${p.active ? '' : ' is-off'}`} onClick={() => setEditing(p)} aria-label={`Editar ${p.name}, ${usd(p.priceUsd)}`}>
              {p.imageUrl ? (
                <img className="row-thumb" src={p.imageUrl} alt="" loading="lazy" />
              ) : (
                <span className="row-thumb" aria-hidden="true">
                  <DeviceIcon category={categoryIcon(p)} />
                </span>
              )}
              <span className="row-main">
                <strong>{p.name}</strong>
                <span>{specsLine(p)}</span>
                <span className="tags">
                  <span className="tag">{p.category?.name}</span>
                  <span className={`tag${p.condition === 'NEW' ? ' tag--green' : ''}`}>{conditionLabel(p.condition)}</span>
                  {p.featured && p.active && <span className="tag tag--green">Destacado</span>}
                  {p.supplier && <span className="tag">{p.supplier.name}</span>}
                  {p.fromSupplier && <span className="tag tag--green">Lo tiene el proveedor</span>}
                  {p.note && <span className="tag">{p.note}</span>}
                  {!p.active && <span className="tag tag--off">No publicado</span>}
                </span>
              </span>
              <span className="row-side">
                <strong>{usd(p.priceUsd)}</strong>
                {p.fromSupplier ? <span>Disponible</span> : p.stock > 0 ? <span>Stock {p.stock}</span> : <span className="tag tag--warn">Sin stock</span>}
                {p.costUsd != null && <span style={{ display: 'block' }}>costo {usd(p.costUsd)}</span>}
              </span>
            </button>
          ))}
        </div>
      )}

      {editing && (
        <ProductEditor
          key={editing === 'new' ? 'new' : editing.id}
          initial={editing === 'new' ? blank : toForm(editing)}
          categories={categories.data ?? []}
          suppliers={suppliers.data ?? []}
          onSave={save}
          onClose={close}
          onDeactivate={safe(() => deactivate(editing))}
          onReactivate={safe(() => reactivate(editing))}
          onDelete={safe(() => remove(editing))}
        />
      )}
    </>
  );
}
