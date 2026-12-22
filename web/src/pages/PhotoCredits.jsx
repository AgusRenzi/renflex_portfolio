import { PHOTO_CREDITS } from '../lib/modelPhotos.js';

// Las fotos ilustrativas son de Wikimedia Commons: sus licencias piden nombrar al autor
export default function PhotoCredits() {
  return (
    <div className="container page-head page-body">
      <h1 className="t-title1">Créditos de fotos.</h1>
      <p>
        Las fotos marcadas como “Foto ilustrativa” muestran el modelo, no la unidad que te entregamos. Son de Wikimedia Commons y se usan
        con sus licencias libres.
      </p>
      <ul className="credits">
        {Object.entries(PHOTO_CREDITS).map(([key, [author, license, url]]) => (
          <li key={key}>
            <a href={url} target="_blank" rel="noreferrer">
              {key.replace(/-/g, ' ')}
            </a>{' '}
            · {author} · {license}
          </li>
        ))}
      </ul>
    </div>
  );
}
