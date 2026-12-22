import { Link } from 'react-router-dom';
import { business, faqs } from '../config.js';
import { api } from '../lib/api.js';
import { useFetch } from '../lib/useFetch.js';
import { CanjeLive } from '../components/CanjeLive.jsx';
import { HeroScene } from '../components/HeroScene.jsx';
import { ProductShelf } from '../components/ProductShelf.jsx';

const facts = [
  ['En mano', 'Nos vemos en persona. Sin envíos ni intermediarios.'],
  ['Al recibir', 'Pagás cuando lo tenés y lo revisaste: efectivo o transferencia.'],
  [`${business.warrantyUsedMonths} meses`, 'De garantía por escrito en todos los usados.'],
  ['Originales', 'Revisamos batería, pantalla, cámaras y Face ID uno por uno.'],
];


export default function Home() {
  const products = useFetch(() => api.products());
  // Lo más nuevo primero: ordena por precio, de mayor a menor
  const featured = (products.data ?? []).filter((p) => p.featured).sort((a, b) => b.priceUsd - a.priceUsd);

  return (
    <>
      <section className="hero hero--scene band-dark" aria-labelledby="hero-title">
        <div className="container">
          <h1 id="hero-title" className="hero-title">
            <span>Vos evolucionás,</span> <span className="accent sheen">tu equipo también.</span>
          </h1>
          <p className="lead">iPhone, Mac, iPad y PlayStation, nuevos y usados. Tu equipo como parte de pago y entrega en mano en {business.zone}.</p>
        </div>
        <HeroScene />
        <div className="container">
          <div className="btn-row center hero-ctas">
            <Link to="/cotizar" className="btn">
              Cotizar mi equipo
            </Link>
            <Link to="/equipos" className="btn btn--outline">
              Ver equipos
            </Link>
          </div>
        </div>
      </section>

      <div className="shelves">
        {products.loading && <p className="loading container">Cargando equipos…</p>}
        {products.error && <p className="alert container">{products.error.message}</p>}
        <ProductShelf id="nuevos" title="Nuevos." subtitle="Sellados, con garantía oficial." products={featured.filter((p) => p.condition === 'NEW')} />
        <ProductShelf id="usados" title="Usados." subtitle="Revisados uno por uno, con la batería a la vista." products={featured.filter((p) => p.condition === 'USED')} />
        <p className="container shelves-more">
          <Link to="/equipos" className="link-more">
            Ver todo lo que hay en stock
          </Link>
          <br />
          <Link to="/equipos?vista=todos" className="link-more">
            ¿Buscás otro modelo? Consultá el precio
          </Link>
        </p>
      </div>

      <section className="band band-parchment" aria-label="Por qué Renflex">
        <div className="container">
          <ul className="facts">
            {facts.map(([t, d], i) => (
              <li key={t} data-reveal style={{ '--i': i }}>
                <strong>{t}</strong>
                <span>{d}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band band-dark" id="canje" aria-labelledby="canje-title">
        <div className="container">
          <div className="band-head">
            <h2 id="canje-title" className="t-title1">
              Tu equipo, a cuenta.
            </h2>
            <p>Elegí el tuyo y el que querés, esté o no en stock. La línea del medio es lo que pagás.</p>
          </div>
          <CanjeLive products={products.data} />
        </div>
      </section>

      <section className="band band-parchment" id="preguntas" aria-labelledby="faq-title">
        <div className="container">
          <div className="band-head">
            <h2 id="faq-title" className="t-title1">
              Preguntas frecuentes.
            </h2>
          </div>
          <div className="faq">
            {faqs.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
