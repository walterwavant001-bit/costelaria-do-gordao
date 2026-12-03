// Fundo de imagens que acompanha a página inteira + movimento de "folha"
// nas imagens: balançam de leve sozinhas e inclinam/deslizam ao rolar.
import { esc } from '../utils.js';
import { reducedMotion } from './ui.js';

let rafId = null;
let leaves = [];

/**
 * Monta as camadas do fundo (uma por foto) e troca a camada visível
 * conforme a seção que está no meio da tela.
 */
export function setupBackdrop(stage, photos, sectionIds) {
  if (!stage) return;
  if (!photos.length) { stage.innerHTML = ''; return; }
  stage.innerHTML = photos.map((p, i) => `
    <div class="bg-layer ${i === 0 ? 'is-on' : ''}" data-leaf="bg" data-seed="${i * 1.7}">
      <img src="${esc(p.src)}" alt="" loading="${i === 0 ? 'eager' : 'lazy'}" decoding="async">
    </div>`).join('') + '<div class="bg-shade"></div>';

  const layers = [...stage.querySelectorAll('.bg-layer')];
  const show = (idx) => layers.forEach((l, i) => l.classList.toggle('is-on', i === idx));

  const sections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const i = sections.indexOf(e.target);
      if (i >= 0) show(i % layers.length);
    });
  }, { rootMargin: '-45% 0px -45% 0px' }); // seção que cruza o meio da tela
  sections.forEach((s) => io.observe(s));
}

/** Liga o movimento de folha em tudo que tiver [data-leaf]. */
export function setupLeafMotion(root = document) {
  leaves = [...root.querySelectorAll('[data-leaf]')].map((el, i) => ({
    el,
    kind: el.dataset.leaf,
    seed: Number(el.dataset.seed ?? i * 2.3),
  }));
  if (reducedMotion()) return;
  cancelAnimationFrame(rafId);
  const tick = (now) => {
    if (!document.hidden) frame(now / 1000);
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);
}

function frame(t) {
  const vh = window.innerHeight;
  for (const { el, kind, seed } of leaves) {
    if (kind === 'bg') {
      // fundo: balanço lento e amplo, desce um pouco com a rolagem
      const s = window.scrollY / Math.max(1, document.documentElement.scrollHeight - vh);
      const rot = Math.sin(t * 0.35 + seed) * 1.1 + Math.sin(s * Math.PI * 4) * 0.8;
      const x = Math.sin(t * 0.25 + seed) * 14 + Math.sin(s * Math.PI * 3) * 10;
      const y = Math.cos(t * 0.3 + seed) * 10 - s * 40;
      el.style.rotate = `${rot.toFixed(3)}deg`;
      el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      continue;
    }
    const r = el.getBoundingClientRect();
    if (r.bottom < -100 || r.top > vh + 100) continue; // fora da tela: não calcula
    // p: -1 quando entra por baixo, 0 no meio da tela, 1 quando sai por cima
    const p = Math.max(-1, Math.min(1, ((vh / 2) - (r.top + r.height / 2)) / (vh / 2 + r.height / 2)));
    const rot = Math.sin(p * Math.PI) * 3.2 + Math.sin(t * 0.9 + seed) * 0.9;
    const x = Math.sin(p * Math.PI * 2) * 10 + Math.sin(t * 0.7 + seed) * 3;
    const y = -p * 16 + Math.cos(t * 1.1 + seed) * 3;
    el.style.rotate = `${rot.toFixed(3)}deg`;
    el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  }
}

/**
 * Arte do topo em camadas: cada parte (Gordão, costela, chopps, placas)
 * anda numa profundidade diferente seguindo o mouse ou o celular, e
 * balança de leve sozinha quando ninguém mexe.
 */
export function setupScene(scene) {
  if (!scene) return;
  const layers = [...scene.querySelectorAll('[data-depth]')].map((el) => ({
    el, depth: Number(el.dataset.depth), seed: Number(el.dataset.seed),
  }));
  // letras: cada uma ganha um jeito próprio de se mexer em 3D
  const letters = [...scene.querySelectorAll('[data-letter]')].map((el, n) => ({
    el, n, kind: n % 7, cx: Number(el.dataset.cx) / 100, cy: Number(el.dataset.cy) / 100, seed: n * 0.73 + (n % 5) * 1.3, speed: 0.7 + ((n * 37) % 10) / 12,
  }));
  if (reducedMotion()) return;
  let tx = 0, ty = 0, cx = 0, cy = 0, active = false, last = 0, mx = -9, my = -9;
  const set = (x, y) => { tx = Math.max(-1, Math.min(1, x)); ty = Math.max(-1, Math.min(1, y)); active = true; last = performance.now(); };
  scene.addEventListener('pointermove', (e) => {
    const r = scene.getBoundingClientRect();
    mx = (e.clientX - r.left) / r.width; my = (e.clientY - r.top) / r.height;
  });
  scene.addEventListener('pointerleave', () => { mx = my = -9; });

  scene.addEventListener('pointermove', (e) => {
    const r = scene.getBoundingClientRect();
    set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
  });
  scene.addEventListener('pointerleave', () => { active = false; });
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma == null) return;
    set(e.gamma / 20, (e.beta - 45) / 20);
  });

  const loop = (now) => {
    const t = now / 1000;
    if (active && now - last > 3000) active = false;
    const gx = active ? tx : Math.sin(t * 0.5) * 0.35;
    const gy = active ? ty : Math.cos(t * 0.4) * 0.25;
    cx += (gx - cx) * 0.09; cy += (gy - cy) * 0.09;
    const r = scene.getBoundingClientRect();
    if (r.bottom > 0 && r.top < window.innerHeight && !document.hidden) {
      const k = r.width / 1200; // movimento proporcional ao tamanho da arte
      for (const { el, depth, seed } of layers) {
        const bob = depth > 0 ? Math.sin(t * 1.1 + seed) * depth * 0.12 : 0;
        const x = cx * depth * k;
        const y = cy * depth * k * 0.7 + bob * k;
        const rot = depth > 0 ? cx * depth * 0.035 + Math.sin(t * 0.8 + seed) * 0.25 : 0;
        el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${rot.toFixed(3)}deg)${depth < 0 ? ' scale(1.05)' : ''}`;
      }
      for (const L of letters) letterFrame(L, t, mx, my);
      scene.style.setProperty('--lx', `${((cx + 1) * 50).toFixed(1)}%`);
      scene.style.setProperty('--ly', `${((cy + 1) * 50).toFixed(1)}%`);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/** Movimento 3D de uma letra. 7 jeitos diferentes, cada letra com seu ritmo. */
function letterFrame({ el, n, kind, cx: lx, cy: ly, seed, speed }, t, mx, my) {
  const w = t * speed + seed;
  let rx = 0, ry = 0, rz = 0, z = 0, y = 0, sc = 1;
  switch (kind) {
    case 0: ry = Math.sin(w) * 38; break;                                   // gira de lado
    case 1: rx = Math.sin(w * 1.1) * 42; z = Math.cos(w) * 20; break;       // vira pra frente e pra trás
    case 2: sc = 1 + Math.sin(w * 1.4) * 0.12; rz = Math.sin(w * 0.9) * 6; break; // pulsa
    case 3: y = Math.sin(t * 2.2 - n * 0.55) * 7; rz = Math.cos(t * 2.2 - n * 0.55) * 5; break; // onda
    case 4: rz = Math.sin(w * 1.3) * 12; rx = Math.cos(w) * 15; break;     // balança
    case 5: rx = Math.sin(w) * 28; ry = Math.cos(w * 0.8) * 28; break;     // rodopia
    default: ry = Math.sin(w * 0.7) * 25; y = Math.cos(w * 1.6) * 5; z = Math.sin(w * 1.6) * 30; // vem pra frente
  }
  // perto do mouse a letra salta pra fora e olha pro mouse
  if (mx > -5) {
    const dx = mx - lx, dy = my - ly;
    const near = Math.max(0, 1 - Math.hypot(dx, dy * 1.1) / 0.16);
    if (near > 0) {
      z += near * 70; sc += near * 0.22;
      ry += dx * 160 * near; rx -= dy * 160 * near;
    }
  }
  el.style.transform = `perspective(500px) translate3d(0, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) rotateZ(${rz.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
}
