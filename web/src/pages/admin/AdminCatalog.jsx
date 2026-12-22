import { useSearchParams } from 'react-router-dom';
import AdminProducts from './AdminProducts.jsx';
import AdminCategories from './AdminCategories.jsx';

// Productos y categorías en una sola pantalla, con dos pestañas
export default function AdminCatalog() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('vista') === 'categorias' ? 'categorias' : 'productos';
  return (
    <>
      <div className="admin-top">
        <h2 className="t-title3">Productos y categorías</h2>
        <div className="seg-mini" role="group" aria-label="Qué ver">
          <button type="button" aria-pressed={tab === 'productos'} onClick={() => setParams({}, { replace: true })}>
            Productos
          </button>
          <button type="button" aria-pressed={tab === 'categorias'} onClick={() => setParams({ vista: 'categorias' }, { replace: true })}>
            Categorías
          </button>
        </div>
      </div>
      {tab === 'productos' ? <AdminProducts embedded /> : <AdminCategories embedded />}
    </>
  );
}
