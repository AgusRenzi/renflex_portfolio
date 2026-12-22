import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Diálogo centrado, toast y hoja inferior: reemplazan alert() y confirm().

function useEscape(onClose) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
}

function Dialog({ title, message, confirmLabel, cancelLabel, danger, onResult }) {
  const okRef = useRef(null);
  const cancel = useCallback(() => onResult(false), [onResult]);
  useEscape(cancel);
  useEffect(() => okRef.current?.focus(), []);
  return createPortal(
    <div className="dialog-backdrop" onClick={(e) => e.target === e.currentTarget && cancel()}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" aria-describedby="dlg-msg">
        <h2 id="dlg-title">{title}</h2>
        {message && <p id="dlg-msg">{message}</p>}
        <div className="actions">
          {cancelLabel && (
            <button type="button" onClick={cancel}>
              {cancelLabel}
            </button>
          )}
          <button type="button" ref={okRef} className={danger ? 'is-danger' : 'is-strong'} onClick={() => onResult(true)}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** const [confirm, dialog] = useConfirm(); if (await confirm({...})) … ; render {dialog} */
export function useConfirm() {
  const [state, setState] = useState(null);
  const confirm = useCallback(
    (opts) =>
      new Promise((resolve) => {
        setState({ confirmLabel: 'Aceptar', cancelLabel: 'Cancelar', ...opts, resolve });
      }),
    [],
  );
  const dialog = state && (
    <Dialog
      {...state}
      onResult={(ok) => {
        state.resolve(ok);
        setState(null);
      }}
    />
  );
  return [confirm, dialog];
}

function ChoiceDialog({ title, message, options, cancelLabel, onResult }) {
  const firstRef = useRef(null);
  const cancel = useCallback(() => onResult(null), [onResult]);
  useEscape(cancel);
  useEffect(() => firstRef.current?.focus(), []);
  return createPortal(
    <div className="dialog-backdrop" onClick={(e) => e.target === e.currentTarget && cancel()}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" aria-describedby="dlg-msg">
        <h2 id="dlg-title">{title}</h2>
        {message && <p id="dlg-msg">{message}</p>}
        <div className="actions actions--stack">
          {options.map((o, i) => (
            <button key={o.label} type="button" ref={i === 0 ? firstRef : undefined} className={o.strong ? 'is-strong' : undefined} onClick={() => onResult(o.value)}>
              {o.label}
              {o.hint && <span className="choice-hint">{o.hint}</span>}
            </button>
          ))}
          {cancelLabel && (
            <button type="button" onClick={cancel}>
              {cancelLabel}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Como useConfirm, pero con varias opciones: const v = await choose({ title, options: [{ value, label, hint }] }) (null = cancelar) */
export function useChoice() {
  const [state, setState] = useState(null);
  const choose = useCallback((opts) => new Promise((resolve) => setState({ cancelLabel: 'Volver', ...opts, resolve })), []);
  const dialog = state && (
    <ChoiceDialog
      {...state}
      onResult={(v) => {
        state.resolve(v);
        setState(null);
      }}
    />
  );
  return [choose, dialog];
}

/** const [toast, toastEl] = useToast(); toast('Guardado'); render {toastEl} */
export function useToast() {
  const [msg, setMsg] = useState(null);
  const timer = useRef();
  const toast = useCallback((text) => {
    clearTimeout(timer.current);
    setMsg(text);
    timer.current = setTimeout(() => setMsg(null), 2600);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const el =
    msg &&
    createPortal(
      <div className="toast" role="status">
        {msg}
      </div>,
      document.body,
    );
  return [toast, el];
}

/** Hoja: sube desde abajo en el celular, centrada en pantallas grandes. */
export function Sheet({ title, onClose, children }) {
  const ref = useRef(null);
  useEscape(onClose);
  useEffect(() => {
    const prev = document.activeElement;
    // foco en la hoja (no en un campo: en el celular abriría el teclado)
    ref.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, []);
  return createPortal(
    <div className="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" ref={ref} tabIndex={-1}>
        <div className="sheet-head">
          <h2 id="sheet-title">{title}</h2>
          <button type="button" className="btn btn--plain btn--sm" onClick={onClose}>
            Cerrar
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
