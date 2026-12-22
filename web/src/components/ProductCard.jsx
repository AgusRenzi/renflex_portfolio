import { Link } from 'react-router-dom';
import { categoryIcon, productLabel, productMessage, specsLine, usd, whatsappUrl } from '../lib/format.js';
import { DeviceIcon, WhatsAppIcon } from './Icons.jsx';

// `illustrative`: foto genérica del modelo, no de la unidad; va atenuada y marcada
export function ProductPhoto({ product, eager = false, illustrative = false }) {
  return (
    <div className={`photo${illustrative && product.imageUrl ? ' photo--generic' : ''}`}>
      {product.imageUrl && illustrative && <span className="photo-note">Foto ilustrativa</span>}
      {product.imageUrl ? (
        <img src={product.imageUrl} alt={illustrative ? `${product.name}, foto ilustrativa` : `${product.name} ${product.color ?? ''}`.trim()} loading={eager ? 'eager' : 'lazy'} width="296" height="370" />
      ) : (
        <div className="placeholder" role="img" aria-label={`${product.category?.name ?? 'Producto'}, sin foto`}>
          <DeviceIcon category={categoryIcon(product)} />
        </div>
      )}
    </div>
  );
}

export function stockText(stock, label) {
  if (label) return label;
  if (stock <= 0) return 'Por encargo: te lo conseguimos';
  if (stock === 1) return 'Última unidad';
  return `${stock} disponibles`;
}

export const askForItMessage = (p) => `Hola! Vi el ${productLabel(p)} en la web. ¿Qué precio tiene? ¿Me lo pueden conseguir?`;

export function ProductCard({ product, index = 0 }) {
  const out = product.stock <= 0;
  return (
    <article className="card product" data-reveal style={{ '--i': index % 4 }}>
      <ProductPhoto product={product} />
      <h3>
        <Link to={`/equipos/${product.id}`}>{product.name}</Link>
      </h3>
      <p className="specs">{specsLine(product)}</p>
      {product.note && <p className="note">{product.note}</p>}
      <p className="price">{usd(product.priceUsd)}</p>
      <p className={`stock-line${out ? ' out' : ''}`}>{stockText(product.stock, product.stockLabel)}</p>
      <div className="product-actions">
        <a
          className="btn btn--sm"
          href={whatsappUrl(out ? askForItMessage(product) : productMessage(product))}
          target="_blank"
          rel="noreferrer"
          aria-label={`${out ? 'Consultar precio de' : 'Consultar por'} ${product.name} por WhatsApp`}
        >
          <WhatsAppIcon width="16" height="16" /> {out ? 'Consultar precio' : 'Consultar'}
        </a>
        <Link className="btn btn--ghost btn--sm" to={`/cotizar?producto=${product.id}`} aria-label={`Canjear mi equipo por ${product.name}`}>
          Canjear el mío
        </Link>
      </div>
    </article>
  );
}
