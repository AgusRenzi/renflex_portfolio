// Entrada de los elementos con [data-reveal] cuando aparecen en pantalla.
// Se ocultan solo si este script corrió (clase .js en <html>), así que
// sin JavaScript todo se ve igual.
export function startReveal() {
  const root = document.documentElement;
  root.classList.add('js');
  if (!('IntersectionObserver' in window)) {
    root.classList.remove('js');
    return () => {};
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );

  const scan = () => document.querySelectorAll('[data-reveal]:not(.is-in)').forEach((el) => io.observe(el));
  scan();

  // Si se scrollea muy rápido (o se salta a un ancla) un elemento puede
  // pasar de largo sin "intersectar": todo lo que ya quedó arriba se muestra.
  let ticking = false;
  const sweep = () => {
    ticking = false;
    const limit = window.innerHeight;
    document.querySelectorAll('[data-reveal]:not(.is-in)').forEach((el) => {
      if (el.getBoundingClientRect().top < limit) {
        el.classList.add('is-in');
        io.unobserve(el);
      }
    });
  };
  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(sweep);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  // La SPA agrega nodos al navegar o al llegar datos de la API
  const mo = new MutationObserver(scan);
  mo.observe(document.body, { childList: true, subtree: true });

  return () => {
    io.disconnect();
    mo.disconnect();
    window.removeEventListener('scroll', onScroll);
  };
}
