import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container page-head page-body">
      <h1 className="t-title1">Esta página no existe.</h1>
      <p>Puede que el link esté mal o que la hayamos movido.</p>
      <div className="btn-row" style={{ marginTop: 'var(--s-xl)' }}>
        <Link to="/" className="btn">
          Ir al inicio
        </Link>
        <Link to="/equipos" className="btn btn--outline">
          Ver equipos
        </Link>
      </div>
    </div>
  );
}
