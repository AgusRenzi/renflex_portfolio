import { useEffect, useRef, useState } from 'react';

// El logo de Renflex (viewBox 1080 de /logo.svg): píldora verde, línea y píldora clara.
// `tone` elige el color del token: verde (--primary) o claro (--parchment).
const SHAPES = [
  { x: 335, y: 360, w: 150, h: 360, tone: 'green', weight: 1 },
  { x: 530, y: 305, w: 20, h: 470, tone: 'light', weight: 2.6 },
  { x: 595, y: 360, w: 150, h: 360, tone: 'light', weight: 1 },
];

// ¿El punto cae dentro de la forma? Las píldoras tienen las puntas redondas (radio = ancho / 2)
function inside(s, px, py) {
  if (s.w < 40) return true;
  const r = s.w / 2;
  const cy = Math.min(Math.max(py, s.y + r), s.y + s.h - r);
  return (px - (s.x + r)) ** 2 + (py - cy) ** 2 <= r * r;
}

const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
const easeOut = (t) => 1 - (1 - t) ** 3;

/**
 * Hero en 3D: partículas que vuelan y arman el logo, se apartan del mouse (o del dedo),
 * hacen una onda al tocar y se deshacen al scrollear. Three.js se baja aparte (no frena el
 * resto de la web); si no hay WebGL o se pide menos movimiento, queda el logo quieto.
 */
export function HeroScene() {
  const box = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = box.current;
    let cleanup = () => {};
    let cancelled = false;

    (async () => {
      const THREE = await import('../lib/three.js');
      if (cancelled || !el) return;

      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
      } catch {
        return; // sin WebGL: queda el logo de fondo
      }
      const css = getComputedStyle(document.documentElement);
      const color = { green: new THREE.Color(css.getPropertyValue('--primary').trim()), light: new THREE.Color(css.getPropertyValue('--parchment').trim()) };
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const small = matchMedia('(max-width: 760px)').matches;

      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
      renderer.setClearColor(0x000000, 0);
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
      camera.position.set(0, 0, 12);
      const group = new THREE.Group();
      scene.add(group);

      // Punto redondo y suave para cada partícula
      const dot = (() => {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const g = c.getContext('2d');
        const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.45, 'rgba(255,255,255,0.85)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 64, 64);
        return new THREE.CanvasTexture(c);
      })();

      // ── Partículas del logo ──
      const N = small ? 2200 : 4200;
      const area = SHAPES.map((s) => s.w * s.h * s.weight);
      const total = area.reduce((a, b) => a + b, 0);
      const target = new Float32Array(N * 3);
      const start = new Float32Array(N * 3);
      const pos = new Float32Array(N * 3);
      const offset = new Float32Array(N * 3);
      const cols = new Float32Array(N * 3);
      const phase = new Float32Array(N);
      const delay = new Float32Array(N);
      let i = 0;
      SHAPES.forEach((s, k) => {
        const count = k === SHAPES.length - 1 ? N - i : Math.round((N * area[k]) / total);
        for (let n = 0; n < count; n++, i++) {
          let px, py;
          do {
            px = s.x + Math.random() * s.w;
            py = s.y + Math.random() * s.h;
          } while (!inside(s, px, py));
          target.set([(px - 540) / 100, -(py - 540) / 100, (Math.random() - 0.5) * 0.5], i * 3);
          // Arrancan desparramadas en una esfera grande
          const u = Math.random() * Math.PI * 2;
          const v = Math.acos(2 * Math.random() - 1);
          const r = 6 + Math.random() * 6;
          start.set([r * Math.sin(v) * Math.cos(u), r * Math.sin(v) * Math.sin(u), r * Math.cos(v) - 2], i * 3);
          const c = color[s.tone].clone().multiplyScalar(0.75 + Math.random() * 0.25);
          cols.set([c.r, c.g, c.b], i * 3);
          phase[i] = Math.random() * Math.PI * 2;
          delay[i] = Math.random() * 0.6 + (px - 335) / 1600;
        }
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      const mat = new THREE.PointsMaterial({ size: small ? 0.11 : 0.1, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      group.add(new THREE.Points(geo, mat));

      // ── Polvo de fondo: verde tenue que sube despacio ──
      const M = small ? 260 : 600;
      const dust = new Float32Array(M * 3);
      const dustSpeed = new Float32Array(M);
      for (let n = 0; n < M; n++) {
        dust.set([(Math.random() - 0.5) * 20, (Math.random() - 0.5) * 11, -2 - Math.random() * 7], n * 3);
        dustSpeed[n] = 0.1 + Math.random() * 0.25;
      }
      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3));
      const dustMat = new THREE.PointsMaterial({ size: 0.06, map: dot, color: color.green, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
      scene.add(new THREE.Points(dustGeo, dustMat));

      // ── Mouse / dedo ──
      const pointer = { x: 99, y: 99, nx: 0, ny: 0 };
      const pulses = [];
      const ray = new THREE.Vector3();
      const toWorld = (e) => {
        const r = el.getBoundingClientRect();
        const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
        const ny = -((e.clientY - r.top) / r.height) * 2 + 1;
        ray.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
        const d = -camera.position.z / ray.z;
        return { x: camera.position.x + ray.x * d, y: camera.position.y + ray.y * d, nx, ny };
      };
      const onMove = (e) => Object.assign(pointer, toWorld(e));
      const onLeave = () => Object.assign(pointer, { x: 99, y: 99, nx: 0, ny: 0 });
      const onDown = (e) => {
        const p = toWorld(e);
        pulses.push({ x: p.x, y: p.y, t: performance.now() / 1000 });
        if (pulses.length > 4) pulses.shift();
      };
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerleave', onLeave);
      el.addEventListener('pointerdown', onDown);

      const resize = () => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // En pantallas angostas la cámara se aleja para que entre el logo entero
        camera.position.z = w / h < 0.9 ? 15 : 12;
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(el);
      resize();

      const t0 = performance.now() / 1000;
      const frame = (now) => {
        const t = now / 1000 - t0;
        const tNow = now / 1000;
        // Al scrollear, el logo se deshace hacia la nube del principio
        const rect = el.getBoundingClientRect();
        const scatter = easeOut(clamp01(-rect.top / (rect.height * 0.9)));
        for (let n = 0; n < N; n++) {
          const j = n * 3;
          const k = easeOut(clamp01((t - delay[n]) / 2.2)) * (1 - scatter);
          let x = start[j] + (target[j] - start[j]) * k;
          let y = start[j + 1] + (target[j + 1] - start[j + 1]) * k;
          let z = start[j + 2] + (target[j + 2] - start[j + 2]) * k;
          // Respiración
          x += Math.sin(t * 0.8 + phase[n]) * 0.02;
          y += Math.cos(t * 0.9 + phase[n] * 1.3) * 0.02;
          z += Math.sin(t * 0.6 + phase[n]) * 0.05;
          // Se apartan del puntero
          let ox = 0;
          let oy = 0;
          const dx = x - pointer.x;
          const dy = y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 1.6) {
            const f = (1 - d2 / 1.6) * 0.7;
            const d = Math.sqrt(d2) || 1;
            ox = (dx / d) * f;
            oy = (dy / d) * f;
          }
          // Onda al tocar
          for (const p of pulses) {
            const age = tNow - p.t;
            if (age > 1.4) continue;
            const px = x - p.x;
            const py = y - p.y;
            const d = Math.sqrt(px * px + py * py) || 1;
            const ring = Math.abs(d - age * 5);
            if (ring < 0.6) {
              const f = (1 - ring / 0.6) * (1 - age / 1.4) * 0.9;
              ox += (px / d) * f;
              oy += (py / d) * f;
            }
          }
          offset[j] += (ox - offset[j]) * 0.14;
          offset[j + 1] += (oy - offset[j + 1]) * 0.14;
          pos[j] = x + offset[j];
          pos[j + 1] = y + offset[j + 1];
          pos[j + 2] = z;
        }
        geo.attributes.position.needsUpdate = true;
        for (let n = 0; n < M; n++) {
          const j = n * 3 + 1;
          dust[j] += dustSpeed[n] * 0.01;
          if (dust[j] > 5.5) dust[j] = -5.5;
        }
        dustGeo.attributes.position.needsUpdate = true;
        mat.opacity = 1 - scatter * 0.6;
        // Gira apenas hacia el puntero, con un vaivén lento
        group.rotation.y += (pointer.nx * 0.35 + Math.sin(t * 0.3) * 0.12 - group.rotation.y) * 0.05;
        group.rotation.x += (-pointer.ny * 0.2 - group.rotation.x) * 0.05;
        renderer.render(scene, camera);
      };

      // Solo anima mientras se ve y la pestaña está abierta
      let raf = 0;
      let visible = true;
      const loop = (now) => {
        frame(now);
        raf = requestAnimationFrame(loop);
      };
      const play = () => {
        cancelAnimationFrame(raf);
        if (visible && !document.hidden) raf = requestAnimationFrame(loop);
      };
      const io = new IntersectionObserver(([e]) => {
        visible = e.isIntersecting;
        play();
      });
      if (reduced) {
        frame(performance.now() + 10000); // el logo ya armado, sin movimiento
      } else {
        io.observe(el);
        document.addEventListener('visibilitychange', play);
      }
      setReady(true);

      cleanup = () => {
        cancelAnimationFrame(raf);
        io.disconnect();
        ro.disconnect();
        document.removeEventListener('visibilitychange', play);
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerleave', onLeave);
        el.removeEventListener('pointerdown', onDown);
        geo.dispose();
        dustGeo.dispose();
        mat.dispose();
        dustMat.dispose();
        dot.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  return (
    <div className={`scene${ready ? ' is-ready' : ''}`} ref={box} aria-hidden="true">
      <img className="scene-fallback" src="/logo.svg" alt="" width="1080" height="1080" />
    </div>
  );
}
