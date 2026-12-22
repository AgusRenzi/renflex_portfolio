// Datos del negocio. Cambialos acá y se actualizan en toda la web.
export const business = {
  name: 'Renflex',
  tagline: 'Tecnología nueva y usada, con canje y entrega en mano.',
  // Formato internacional sin espacios ni "+", como lo pide wa.me
  whatsapp: '5493410000000',
  whatsappDisplay: '+54 9 341 000-0000',
  instagram: 'renflex__',
  warrantyUsedMonths: 3,
  zone: 'Rosario',
  location: 'Rosario, Santa Fe, Argentina',
  defaultMessage: 'Hola Renflex! Quería hacerles una consulta.',
};

// Sugerencia para el campo "Tu localidad" (se puede escribir cualquiera)
export const areas = ['Rosario'];

export const instagramUrl = `https://instagram.com/${business.instagram}`;

export const faqs = [
  {
    q: '¿Los equipos son originales?',
    a: 'Sí, todos. Los usados los revisamos uno por uno antes de venderlos: batería, pantalla, cámaras, Face ID y botones.',
  },
  {
    q: '¿Tienen garantía?',
    a: `Los nuevos tienen la garantía oficial de la marca. Los usados tienen ${business.warrantyUsedMonths} meses de garantía por escrito.`,
  },
  {
    q: '¿Cómo se paga?',
    a: 'En efectivo, en pesos o en dólares, o por transferencia. Pagás cuando recibís el equipo y lo revisás.',
  },
  {
    q: '¿El precio del cotizador es el final?',
    a: 'No, es aproximado. Para darte el valor final tenemos que ver tu equipo en persona: puede ser un poco más o un poco menos según cómo esté.',
  },
  {
    q: '¿Cómo funciona el canje?',
    a: 'Cotizás tu equipo en la web y elegís el que querés. Al entregarlo revisamos el tuyo, confirmamos el valor y pagás solo la diferencia.',
  },
  {
    q: '¿Y si el equipo que quiero no está?',
    a: 'Elegilo igual en el canje o escribinos: te lo conseguimos y te pasamos el precio por WhatsApp antes de cerrar nada.',
  },
];
