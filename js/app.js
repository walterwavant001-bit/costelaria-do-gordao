// Página pública.
import { getRepository, showDemoBanner } from './data/store.js?v=9';
import * as S from './components/sections.js?v=9';
import { setupReveal, animateCount, embers, toast, icon } from './components/ui.js?v=9';
import { setupBackdrop, setupLeafMotion, setupScene } from './components/motion.js?v=9';
import { ValidationError } from './utils.js?v=9';

const $ = (sel, root = document) => root.querySelector(sel);
let repo;
let state;

function render() {
  $('#nav').innerHTML = S.renderNav(state);
  $('#inicio').innerHTML = S.renderHero(state);
  $('#galeria').innerHTML = S.renderGallery(state);
  $('#cardapio').innerHTML = S.renderMenu(state);
  $('#avaliacoes').innerHTML = S.renderReviews(state);
  $('#localizacao').innerHTML = S.renderLocation(state);
  $('#contato').innerHTML = S.renderContact(state);
  $('#rodape').innerHTML = S.renderFooter(state);
  document.title = `${state.info.name} · ${state.info.category} em ${state.info.address.city}`;

  // fundo: uma arte para cada seção, em sequência, até o rodapé
  setupBackdrop($('#bg-stage'), state.gallery.filter((g) => g.src && g.id !== state.info.heroImageId),
    ['galeria', 'cardapio-wrap', 'avaliacoes', 'localizacao-wrap', 'contato', 'rodape']);
  setupLeafMotion();
  setupReveal();
  document.querySelectorAll('.hero__embers').forEach((c) => embers(c));
  setupScene($('[data-scene]'));
  countWhenVisible();
  bindMenuTabs();
  bindReviewForm();
}

function countWhenVisible() {
  const els = document.querySelectorAll('[data-count]');
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    animateCount(e.target, Number(e.target.dataset.count), { decimals: 1 });
    io.unobserve(e.target);
  }), { threshold: 0.6 });
  els.forEach((el) => io.observe(el));
}

function bindMenuTabs() {
  const tabs = [...document.querySelectorAll('.tab')];
  const select = (tab) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(`cat-${t.dataset.tab}`);
      panel.hidden = !on;
      panel.classList.toggle('is-active', on);
    });
    tab.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  };
  tabs.forEach((t, i) => {
    t.tabIndex = i === 0 ? 0 : -1;
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      const next = tabs[(i + d + tabs.length) % tabs.length];
      next.focus(); select(next);
    });
  });
}

function bindReviewForm() {
  const form = $('#review-form');
  if (!form) return;
  const err = $('.form-error', form);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.textContent = '';
    const fd = new FormData(form);
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      await repo.addReview({ author: fd.get('author'), rating: Number(fd.get('rating')), text: fd.get('text'), source: 'Site' });
      form.reset();
      toast('Obrigado! Sua avaliação foi enviada para moderação.');
    } catch (ex) {
      err.textContent = ex instanceof ValidationError ? ex.message : 'Não foi possível enviar agora. Tente novamente.';
      if (!(ex instanceof ValidationError)) console.error(ex);
    } finally { btn.disabled = false; }
  });
}

// Galeria em tela cheia (com teclado e gesto de arrastar)
function setupLightbox() {
  const box = $('#lightbox');
  const stage = $('.lightbox__stage', box);
  let list = [];
  let idx = 0;
  let lastFocus = null;
  const show = (i) => {
    idx = (i + list.length) % list.length;
    stage.classList.remove('is-in');
    stage.innerHTML = S.renderLightboxItem(list[idx]);
    requestAnimationFrame(() => stage.classList.add('is-in'));
  };
  const open = (id) => {
    list = state.gallery.filter((g) => g.src);
    const i = list.findIndex((g) => g.id === id);
    if (i < 0) return;
    lastFocus = document.activeElement;
    box.hidden = false;
    document.body.classList.add('no-scroll');
    show(i);
    $('.lightbox__close', box).focus();
  };
  const close = () => {
    box.hidden = true;
    document.body.classList.remove('no-scroll');
    lastFocus?.focus();
  };
  $('.lightbox__close', box).innerHTML = icon('close');
  $('.lightbox__prev', box).innerHTML = icon('left');
  $('.lightbox__next', box).innerHTML = icon('right');
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-open]');
    if (t) open(t.dataset.open);
  });
  $('.lightbox__close', box).addEventListener('click', close);
  $('.lightbox__prev', box).addEventListener('click', () => show(idx - 1));
  $('.lightbox__next', box).addEventListener('click', () => show(idx + 1));
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  document.addEventListener('keydown', (e) => {
    if (box.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(idx - 1);
    if (e.key === 'ArrowRight') show(idx + 1);
  });
  let x0 = null;
  box.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
    x0 = null;
  });
}

function setupHeader() {
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('is-solid', window.scrollY > 40);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

async function start() {
  try {
    repo = await getRepository();
    state = repo.get();
    render();
    // virou o celular (em pé / deitado): troca entre a arte comprida e a larga
    matchMedia('(max-aspect-ratio: 1213/1296)').addEventListener('change', () => render());
    showDemoBanner();
    setupLightbox();
    setupHeader();
    // Atualiza sozinho se o painel for editado em outra aba
    window.addEventListener('focus', async () => {
      const fresh = await repo.backend.load().catch(() => null);
      if (fresh && fresh.updatedAt !== state.updatedAt) { await repo.init(); state = repo.get(); render(); }
    });
    repo.subscribe((s) => { state = s; });
  } catch (err) {
    console.error(err);
    $('#app-error').hidden = false;
  } finally {
    document.body.classList.add('is-ready');
  }
}

start();
