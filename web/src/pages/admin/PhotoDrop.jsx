import { useEffect, useId, useState } from 'react';
import { uploadImage } from '../../lib/api.js';
import { compressImage } from '../../lib/compressImage.js';

// Foto del producto: arrastrarla, elegirla (en el celu abre la galería) o pegar un link
export function PhotoDrop({ value, onChange, error }) {
  const id = useId();
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');

  // Soltar la foto fuera del recuadro no tiene que abrirla en la pestaña y perder el formulario
  useEffect(() => {
    const stop = (e) => e.preventDefault();
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => {
      window.removeEventListener('dragover', stop);
      window.removeEventListener('drop', stop);
    };
  }, []);

  const upload = async (file) => {
    if (!file) return;
    setFailure('');
    if (!file.type.startsWith('image/')) {
      setFailure('Ese archivo no es una foto.');
      return;
    }
    setBusy(true);
    try {
      onChange(await uploadImage(await compressImage(file)));
    } catch (err) {
      setFailure(err.message);
    } finally {
      setBusy(false);
    }
  };

  const message = failure || error;
  return (
    <div className="field full">
      <label htmlFor={id}>Foto</label>
      <label
        className={`photo-drop${over ? ' is-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          upload(e.dataTransfer.files[0]);
        }}
      >
        <input
          id={id}
          className="photo-drop-input"
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={(e) => {
            upload(e.target.files[0]);
            e.target.value = '';
          }}
        />
        {value && <img className="photo-drop-preview" src={value} alt="Foto del producto" />}
        <span className="photo-drop-text" aria-live="polite">
          {busy ? 'Subiendo la foto…' : value ? 'Arrastrá otra o tocá para cambiarla' : 'Arrastrá la foto acá o tocá para elegirla'}
        </span>
      </label>
      {message && <span className="error">{message}</span>}
      <div className="photo-drop-row">
        {!/\/images\/\d+$/.test(value) && (
          <input
            className="input"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            inputMode="url"
            placeholder="O pegá el link de una foto"
            aria-label="Link de la foto"
            aria-invalid={error ? 'true' : undefined}
          />
        )}
        {value && (
          <button type="button" className="link-btn" onClick={() => onChange('')}>
            Quitar
          </button>
        )}
      </div>
    </div>
  );
}
