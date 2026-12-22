import { useState } from 'react';
import { areas, business } from '../config.js';
import { useAuth } from '../lib/auth.jsx';
import { useFocusFirstError } from '../lib/focusError.js';

/**
 * Nombre, teléfono y localidad. Llama a onSubmit({ name, phone, town }).
 * `errors` son los errores por campo que devolvió la API.
 */
export function ContactForm({ onSubmit, submitting, errors = {}, submitLabel, children }) {
  const { user } = useAuth();
  // Si tiene cuenta, sus datos ya vienen cargados
  const [form, setForm] = useState({ name: user?.name ?? '', phone: user?.phone ?? '', town: user?.town ?? business.zone });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  useFocusFirstError(errors, ['name', 'phone', 'town'], 'c-');

  const handle = (e) => {
    e.preventDefault();
    onSubmit({ name: form.name.trim(), phone: form.phone.trim(), town: form.town.trim() });
  };

  const err = (k) =>
    errors[k] && (
      <span id={`${k}-error`} className="error">
        {errors[k]}
      </span>
    );
  const aria = (k) => ({ 'aria-invalid': errors[k] ? 'true' : undefined, 'aria-describedby': errors[k] ? `${k}-error` : undefined });

  return (
    <form onSubmit={handle} noValidate>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="c-name">Tu nombre</label>
          <input id="c-name" className="input" autoComplete="name" required value={form.name} onChange={set('name')} {...aria('name')} />
          {err('name')}
        </div>
        <div className="field">
          <label htmlFor="c-phone">Tu teléfono</label>
          <input
            id="c-phone"
            className="input"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="341 555 1234"
            required
            value={form.phone}
            onChange={set('phone')}
            {...aria('phone')}
          />
          {err('phone')}
        </div>
        <div className="field full">
          <label htmlFor="c-town">Tu localidad</label>
          <input
            id="c-town"
            className="input"
            list="c-town-list"
            autoComplete="address-level2"
            placeholder="Rosario"
            required
            value={form.town}
            onChange={set('town')}
            {...aria('town')}
          />
          <datalist id="c-town-list">
            {areas.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
          {err('town')}
        </div>
      </div>
      {children}
      <button type="submit" className="btn btn--block" disabled={submitting}>
        {submitting ? 'Guardando…' : submitLabel}
      </button>
    </form>
  );
}
