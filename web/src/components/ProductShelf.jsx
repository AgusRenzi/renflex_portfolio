import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductPhoto } from './ProductCard.jsx';

const kicker = (p) => {
  if (p.stock <= 0) return 'Por encargo';
  if (p.condition === 'NEW') return p.note ?? 'Nuevo';
  return p.batteryHealth != null ? `Batería ${p.batteryHealth} %` : 'Usado';
};

/**
 * Estante horizontal al estilo de Apple Store: tarjetas del mismo tamaño que se
 * deslizan de costado (con el dedo, el trackpad o las flechas en la compu).
 */
export function ProductShelf({ id, title, subtitle, products }) {
  const track = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  useEffect(() => {
    const el = track.current;
    if (!el) return undefined;
    const update = () => setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [products.length]);

  if (!products.length) return null;
  const move = (dir) => {
    const el = track.current;
    const card = el.querySelector('.shelf-card');
    el.scrollBy({ left: dir * (card ? card.offsetWidth + 20 : el.clientWidth * 0.8), behavior: 'smooth' });
  };

  return (
    <section className="shelf" aria-labelledby={`${id}-title`}>
      <div className="container shelf-head">
        <h2 id={`${id}-title`} className="t-title2">
          {title} <span className="shelf-sub">{subtitle}</span>
        </h2>
        <div className="shelf-arrows" hidden={edge.start && edge.end}>
          <button type="button" className="shelf-arrow" onClick={() => move(-1)} disabled={edge.start} aria-label="Ver anteriores">
            ‹
          </button>
          <button type="button" className="shelf-arrow" onClick={() => move(1)} disabled={edge.end} aria-label="Ver más">
            ›
          </button>
        </div>
      </div>
      <ul className="shelf-track" ref={track}>
        {products.map((p, i) => (
          <li key={p.id} data-reveal style={{ '--i': i % 4 }}>
            <Link to={`/equipos/${p.id}`} className="shelf-card">
              <span className="shelf-kicker">{kicker(p)}</span>
              <strong className="shelf-name">{[p.name, p.capacity].filter(Boolean).join(' ')}</strong>
              {p.color && <span className="shelf-color">{p.color}</span>}
              <span className="shelf-price">USD {p.priceUsd.toLocaleString('es-AR')}</span>
              <ProductPhoto product={p} eager={i < 3} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
