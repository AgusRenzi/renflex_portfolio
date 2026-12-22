import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { business, instagramUrl } from '../config.js';
import { whatsappUrl } from '../lib/format.js';
import { startReveal } from '../lib/reveal.js';
import { useAuth } from '../lib/auth.jsx';
import { titleFor, useTitle } from '../lib/title.js';
import { Logo, MenuIcon, WhatsAppIcon } from './Icons.jsx';

const links = [
  { to: '/equipos', label: 'Equipos' },
  { to: '/#canje', label: 'Canje' },
  { to: '/#preguntas', label: 'Preguntas' },
];

export function Layout() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const { pathname, hash } = useLocation();
  useTitle(titleFor(pathname));
  const isQuote = pathname === '/cotizar';
  const isAdmin = pathname.startsWith('/admin');

  useEffect(() => startReveal(), []);
  useEffect(() => setOpen(false), [pathname, hash]);

  // Al navegar, arrancar arriba (o en el ancla, si la hay)
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);

  return (
    <>
      <a href="#main" className="skip-link">
        Saltar al contenido
      </a>
      <header className={`header${isAdmin ? ' header--wide' : ''}`}>
        <div className="container header-inner">
          <Link to="/" className="brand" aria-label="Renflex, ir al inicio">
            <Logo />
            <span>Renflex</span>
          </Link>
          {!isAdmin && (
            <nav id="main-nav" className={`nav${open ? ' open' : ''}`} aria-label="Principal">
              {links.map((l) =>
                l.to.includes('#') ? (
                  <Link key={l.to} to={l.to}>
                    {l.label}
                  </Link>
                ) : (
                  <NavLink key={l.to} to={l.to}>
                    {l.label}
                  </NavLink>
                ),
              )}
              <NavLink to={user ? '/mi-cuenta' : '/ingresar'}>{user ? user.name.split(' ')[0] : 'Ingresar'}</NavLink>
            </nav>
          )}
          {!isQuote && !isAdmin && (
            <Link to="/cotizar" className="btn btn--sm btn-cta">
              Cotizá tu equipo
            </Link>
          )}
          {!isAdmin && (
            <button
              type="button"
              className="icon-btn menu-btn"
              aria-expanded={open}
              aria-controls="main-nav"
              aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
              onClick={() => setOpen((o) => !o)}
              style={isQuote ? { marginLeft: 'auto' } : undefined}
            >
              <MenuIcon open={open} />
            </button>
          )}
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>

      {!isAdmin && (
        <footer className="footer">
          <div className="container">
            <div className="footer-grid">
              <div>
                <Link to="/" className="brand" aria-label="Renflex, ir al inicio">
                  <Logo />
                  <span>Renflex</span>
                </Link>
                <p style={{ margin: 0, maxWidth: '40ch' }}>
                  {business.tagline} Todo se coordina por WhatsApp.
                </p>
              </div>
              <div>
                <h2>Comprar</h2>
                <ul>
                  <li>
                    <Link to="/equipos">Equipos</Link>
                  </li>
                  <li>
                    <Link to="/cotizar">Cotizar mi equipo</Link>
                  </li>
                  <li>
                    <Link to="/#canje">Canje</Link>
                  </li>
                </ul>
              </div>
              <div>
                <h2>Contacto</h2>
                <ul>
                  <li>
                    <a href={whatsappUrl()} target="_blank" rel="noreferrer">
                      WhatsApp {business.whatsappDisplay}
                    </a>
                  </li>
                  <li>
                    <a href={instagramUrl} target="_blank" rel="noreferrer">
                      Instagram @{business.instagram}
                    </a>
                  </li>
                </ul>
              </div>
            </div>
            <p className="footer-bottom">
              {business.location} · Precios en dólares; también aceptamos pesos al cambio del día. ·{' '}
              <Link to="/creditos-fotos">Créditos de fotos</Link>
            </p>
          </div>
        </footer>
      )}

      {!isAdmin && !isQuote && (
        <a href={whatsappUrl()} target="_blank" rel="noreferrer" className="wa-fab" aria-label="Escribinos por WhatsApp">
          <WhatsAppIcon />
        </a>
      )}
    </>
  );
}
