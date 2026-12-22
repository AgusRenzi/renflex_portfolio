import { business } from '../config.js';

export const usd = (n) => `USD ${Number(n).toLocaleString('es-AR', { maximumFractionDigits: 2 })}`;
export const ars = (n) => `$ ${Number(n).toLocaleString('es-AR', { maximumFractionDigits: 0 })}`;
export const money = (n, currency) => (currency === 'ARS' ? ars(n) : usd(n));
export const dateShort = (d) => new Date(d).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' });
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const monthLabel = (key) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('es-AR', { month: 'short', year: '2-digit' }).replace('.', '');
};

export const CONDITIONS = [
  { value: 'NEW', label: 'Nuevo' },
  { value: 'USED', label: 'Usado' },
];
export const conditionLabel = (v) => (v === 'NEW' ? 'Nuevo' : 'Usado');

export const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

// Ícono genérico según la categoría (slug)
export const categoryIcon = (p) => p?.category?.slug?.toUpperCase();

export const productLabel = (p) => [p.name, p.capacity, p.color].filter(Boolean).join(' ');

// "256 GB · Plata · Usado, batería 92 %" (o "Nuevo")
export const specsLine = (p) =>
  [
    p.capacity,
    p.color,
    p.condition === 'NEW' ? 'Nuevo' : p.batteryHealth != null ? `Usado, batería ${p.batteryHealth} %` : 'Usado',
  ]
    .filter(Boolean)
    .join(' · ');

export const whatsappUrl = (text = business.defaultMessage, phone = business.whatsapp) =>
  `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;

export const productMessage = (p) => `Hola! Me interesa el ${productLabel(p)} (${usd(p.priceUsd)}). ¿Sigue disponible?`;

// "341 000-0000" → "5493410000000" para abrir el chat desde el panel
export function phoneToWhatsapp(phone) {
  let d = phone.replace(/\D/g, '');
  if (d.startsWith('54')) d = d.slice(2);
  if (d.startsWith('9')) d = d.slice(1);
  if (d.startsWith('0')) d = d.slice(1);
  d = d.replace(/^(\d{2,4})15/, '$1');
  return `549${d}`;
}
