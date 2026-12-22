# Renflex · dirección visual

**Lenguaje Apple con el verde del logo como único acento.** Fondos blanco, gris claro (`--parchment`) y bloque negro; tipografía de Apple; botones píldora; nada de sombras.

**Idea:** el logo (dos píldoras separadas por una línea) es un canje. En la sección "Tu equipo, a cuenta." del inicio (`src/components/CanjeLive.jsx`), la píldora verde es tu equipo, la clara es el que te llevás y la línea del medio es lo que pagás.

## Reglas

- **Tokens:** todos los colores, tamaños, espacios y radios son variables en `:root` (`src/styles/global.css`). No se escriben valores sueltos.
- **Acento:** `--primary` (`#30D158`) para rellenar botones, con texto oscuro (`--on-primary`). Para texto y links sobre fondo claro se usa `--primary-text` (`#1A7A35`, contraste 5,6:1). Rojo, naranja y verde de estado solo marcan estados.
- **Tipografía:** SF Pro en dispositivos Apple, por el stack del sistema y **sin incluir los archivos** (la licencia no lo permite). En Windows y Android se usa Inter. Pesos 400, 600 y 700, nunca 500. Cuerpo a 17 px.
- **Sin sombras:** la profundidad sale del cambio de fondo y de líneas de 1 px (`--hairline`). El borde de 2 px se usa solo para marcar una selección.
- **Radios de la escala:** `--r-sm`, `--r-md`, `--r-lg` y `--r-xl`, más `--r-pill` para todo lo que sea una acción.
- **Diálogos propios:** nunca `alert()` ni `confirm()` del navegador. Se usan `useConfirm`, `useToast` y `Sheet` de `src/components/ui.jsx`.
- **Movimiento:** entre 150 y 240 ms con `--ease` (ease-out fuerte, `cubic-bezier(0.23, 1, 0.32, 1)`); nunca ease-in. Al presionar `scale(var(--press))` (0,97) en `--dur-press` (160 ms). Hojas con `--ease-drawer`. Toasts y cosas que se disparan seguido van con `transition` (+ `@starting-style` para entrar), no con keyframes. Hover con movimiento solo dentro de `@media (hover: hover) and (pointer: fine)`. Nada de mover hijos cambiando una variable CSS del padre: `transform` directo en el elemento. Con `prefers-reduced-motion` se saca el desplazamiento pero quedan los fundidos de diálogos, hojas, toast y hero.
- **Escenas del inicio (excepción al movimiento corto):** el hero es negro con una escena Three.js (`src/components/HeroScene.jsx`): partículas que arman el logo, se apartan del puntero, hacen una onda al tocar y se deshacen al scrollear. Three.js se baja aparte (`src/lib/three.js` reexporta solo lo que se usa) y la animación se pausa fuera de pantalla. En el celu el título es más chico (`--fs-hero-scene`) y los botones van debajo de la escena. Debajo, los destacados van en **estantes deslizables al estilo Apple Store** (`src/components/ProductShelf.jsx`): "Nuevos." y "Usados.", tarjetas blancas iguales sobre `--parchment`, con flechas en la compu (se esconden si entra todo). Se descartaron las tiles grandes alternadas: al dueño no le gustó la grilla. Con `prefers-reduced-motion` todo queda quieto. Sin WebGL se ve el logo SVG.
- **Fotos:** proporción 4:5, en `public/fotos/`. Las actuales miden unos 300 px de ancho (salen de capturas de WhatsApp), así que no se muestran a más de unos 380 px.

## Responsive
- **Web pública: celular primero.** En pantallas táctiles (`@media (pointer: coarse)`) todo lo que se toca mide al menos `--tap` (44 px). Campos con 16 px o más (si no, el iPhone hace zoom) y `type` correcto (`tel`, `email`, `number`). Sin scroll lateral, salvo carruseles (`.hero-strip`, `.chips`).
- **Panel: pensado para la compu.** En el celu (< 760 px) es para **mirar**: arranca en Resumen, con barra de pestañas abajo (`.admin-tabs`) en lugar del menú, y las tablas largas pasan a tarjetas (`.tx-cards`). Desde 1200 px el contenido llega a 1480 px y las hojas a 960 px. En hojas largas, el botón de guardar va dentro de `<div className="sheet-actions">`, una barra fija al pie.
