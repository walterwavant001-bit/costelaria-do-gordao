// Fundo de imagens que acompanha a página inteira + movimento de "folha"
// nas imagens: balançam de leve sozinhas e inclinam/deslizam ao rolar.
import { esc } from '../utils.js?v=9';
import { reducedMotion } from './ui.js?v=9';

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
      // fundo: a foto das carnes respira (aproxima e afasta), passeia e balança devagar
      const s = window.scrollY / Math.max(1, document.documentElement.scrollHeight - vh);
      const rot = Math.sin(t * 0.3 + seed) * 1.6 + Math.sin(s * Math.PI * 4) * 1;
      const x = Math.sin(t * 0.22 + seed) * 26 + Math.sin(s * Math.PI * 3) * 14;
      const y = Math.cos(t * 0.27 + seed) * 18 - s * 40;
      const z = 1.06 + (Math.sin(t * 0.35 + seed) * 0.5 + 0.5) * 0.1;
      el.style.rotate = `${rot.toFixed(3)}deg`;
      el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      el.style.scale = z.toFixed(4);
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
  const live = Object.fromEntries([...scene.querySelectorAll('[data-live]')].map((el) => [el.dataset.live, el]));
  const foam = foamCanvas(scene.querySelector('.scene__foam'));
  const fires = [...scene.querySelectorAll('[data-fire]')].map(setupFire).filter(Boolean);
  const FOAM = JSON.parse(scene.dataset.foam || '[[0.834,0.468],[0.648,0.095]]');
  const TWINKLE = JSON.parse(scene.dataset.twinkle || '[[0.69,0.45,0.165,0.2]]');
  const chopps = scene.querySelector('[data-group="chopps"]');
  const gordao = scene.querySelector('[data-group="gordao"]');
  let tx = 0, ty = 0, cx = 0, cy = 0, active = false, last = 0, lastP = 0;
  const set = (x, y) => { tx = Math.max(-1, Math.min(1, x)); ty = Math.max(-1, Math.min(1, y)); active = true; last = performance.now(); };

  scene.addEventListener('pointermove', (e) => {
    const r = scene.getBoundingClientRect();
    set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
  });
  scene.addEventListener('pointerleave', () => { active = false; });
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma == null) return;
    set(e.gamma / 35, (e.beta - 45) / 35);
  });

  const loop = (now) => {
    const t = now / 1000;
    if (active && now - last > 3000) active = false;
    const gx = active ? tx : Math.sin(t * 0.5) * 0.12;
    const gy = active ? ty : Math.cos(t * 0.4) * 0.08;
    cx += (gx - cx) * 0.09; cy += (gy - cy) * 0.09;
    const r = scene.getBoundingClientRect();
    if (r.bottom > 0 && r.top < window.innerHeight && !document.hidden) {
      const k = r.width / 1200; // movimento proporcional ao tamanho da arte
      for (const { el, depth, seed } of layers) {
        const bob = depth > 0 ? Math.sin(t * 1.1 + seed) * depth * 0.12 : 0;
        const x = cx * depth * k;
        const y = cy * depth * k * 0.7 + bob * k;
        const rot = depth > 0 ? cx * depth * 0.035 + Math.sin(t * 0.8 + seed) * 0.25 : 0;
        el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${rot.toFixed(3)}deg)`;
      }
      for (const f of fires) f(t);
      // ---- peças vivas ----
      const T = 3.6, p = (t % T) / T;
      const apart = clinkCurve(p); // 1 = copos afastados, 0 = encostados, <0 = batendo
      const lift = 1 - Math.max(0, Math.min(1, apart));
      if (live['copo-esq']) live['copo-esq'].style.transform = `translate3d(0, ${(-9 * lift * k).toFixed(1)}px, 0) rotate(${(-7 * apart).toFixed(2)}deg)`;
      if (live['copo-dir']) live['copo-dir'].style.transform = `translate3d(0, ${(-9 * lift * k).toFixed(1)}px, 0) rotate(${(7 * apart).toFixed(2)}deg)`;
      if (live.caneca) live.caneca.style.transform = `translate3d(0, ${(-12 * lift * k).toFixed(1)}px, 0) rotate(${(-14 * lift + Math.sin(t * 1.7) * 1.5).toFixed(2)}deg)`;
      if (live.costela) live.costela.style.transform = `rotate(${(Math.sin(t * 2.4) * 6 + Math.sin(t * 5.3) * 1.6).toFixed(2)}deg)`;
      if (live.boca) {
        const ha = Math.max(0, Math.sin(t * 9)) * (0.55 + 0.45 * Math.sin(t * 0.9));
        live.boca.style.transform = `scale(${(1 + ha * 0.05).toFixed(3)}, ${(1 + ha * 0.2).toFixed(3)})`;
      }
      // o brinde: na batida espirra espuma e brilho
      if (lastP < 0.7 && p >= 0.7) {
        const off = (el) => { const m = /translate3d\(([-\d.]+)px, ([-\d.]+)px/.exec(el?.style.transform || ''); return m ? [Number(m[1]), Number(m[2])] : [0, 0]; };
        const [ox, oy] = off(chopps); const [gx2, gy2] = off(gordao);
        foam.burst(FOAM[0][0], FOAM[0][1], ox, oy, 1);
        foam.burst(FOAM[1][0], FOAM[1][1], gx2, gy2 - 12 * k, 0.45);
      }
      lastP = p;
      foam.twinkle(...TWINKLE);
      scene.style.setProperty('--lx', `${((cx + 1) * 50).toFixed(1)}%`);
      scene.style.setProperty('--ly', `${((cy + 1) * 50).toFixed(1)}%`);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/** 1 = copos afastados, 0 = encostados, negativo = batendo um no outro. */
function clinkCurve(p) {
  const ease = (x) => x * x * (3 - 2 * x);
  if (p < 0.58) return 1;
  if (p < 0.7) { const q = (p - 0.58) / 0.12; return 1 - q * q * 1.25; }   // vai acelerando até bater
  if (p < 0.78) return -0.25 + ease((p - 0.7) / 0.08) * 0.25;               // bate e volta um pouco
  return ease((p - 0.78) / 0.22);                                            // afasta de novo
}

/** Espuma e brilho por cima da arte (canvas do tamanho da cena). */
function foamCanvas(canvas) {
  const none = { burst() {}, twinkle() {} };
  if (!canvas) return none;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let w = 0, h = 0, parts = [], raf = 0;
  const resize = () => { w = canvas.width = canvas.offsetWidth * dpr; h = canvas.height = canvas.offsetHeight * dpr; };
  resize(); window.addEventListener('resize', resize);
  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    parts = parts.filter((q) => (q.life -= q.decay) > 0);
    for (const q of parts) {
      q.vy += q.g; q.x += q.vx; q.y += q.vy; q.vx *= 0.985;
      const a = Math.min(1, q.life * 1.6);
      if (q.kind === 'gota') {
        const g = ctx.createRadialGradient(q.x - q.r * 0.3, q.y - q.r * 0.3, 0, q.x, q.y, q.r);
        g.addColorStop(0, `rgba(255,255,250,${a})`); g.addColorStop(0.7, `rgba(255,246,220,${a * 0.85})`); g.addColorStop(1, `rgba(255,230,180,0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill();
      } else {
        const r = q.r * (0.6 + Math.sin((1 - q.life) * Math.PI) * 0.8);
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot += 0.04);
        ctx.fillStyle = `rgba(255,${230 + (q.r % 25)},150,${a})`; ctx.shadowColor = 'rgba(255,220,120,.95)'; ctx.shadowBlur = 12 * dpr;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.22 : r; const an = (i * Math.PI) / 4; ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
        ctx.closePath(); ctx.fill(); ctx.restore();
      }
    }
    raf = parts.length ? requestAnimationFrame(draw) : 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
  return {
    burst(px, py, ox, oy, power) {
      const x = px * w + ox * dpr, y = py * h + oy * dpr, s = (w / 1200) * dpr;
      for (let i = 0; i < 46 * power; i++) {
        const an = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, sp = (2 + Math.random() * 6) * s;
        parts.push({ kind: 'gota', x, y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, g: 0.22 * s, r: (2 + Math.random() * 6) * s, life: 1, decay: 0.012 + Math.random() * 0.012 });
      }
      for (let i = 0; i < 18 * power; i++) {
        const an = Math.random() * Math.PI * 2, sp = (1 + Math.random() * 4) * s;
        parts.push({ kind: 'brilho', x, y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - 1.5 * s, g: 0.02 * s, r: (6 + Math.random() * 12) * s, rot: Math.random() * 3, life: 1, decay: 0.015 + Math.random() * 0.015 });
      }
      kick();
    },
    /** brilhinhos aparecendo nos copos o tempo todo; cada área é [x, y, largura, altura] em fração */
    twinkle(...areas) {
      if (Math.random() > 0.12) return;
      const [ax, ay, aw, ah] = areas[(Math.random() * areas.length) | 0];
      const s = (w / 1200) * dpr;
      parts.push({ kind: 'brilho', x: (ax + Math.random() * aw) * w, y: (ay + Math.random() * ah) * h, vx: 0, vy: -0.2 * s, g: 0, r: (5 + Math.random() * 9) * s, rot: Math.random() * 3, life: 1, decay: 0.025 });
      kick();
    },
  };
}

/**
 * Chama de verdade: desenha o recorte do fogo em faixas finas, cada faixa
 * deslocada por uma onda que sobe. Embaixo quase parada, em cima dançando.
 */
function setupFire(canvas) {
  const img = new Image();
  const seed = Number(canvas.dataset.seed) * 1.7;
  const ctx = canvas.getContext('2d');
  let ready = false;
  img.onload = () => { canvas.width = img.naturalWidth; canvas.height = img.naturalHeight; ready = true; };
  img.src = canvas.dataset.fire;
  return (t) => {
    if (!ready) return;
    const w = canvas.width, h = canvas.height;
    const amp = Math.max(3, h * 0.03);
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = 0.9 + Math.sin(t * 2.3 + seed) * 0.05 + Math.sin(t * 5.1 + seed) * 0.05;
    const band = 2;
    for (let y = 0; y < h; y += band) {
      const up = 1 - y / h;                       // 1 no topo, 0 embaixo
      const k = Math.pow(up, 1.4);
      const dx = (Math.sin(y * 0.045 - t * 5.2 + seed) * 0.65 + Math.sin(y * 0.11 - t * 8.3 + seed * 2) * 0.35) * amp * k;
      const dy = Math.sin(t * 3.1 + y * 0.02 + seed) * amp * 0.35 * k;   // a ponta sobe e desce de leve
      ctx.drawImage(img, 0, y, w, band, dx, y - dy, w, band + 1);
    }
  };
}
