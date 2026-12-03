// Peças pequenas reaproveitadas pela página e pelo painel.
import { esc } from '../utils.js';

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function icon(name) {
  const paths = {
    star: '<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/>',
    pin: '<path d="M12 22s7-6.2 7-12a7 7 0 10-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.4"/>',
    insta: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 006 6L16 13l5 2v4a2 2 0 01-2 2A17 17 0 013 5a2 2 0 012-2z"/>',
    route: '<path d="M3 11l18-8-8 18-2-8z"/>',
    chat: '<path d="M4 5h16v11H8l-4 4z"/>',
    camera: '<path d="M4 7h3l2-3h6l2 3h3v13H4z"/><circle cx="12" cy="13" r="4"/>',
    flame: '<path d="M12 22c4.4 0 7-2.8 7-6.6 0-4.4-3.6-6.6-4.6-10.4-1.8 1.4-2.6 3.5-2.6 5.4C10.4 9 9.6 7.6 9.4 6 6.6 8.4 5 11.6 5 15.4 5 19.2 7.6 22 12 22z"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
  };
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || ''}</svg>`;
}

/** Estrelas para nota com decimal (4,9 -> 4 cheias + 90% da quinta). */
export function stars(value, { size = '' } = {}) {
  const v = Math.max(0, Math.min(5, Number(value) || 0));
  let out = '';
  for (let i = 0; i < 5; i++) {
    const fill = Math.max(0, Math.min(1, v - i)) * 100;
    out += `<span class="star" style="--fill:${fill}%">${icon('star')}</span>`;
  }
  return `<span class="stars ${size}" role="img" aria-label="${esc(String(v).replace('.', ','))} de 5 estrelas">${out}</span>`;
}

/** Faz os elementos com .reveal surgirem quando entram na tela. */
export function setupReveal(root = document) {
  const els = root.querySelectorAll('.reveal:not(.is-in)');
  if (reducedMotion() || !('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('is-in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
  els.forEach((el, i) => { el.style.setProperty('--d', `${(i % 6) * 70}ms`); io.observe(el); });
}

/** Número que conta até o valor (ex.: 0,0 -> 4,9). */
export function animateCount(el, to, { decimals = 0, duration = 1400 } = {}) {
  const fmt = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  if (reducedMotion()) { el.textContent = fmt(to); return; }
  const start = performance.now();
  const step = (t) => {
    const p = Math.min(1, (t - start) / duration);
    el.textContent = fmt(to * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

let toastTimer;
export function toast(message, type = 'ok') {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.className = `toast toast--${type} is-on`;
  el.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-on'), 3600);
}

/** Brasas subindo no fundo do topo (canvas leve, pausa fora da tela). */
export function embers(canvas, { dense = false } = {}) {
  if (!canvas || reducedMotion()) return;
  const ctx = canvas.getContext('2d');
  let w, h, parts, raf, visible = true;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const make = () => ({
    x: Math.random() * w, y: h + Math.random() * h * 0.4,
    r: (Math.random() * (dense ? 2.4 : 1.8) + 0.6) * dpr, vy: (Math.random() * (dense ? 1 : 0.6) + 0.25) * dpr,
    vx: (Math.random() - 0.5) * 0.3 * dpr, life: Math.random() * 0.6 + 0.4, t: Math.random() * Math.PI * 2,
  });
  const resize = () => {
    w = canvas.width = canvas.offsetWidth * dpr;
    h = canvas.height = canvas.offsetHeight * dpr;
    const n = Math.round(Math.min(dense ? 60 : 90, (canvas.offsetWidth * canvas.offsetHeight) / (dense ? 5000 : 12000)));
    parts = Array.from({ length: n }, () => { const p = make(); p.y = Math.random() * h; return p; });
  };
  const tick = () => {
    ctx.clearRect(0, 0, w, h);
    for (const p of parts) {
      p.t += 0.03; p.y -= p.vy; p.x += p.vx + Math.sin(p.t) * 0.25 * dpr;
      const a = Math.max(0, Math.min(1, p.y / h)) * p.life;
      ctx.beginPath();
      ctx.fillStyle = `rgba(255, ${140 + Math.round(60 * p.life)}, 60, ${a})`;
      ctx.shadowColor = 'rgba(255,120,40,.9)'; ctx.shadowBlur = 8 * dpr;
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      if (p.y < -10) Object.assign(p, make());
    }
    if (visible) raf = requestAnimationFrame(tick);
  };
  resize();
  window.addEventListener('resize', resize);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }
  }).observe(canvas);
}
