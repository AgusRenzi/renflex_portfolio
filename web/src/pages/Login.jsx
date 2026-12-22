import { useState } from 'react';
import { useFocusFirstError } from '../lib/focusError.js';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { areas } from '../config.js';
import { useAuth } from '../lib/auth.jsx';

/** /ingresar y /registro: el mismo formulario con dos modos. */
export default function Login({ mode = 'login' }) {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('volver') || '/mi-cuenta';
  const isRegister = mode === 'register';
  const [f, setF] = useState({ name: '', email: '', password: '', phone: '', town: '' });
  const [errors, setErrors] = useState({});
  useFocusFirstError(errors, ['name', 'email', 'password', 'phone', 'town'], 'a-');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  if (user) return <Navigate to={user.role === 'ADMIN' && next === '/mi-cuenta' ? '/admin' : next} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setMsg('');
    try {
      const u = isRegister ? await register(f) : await login(f.email, f.password);
      navigate(u.role === 'ADMIN' && next === '/mi-cuenta' ? '/admin' : next, { replace: true });
    } catch (err) {
      setErrors(err.fields ?? {});
      setMsg(err.message);
      setBusy(false);
    }
  };

  const field = (k, label, props = {}) => (
    <div className="field">
      <label htmlFor={`a-${k}`}>{label}</label>
      <input
        id={`a-${k}`}
        className="input"
        value={f[k]}
        onChange={set(k)}
        aria-invalid={errors[k] ? 'true' : undefined}
        aria-describedby={errors[k] ? `a-${k}-error` : undefined}
        {...props}
      />
      {errors[k] && (
        <span id={`a-${k}-error`} className="error">
          {errors[k]}
        </span>
      )}
    </div>
  );

  return (
    <div className="container page-head page-body" style={{ maxWidth: 440 }}>
      <h1 className="t-title1">{isRegister ? 'Creá tu cuenta.' : 'Ingresá.'}</h1>
      <p>{isRegister ? 'Guardá tus cotizaciones y compras, y no vuelvas a escribir tus datos.' : 'Con tu cuenta ves tus cotizaciones y compras.'}</p>
      <form className="card" style={{ marginTop: 'var(--s-xl)' }} onSubmit={submit} noValidate>
        {msg && !Object.keys(errors).length && (
          <p className="alert" role="alert">
            {msg}
          </p>
        )}
        {isRegister && field('name', 'Tu nombre', { autoComplete: 'name', required: true })}
        {field('email', 'Email', { type: 'email', autoComplete: 'email', inputMode: 'email', required: true })}
        {field('password', 'Contraseña', { type: 'password', autoComplete: isRegister ? 'new-password' : 'current-password', required: true, minLength: isRegister ? 8 : undefined })}
        {isRegister && (
          <>
            <p className="hint" style={{ marginTop: 'calc(var(--s-sm) * -1)' }}>
              Mínimo 8 caracteres.
            </p>
            {field('phone', 'Teléfono (opcional)', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '341 555 1234' })}
            {field('town', 'Localidad (opcional)', { list: 'a-town-list', autoComplete: 'address-level2' })}
            <datalist id="a-town-list">
              {areas.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
          </>
        )}
        <button className="btn btn--block" disabled={busy}>
          {busy ? 'Un momento…' : isRegister ? 'Crear cuenta' : 'Ingresar'}
        </button>
      </form>
      <p className="t-callout" style={{ marginTop: 'var(--s-lg)', textAlign: 'center' }}>
        {isRegister ? (
          <>
            ¿Ya tenés cuenta? <Link to={`/ingresar${params.toString() ? `?${params}` : ''}`}>Ingresá</Link>
          </>
        ) : (
          <>
            ¿No tenés cuenta? <Link to={`/registro${params.toString() ? `?${params}` : ''}`}>Creala gratis</Link>
          </>
        )}
      </p>
    </div>
  );
}
