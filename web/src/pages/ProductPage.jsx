import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { business } from '../config.js';
import { api } from '../lib/api.js';
import { conditionLabel, productMessage, usd, whatsappUrl } from '../lib/format.js';
import { useFetch } from '../lib/useFetch.js';
import { useTitle } from '../lib/title.js';
import { askForItMessage, ProductPhoto, stockText } from '../components/ProductCard.jsx';
import { ContactForm } from '../components/ContactForm.jsx';
import { WhatsAppIcon } from '../components/Icons.jsx';

export default function ProductPage() {
  const { id } = useParams();
  const { data: p, error, loading } = useFetch(() => api.product(id), [id]);
  useTitle(p ? [p.name, p.capacity].filter(Boolean).join(' ') : error ? 'Equipo no encontrado' : null);
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  if (loading) return <p className="container loading">Cargando…</p>;
  if (error)
    return (
      <div className="container page-head page-body">
        <h1 className="t-title1">Ese equipo ya no está.</h1>
        <p>Puede que se haya vendido. Fijate lo que hay hoy o escribinos y te conseguimos uno.</p>
        <div className="btn-row" style={{ marginTop: 'var(--s-xl)' }}>
          <Link to="/equipos" className="btn">
            Ver equipos
          </Link>
        </div>
      </div>
    );

  const out = p.stock <= 0;

  const reserve = async (contact) => {
    setSending(true);
    setErrors({});
    setFormError('');
    try {
      const { message } = await api.createInquiry({ type: 'BUY', ...contact, productId: p.id });
      window.location.href = whatsappUrl(message);
    } catch (e) {
      setErrors(e.fields ?? {});
      setFormError(e.message);
      setSending(false);
    }
  };

  const details = [
    ['Estado', conditionLabel(p.condition)],
    ['Capacidad', p.capacity],
    ['Color', p.color],
    p.condition === 'USED' && p.batteryHealth != null && ['Batería', `${p.batteryHealth} %`],
    ['Garantía', p.condition === 'NEW' ? 'Oficial de la marca' : `${business.warrantyUsedMonths} meses por escrito`],
    ['Disponibilidad', stockText(p.stock, p.stockLabel)],
  ].filter((d) => d && d[1]);

  return (
    <div className="container page-head page-body">
      <Link to={`/equipos?categoria=${p.category.slug}`} className="back">
        {p.category.name}
      </Link>
      <div className="product-page">
        <ProductPhoto product={p} eager />
        <div>
          <h1 className="t-title1">{p.name}</h1>
          {p.note && (
            <p className="t-headline accent" style={{ margin: 'var(--s-sm) 0 0' }}>
              {p.note}
            </p>
          )}
          <p className="price-big">{usd(p.priceUsd)}</p>
          {out && (
            <div className="notice notice--warn">
              <strong>Ahora no tenemos stock.</strong>
              Te lo conseguimos: dejanos tus datos o escribinos y te pasamos precio y demora.
            </div>
          )}
          <div className="btn-row">
            <a className="btn" href={whatsappUrl(out ? askForItMessage(p) : productMessage(p))} target="_blank" rel="noreferrer">
              <WhatsAppIcon width="18" height="18" /> {out ? 'Consultar precio' : 'Consultar'}
            </a>
            <Link className="btn btn--outline" to={`/cotizar?producto=${p.id}`}>
              Canjear el mío
            </Link>
          </div>
          <dl className="specs-list">
            {details.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>

          <div className="card">
            <h2 className="t-headline" style={{ marginBottom: 'var(--s-xs)' }}>
              {out ? 'Consultá el precio' : 'Lo quiero'}
            </h2>
            <p className="muted t-callout">Dejanos tus datos y seguimos por WhatsApp. Pagás cuando lo recibís.</p>
            {formError && (
              <p className="alert" role="alert">
                {formError}
              </p>
            )}
            <ContactForm onSubmit={reserve} submitting={sending} errors={errors} submitLabel="Confirmar por WhatsApp" />
          </div>
        </div>
      </div>
    </div>
  );
}
