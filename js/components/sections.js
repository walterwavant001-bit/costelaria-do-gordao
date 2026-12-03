// Cada seção da página é uma função: recebe os dados e devolve o HTML.
import { esc, formatPrice, formatPriceShort, formatRating, fullAddress, mapsQuery, onlyDigits, formatDate } from '../utils.js?v=9';
import { icon, stars } from './ui.js?v=9';
import { openStatus, hoursRows, hasDetailedHours } from './hours.js?v=9';

const photos = (s) => s.gallery.filter((g) => g.src);
const priceText = ({ min, max }) => (min != null && max != null ? `${formatPriceShort(min)} a ${formatPriceShort(max)}` : 'A informar');

function kindBadge(img) {
  return img.kind === 'ilustrativa'
    ? '<span class="badge badge--warn">Imagem ilustrativa</span>'
    : '';
}

export function renderNav(s) {
  return `
  <a class="brand" href="#inicio" aria-label="${esc(s.info.name)} – início">
    <span class="brand__mark">${icon('flame')}</span>
    <span class="brand__name">${esc(s.info.name)}</span>
  </a>
  <nav class="nav__links" aria-label="Seções">
    <a href="#galeria">Galeria</a><a href="#cardapio">Cardápio</a>
    <a href="#avaliacoes">Avaliações</a><a href="#localizacao">Localização</a><a href="#contato">Contato</a>
  </nav>
  <a class="btn btn--gold btn--sm" href="#localizacao">${icon('route')}<span>Como chegar</span></a>`;
}

const hasRating = (r) => r && r.average != null && r.count > 0;
const hasInsta = (i) => Boolean(i.instagram && i.instagram.handle);
const hasPrice = ({ min, max }) => min != null && max != null;
const placeLine = (a) => [a.street, a.district, a.city].filter(Boolean).join(' · ') + (a.state ? ` – ${a.state}` : '');

// Partes da arte do topo: cada uma é um recorte (em % da imagem) que se
// move numa profundidade diferente quando o mouse passa.
// posição de cada recorte (em % da arte), gerado junto com img/partes/*.webp
const PART_BOX = {"costela": {"x": 0.0, "y": 39.583, "w": 70.486, "h": 39.043}, "gordao": {"x": 9.151, "y": 0.0, "w": 81.698, "h": 56.559}, "chopps": {"x": 63.232, "y": 34.568, "w": 36.768, "h": 39.043}, "placa-costela": {"x": 0.0, "y": 63.58, "w": 53.669, "h": 29.861}, "placa-chopp": {"x": 53.256, "y": 59.568, "w": 46.744, "h": 36.574}, "placa-local": {"x": 9.151, "y": 83.951, "w": 82.688, "h": 16.049}};
const ART_PARTS = [
  { name: 'fundo', depth: 0 },
  { name: 'costela', depth: 12, box: PART_BOX['costela'] },
  { name: 'gordao', depth: 24, box: PART_BOX['gordao'] },
  { name: 'chopps', depth: 30, box: PART_BOX['chopps'] },
  { name: 'placa-costela', depth: 34, box: PART_BOX['placa-costela'] },
  { name: 'placa-chopp', depth: 38, box: PART_BOX['placa-chopp'] },
  { name: 'placa-local', depth: 28, box: PART_BOX['placa-local'] },
];

// Muda este número quando trocar as imagens da arte: força o navegador a baixar de novo.
const ART_V = '8';

// Peças vivas da arte (recortes em img/vivo): posição e ponto de giro em %.
const LIVE = {"costela": {"x": 27.123, "y": 0.694, "w": 20.61, "h": 18.21, "ox": 22.4, "oy": 74.58}, "caneca": {"x": 59.439, "y": 7.87, "w": 16.241, "h": 14.815, "ox": 76.65, "oy": 58.85}, "boca": {"x": 50.124, "y": 7.099, "w": 9.646, "h": 6.404, "ox": 49.57, "oy": 19.28}, "copo-esq": {"x": 69.002, "y": 44.522, "w": 16.406, "h": 22.299, "ox": 46.73, "oy": 97.92}, "copo-dir": {"x": 82.358, "y": 45.293, "w": 16.653, "h": 21.528, "ox": 47.52, "oy": 97.85}};
// Chamas recortadas (img/fogo) e lâmpadas acesas da arte, em %.
const FIRE = {"fogo-esq": {"group": "fundo", "x": 0.0, "y": 3.086, "w": 23.908, "h": 35.494}, "fogo-topo": {"group": "gordao", "x": 58.12, "y": 0.0, "w": 17.312, "h": 7.716}, "fogo-emblema": {"group": "gordao", "x": 49.299, "y": 41.512, "w": 5.771, "h": 6.944}, "fogo-brasa": {"group": "costela", "x": 0.0, "y": 62.886, "w": 36.274, "h": 6.944}, "fogo-chao": {"group": "costela", "x": 46.991, "y": 70.988, "w": 13.603, "h": 7.33}};
const BULBS = [{"x": 4.95, "y": 14.2, "r": 1.49}, {"x": 15.68, "y": 16.05, "r": 1.32}, {"x": 76.73, "y": 10.65, "r": 1.32}, {"x": 82.01, "y": 9.57, "r": 1.49}, {"x": 94.88, "y": 5.56, "r": 1.65}, {"x": 89.6, "y": 8.02, "r": 0.99}, {"x": 95.31, "y": 3.38, "r": 1.0}, {"x": 99.65, "y": 25.39, "r": 1.4}, {"x": 95.38, "y": 25.51, "r": 1.4}, {"x": 88.02, "y": 26.73, "r": 1.73}, {"x": 88.33, "y": 31.87, "r": 1.07}, {"x": 91.44, "y": 31.9, "r": 1.15}, {"x": 95.57, "y": 31.95, "r": 1.0}, {"x": 93.68, "y": 33.12, "r": 1.0}, {"x": 97.87, "y": 37.08, "r": 1.0}, {"x": 88.72, "y": 41.49, "r": 1.07}];
const LIVE_GROUP = { costela: 'gordao', caneca: 'gordao', boca: 'gordao', 'copo-esq': 'chopps', 'copo-dir': 'chopps' };
// arte sem a costela da mão, a caneca e os copos (as peças vivas vêm por cima)
const baseSrc = (src) => src.replace(/\.webp$/, `-base.webp?v=${ART_V}`);

function fireHtml(group) {
  return Object.entries(FIRE).filter(([, f]) => f.group === group).map(([n, f], i) =>
    `<canvas class="fire" data-fire="img/fogo/${n}.webp?v=${ART_V}" data-seed="${i}" aria-hidden="true" style="left:${f.x}%;top:${f.y}%;width:${f.w}%;height:${f.h}%"></canvas>`).join('');
}

function bulbsHtml() {
  return BULBS.map((b, i) => `<span class="bulb" style="left:${b.x}%;top:${b.y}%;width:${Math.max(2.6, b.r * 7).toFixed(2)}%;--d:${(2.2 + ((i * 7) % 10) / 5).toFixed(2)}s;animation-delay:${(-((i * 13) % 17) / 6).toFixed(2)}s"></span>`).join('');
}

const hasOverlay = (group) => Object.values(LIVE_GROUP).includes(group) || Object.values(FIRE).some((f) => f.group === group);

function liveHtml(group) {
  return fireHtml(group) + Object.entries(LIVE).filter(([n]) => LIVE_GROUP[n] === group).map(([n, b]) =>
    `<img class="live live--${n}" data-live="${n}" src="img/vivo/${n}.webp?v=${ART_V}" alt="" aria-hidden="true" draggable="false" style="left:${b.x}%;top:${b.y}%;width:${b.w}%;height:${b.h}%;transform-origin:${b.ox}% ${b.oy}%">`).join('');
}

// Arte comprida do celular (feita pelo Walter): peças, fogo e lâmpadas medidas nela.
const PHONE = {"w": 1021, "h": 1532, "src": "img/capa-celular.webp", "base": "img/celular/base.webp", "dir": "img/celular", "live": {"costela": {"x": 28.893, "y": 29.112, "w": 17.924, "h": 11.358, "ox": 22.73, "oy": 74.49}, "caneca": {"x": 56.905, "y": 33.551, "w": 14.104, "h": 9.138, "ox": 76.97, "oy": 59.14}, "boca": {"x": 48.874, "y": 33.159, "w": 8.325, "h": 3.851, "ox": 49.93, "oy": 18.74}, "copo-esq": {"x": 63.369, "y": 58.486, "w": 15.083, "h": 13.708, "ox": 47.4, "oy": 97.14}, "copo-dir": {"x": 77.571, "y": 58.943, "w": 14.789, "h": 13.251, "ox": 48.34, "oy": 97.04}}, "fire": {"fogo-esq": {"x": 5.485, "y": 30.679, "w": 20.764, "h": 21.867}, "fogo-topo": {"x": 55.828, "y": 28.721, "w": 14.985, "h": 4.765}, "fogo-emblema": {"x": 48.188, "y": 54.373, "w": 5.093, "h": 4.243}, "fogo-brasa": {"x": 5.583, "y": 67.624, "w": 31.44, "h": 4.243}, "fogo-chao": {"x": 46.327, "y": 72.52, "w": 11.753, "h": 4.504}}, "bulbs": [{"x": 49.9, "y": 0.05, "r": 2.0}, {"x": 49.9, "y": 1.5, "r": 2.55}, {"x": 25.97, "y": 2.29, "r": 2.84}, {"x": 73.7, "y": 2.22, "r": 2.45}, {"x": 88.49, "y": 6.24, "r": 2.94}, {"x": 11.53, "y": 5.34, "r": 2.0}, {"x": 11.51, "y": 6.28, "r": 2.64}, {"x": 98.05, "y": 13.7, "r": 2.0}, {"x": 9.51, "y": 14.17, "r": 2.0}, {"x": 90.4, "y": 14.45, "r": 2.0}, {"x": 17.37, "y": 16.64, "r": 2.0}, {"x": 82.39, "y": 16.78, "r": 2.0}, {"x": 25.06, "y": 18.39, "r": 2.0}, {"x": 74.69, "y": 18.45, "r": 2.0}, {"x": 32.71, "y": 19.66, "r": 2.0}, {"x": 66.01, "y": 19.89, "r": 2.0}, {"x": 3.35, "y": 20.14, "r": 2.0}, {"x": 96.54, "y": 20.14, "r": 2.0}, {"x": 40.94, "y": 20.53, "r": 2.0}, {"x": 57.57, "y": 20.64, "r": 2.0}, {"x": 49.15, "y": 20.83, "r": 2.0}, {"x": 10.72, "y": 22.09, "r": 2.0}, {"x": 89.2, "y": 22.06, "r": 2.0}, {"x": 18.35, "y": 23.68, "r": 2.0}, {"x": 81.29, "y": 23.66, "r": 2.0}, {"x": 26.15, "y": 24.95, "r": 2.0}, {"x": 73.48, "y": 24.9, "r": 2.0}, {"x": 33.87, "y": 25.82, "r": 2.0}, {"x": 65.4, "y": 25.81, "r": 2.0}, {"x": 41.61, "y": 26.36, "r": 2.0}, {"x": 57.36, "y": 26.38, "r": 2.0}, {"x": 49.44, "y": 26.56, "r": 2.0}, {"x": 87.65, "y": 32.65, "r": 2.94}, {"x": 89.33, "y": 32.17, "r": 2.0}, {"x": 3.94, "y": 35.65, "r": 2.15}, {"x": 12.29, "y": 37.49, "r": 2.06}, {"x": 87.57, "y": 45.12, "r": 2.0}, {"x": 82.21, "y": 45.88, "r": 2.0}, {"x": 88.33, "y": 47.07, "r": 2.0}, {"x": 82.56, "y": 48.62, "r": 2.0}, {"x": 85.84, "y": 49.09, "r": 2.0}, {"x": 88.42, "y": 49.1, "r": 2.0}, {"x": 82.03, "y": 50.07, "r": 2.0}, {"x": 13.1, "y": 50.34, "r": 2.0}, {"x": 90.22, "y": 50.81, "r": 2.0}, {"x": 14.45, "y": 51.93, "r": 2.84}, {"x": 98.24, "y": 52.62, "r": 2.0}, {"x": 13.1, "y": 52.9, "r": 2.0}, {"x": 14.58, "y": 53.36, "r": 2.74}, {"x": 81.38, "y": 53.47, "r": 2.0}, {"x": 85.39, "y": 53.84, "r": 2.0}, {"x": 82.3, "y": 54.37, "r": 2.0}, {"x": 97.18, "y": 54.25, "r": 2.0}, {"x": 98.3, "y": 55.13, "r": 2.0}, {"x": 12.48, "y": 55.31, "r": 2.0}], "foam": [[0.7777, 0.6038], [0.6189, 0.3435]], "twinkle": [[0.64, 0.59, 0.14, 0.12], [0.78, 0.59, 0.14, 0.12]]};

/** Celular em pé: tela mais alta que a arte do computador. */
export const isPhoneLayout = () => typeof matchMedia !== 'undefined' && matchMedia('(max-aspect-ratio: 1213/1296)').matches;

function phoneScene(alt) {
  const P = PHONE;
  const fires = Object.entries(P.fire).map(([n, f], i) =>
    `<canvas class="fire" data-fire="${P.dir}/${n}.webp?v=${ART_V}" data-seed="${i}" aria-hidden="true" style="left:${f.x}%;top:${f.y}%;width:${f.w}%;height:${f.h}%"></canvas>`).join('');
  const pieces = Object.entries(P.live).map(([n, b]) =>
    `<img class="live live--${n}" data-live="${n}" src="${P.dir}/${n}.webp?v=${ART_V}" alt="" aria-hidden="true" draggable="false" style="left:${b.x}%;top:${b.y}%;width:${b.w}%;height:${b.h}%;transform-origin:${b.ox}% ${b.oy}%">`).join('');
  const bulbs = P.bulbs.map((b, i) => `<span class="bulb" style="left:${b.x}%;top:${b.y}%;width:${Math.max(2.4, b.r * 4).toFixed(2)}%;--d:${(2.2 + ((i * 7) % 10) / 5).toFixed(2)}s;animation-delay:${(-((i * 13) % 17) / 6).toFixed(2)}s"></span>`).join('');
  return `
  <div class="scene scene--celular" data-scene data-foam='${JSON.stringify(P.foam)}' data-twinkle='${JSON.stringify(P.twinkle)}' style="aspect-ratio:${P.w} / ${P.h}">
    <div class="scene__layer scene__layer--fundo"><img src="${P.base}?v=${ART_V}" alt="${esc(alt)}" fetchpriority="high" draggable="false"></div>
    <div class="scene__live" data-depth="0" data-seed="0">${fires}${pieces}</div>
    <div class="scene__lights" data-depth="0" data-seed="0" aria-hidden="true">${bulbs}</div>
    <canvas class="scene__foam" aria-hidden="true"></canvas>
    <canvas class="hero__embers" aria-hidden="true"></canvas>
  </div>`;
}

export function renderHero(s) {
  const i = s.info;
  const hero = s.gallery.find((g) => g.id === i.heroImageId && g.src);
  const status = openStatus(s.hours);
  const phone = hero && isPhoneLayout();
  return `
  ${phone ? phoneScene(hero.alt) : ''}
  ${hero && !phone ? `
  <div class="scene" data-scene data-foam='[[0.834,0.468],[0.648,0.095]]' data-twinkle='[[0.69,0.45,0.165,0.2],[0.824,0.455,0.165,0.2]]'>
    ${ART_PARTS.map((p, n) => `
    ${p.box
      ? `<img class="scene__layer scene__part" src="img/partes/${p.name}.webp?v=${ART_V}" alt="" aria-hidden="true" draggable="false" data-depth="${p.depth}" data-seed="${n * 1.9}" style="left:${p.box.x}%;top:${p.box.y}%;width:${p.box.w}%;height:${p.box.h}%">`
      : `<div class="scene__layer scene__layer--${p.name}" data-depth="${p.depth}" data-seed="${n * 1.9}"><img src="${esc(baseSrc(hero.src))}" alt="${esc(hero.alt)}" fetchpriority="high" draggable="false"></div>`}
    ${hasOverlay(p.name) ? `<div class="scene__live" data-depth="${p.depth}" data-seed="${n * 1.9}" data-group="${p.name}">${liveHtml(p.name)}</div>` : ''}`).join('')}
    <div class="scene__lights" data-depth="0" data-seed="0" aria-hidden="true">${bulbsHtml()}</div>
    <canvas class="scene__foam" aria-hidden="true"></canvas>
    <div class="scene__light" aria-hidden="true"></div>
    <canvas class="hero__embers" aria-hidden="true"></canvas>
  </div>` : ''}
  <h1 class="sr-only">${esc(i.name)}</h1>
  <div class="hero__bar container">
    <ul class="chips">
      <li>${icon('pin')} ${esc(placeLine(i.address))}</li>
      ${hasPrice(i.priceRange) ? `<li>${icon('tag')} ${esc(priceText(i.priceRange))} por pessoa</li>` : ''}
      <li class="${status ? (status.open ? 'is-open' : 'is-closed') : ''}">${icon('clock')} ${esc(status ? status.label : i.hoursNote || 'Horário a confirmar')}</li>
    </ul>
    <div class="hero__cta">
      <a class="btn btn--gold" href="#cardapio">Ver cardápio</a>
      ${hasInsta(i)
        ? `<a class="btn btn--ghost" href="${esc(i.instagram.url)}" target="_blank" rel="noopener">${icon('insta')}<span>@${esc(i.instagram.handle)}</span></a>`
        : `<a class="btn btn--ghost" href="#localizacao">${icon('route')}<span>Como chegar</span></a>`}
    </div>
  </div>`;
}

export function renderGallery(s) {
  const items = s.gallery.filter((g) => g.id !== s.info.heroImageId);
  const tiles = items.map((g, idx) => g.src
    ? `<figure class="tile reveal" data-idx="${idx}" data-leaf="tile" data-seed="${idx * 1.3}">
        <button class="tile__btn" type="button" data-open="${esc(g.id)}" aria-label="Ampliar: ${esc(g.label)}">
          <img src="${esc(g.src)}" alt="${esc(g.alt)}" loading="lazy">
        </button>
        <figcaption><span>${esc(g.label)}</span>${kindBadge(g)}</figcaption>
      </figure>`
    : `<figure class="tile tile--empty reveal" data-leaf="tile" data-seed="${idx * 1.3}">
        <div class="tile__ph">${icon('camera')}<span>Foto em breve</span></div>
        <figcaption><span>${esc(g.label)}</span></figcaption>
      </figure>`).join('');
  const missing = items.filter((g) => !g.src).length;
  return `
  <header class="section__head reveal">
    <p class="eyebrow">Galeria</p>
    <h2>Do fogo de chão para a mesa</h2>
    ${missing ? `<p class="muted">As fotos oficiais da casa estão chegando.${hasInsta(s.info) ? ` Enquanto isso, veja as publicações no <a href="${esc(s.info.instagram.url)}" target="_blank" rel="noopener">Instagram @${esc(s.info.instagram.handle)}</a>.` : ''}</p>` : ''}
  </header>
  <div class="gallery">${tiles}</div>`;
}

export function renderMenu(s) {
  const cats = s.menu;
  const total = cats.reduce((n, c) => n + c.items.length, 0);
  const tabs = cats.map((c, i) => `<button class="tab ${i === 0 ? 'is-active' : ''}" role="tab" type="button" aria-selected="${i === 0}" aria-controls="cat-${esc(c.id)}" id="tab-${esc(c.id)}" data-tab="${esc(c.id)}">${esc(c.name)}<span class="tab__n">${c.items.length}</span></button>`).join('');
  const panels = cats.map((c, i) => `
    <div class="menu__panel ${i === 0 ? 'is-active' : ''}" role="tabpanel" id="cat-${esc(c.id)}" aria-labelledby="tab-${esc(c.id)}" ${i === 0 ? '' : 'hidden'}>
      ${c.items.length ? `<ul class="dishes">${c.items.map((it) => `
        <li class="dish ${it.available ? '' : 'is-off'}">
          <div class="dish__main">
            <h3>${esc(it.name)}</h3>
            ${it.description ? `<p>${esc(it.description)}</p>` : ''}
            ${it.serves ? `<span class="dish__meta">Serve ${esc(it.serves)}</span>` : ''}
          </div>
          <span class="dish__line" aria-hidden="true"></span>
          <span class="dish__price">${it.available ? (formatPrice(it.price) || 'Consulte') : 'Indisponível'}</span>
        </li>`).join('')}</ul>`
      : `<div class="empty">${icon('flame')}<p>Itens de <strong>${esc(c.name)}</strong> em atualização.</p></div>`}
    </div>`).join('');
  return `
  <header class="section__head reveal">
    <p class="eyebrow">Cardápio</p>
    <h2>O que sai do nosso fogo</h2>
    <p class="muted">Faixa de preço: ${esc(priceText(s.info.priceRange))} por pessoa.${total ? '' : ' O cardápio completo será publicado em breve.'}</p>
  </header>
  <div class="menu card reveal">
    <div class="tabs" role="tablist" aria-label="Categorias do cardápio">${tabs}</div>
    ${panels}
  </div>`;
}

export function renderReviews(s) {
  const r = s.info.rating;
  const list = s.reviews.filter((x) => x.status === 'aprovada');
  return `
  <header class="section__head reveal">
    <p class="eyebrow">Avaliações</p>
    <h2>Quem provou, recomenda</h2>
  </header>
  <div class="reviews">
    <aside class="score card reveal">
      ${hasRating(r) ? `<span class="score__num" data-count="${r.average}">${formatRating(r.average)}</span>
      ${stars(r.average, { size: 'stars--lg' })}
      <p><strong>${r.count}</strong> avaliações</p>
      <p class="muted small">${esc(r.source)}</p>` : `${stars(5, { size: 'stars--lg' })}
      <p><strong>Seja o primeiro a avaliar</strong></p>
      <p class="muted small">Provou a costela? Conta pra gente aqui ao lado.</p>`}
    </aside>
    <div class="reviews__list">
      ${list.length ? list.map((x) => `
        <article class="review card reveal">
          <header><strong>${esc(x.author)}</strong>${stars(x.rating)}</header>
          <p>${esc(x.text)}</p>
          <footer class="muted small">${esc(x.source)} · ${esc(formatDate(x.date))}</footer>
        </article>`).join('')
      : `<div class="empty card reveal">${icon('chat')}<p>Os comentários dos clientes aparecerão aqui.</p></div>`}
    </div>
    <form class="review-form card reveal" id="review-form" novalidate>
      <h3>Deixe sua avaliação</h3>
      <fieldset class="rate" aria-label="Sua nota">
        ${[5, 4, 3, 2, 1].map((n) => `<input type="radio" id="rate-${n}" name="rating" value="${n}"><label for="rate-${n}" title="${n} estrela${n > 1 ? 's' : ''}">${icon('star')}</label>`).join('')}
      </fieldset>
      <label class="field"><span>Seu nome</span><input name="author" maxlength="60" autocomplete="name" required></label>
      <label class="field"><span>Comentário</span><textarea name="text" rows="3" maxlength="800" required></textarea></label>
      <p class="form-error" aria-live="assertive"></p>
      <button class="btn btn--gold" type="submit">Enviar avaliação</button>
      <p class="muted small">Sua avaliação passa por moderação antes de aparecer.</p>
    </form>
  </div>`;
}

export function renderLocation(s) {
  const a = s.info.address;
  const q = mapsQuery(a);
  return `
  <header class="section__head reveal">
    <p class="eyebrow">Localização</p>
    <h2>Em ${esc(a.city)}</h2>
  </header>
  <div class="location">
    <div class="map card reveal">
      <iframe title="Mapa: ${esc(fullAddress(a))}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"
        src="https://www.google.com/maps?q=${q}&output=embed"></iframe>
    </div>
    <div class="address card reveal">
      ${icon('pin')}
      <h3>${esc(a.street || `${a.city} – ${a.state}`)}</h3>
      ${a.street ? `<p>${esc([a.district, a.city].filter(Boolean).join(' · '))} – ${esc(a.state)}</p>` : '<p class="muted">Endereço completo a confirmar.</p>'}
      ${a.cep ? `<p class="muted">CEP ${esc(a.cep)}</p>` : ''}
      <div class="address__cta">
        <a class="btn btn--gold" href="https://www.google.com/maps/dir/?api=1&destination=${q}" target="_blank" rel="noopener">${icon('route')}<span>Traçar rota</span></a>
        <a class="btn btn--ghost" href="https://waze.com/ul?q=${q}&navigate=yes" target="_blank" rel="noopener">Abrir no Waze</a>
      </div>
    </div>
  </div>`;
}

export function renderContact(s) {
  const i = s.info;
  const wa = onlyDigits(i.whatsapp);
  const tel = onlyDigits(i.phone);
  const detailed = hasDetailedHours(s.hours);
  const status = openStatus(s.hours);
  return `
  <header class="section__head reveal">
    <p class="eyebrow">Contato</p>
    <h2>Fale com a ${esc(i.name)}</h2>
  </header>
  <div class="contact">
    <div class="card contact__card reveal">
      <h3>Fale com a gente</h3>
      <div class="contact__btns">
        ${wa ? `<a class="btn btn--gold" href="https://wa.me/${wa.startsWith('55') ? wa : `55${wa}`}" target="_blank" rel="noopener">${icon('chat')}<span>WhatsApp</span></a>` : ''}
        ${hasInsta(i) ? `<a class="btn ${wa ? 'btn--ghost' : 'btn--gold'}" href="https://ig.me/m/${esc(i.instagram.handle)}" target="_blank" rel="noopener">${icon('chat')}<span>Mensagem no Instagram</span></a>` : ''}
        ${!wa && !tel && !hasInsta(i) ? '<p class="muted">WhatsApp e telefone a confirmar.</p>' : ''}
        ${tel ? `<a class="btn btn--ghost" href="tel:+55${tel.replace(/^55/, '')}">${icon('phone')}<span>${esc(i.phone)}</span></a>` : ''}
      </div>
      <ul class="contact__list">
        ${hasInsta(i) ? `<li>${icon('insta')} <a href="${esc(i.instagram.url)}" target="_blank" rel="noopener">@${esc(i.instagram.handle)}</a></li>` : ''}
        <li>${icon('phone')} ${tel ? esc(i.phone) : '<span class="muted">Telefone a confirmar</span>'}</li>
        <li>${icon('pin')} ${esc(fullAddress(i.address))}</li>
      </ul>
    </div>
    <div class="card hours reveal">
      <h3>${icon('clock')} Horário de funcionamento</h3>
      ${status ? `<p class="status ${status.open ? 'is-open' : 'is-closed'}"><span class="dot"></span>${esc(status.label)}</p>` : ''}
      ${detailed
        ? `<dl class="hours__list">${hoursRows(s.hours).map((r) => `<div class="${r.today ? 'is-today' : ''}"><dt>${esc(r.day)}</dt><dd>${esc(r.value)}</dd></div>`).join('')}</dl>`
        : `<p class="hours__note">${esc(i.hoursNote || 'Horário a confirmar')}</p><p class="muted small">Horário por dia da semana a confirmar. Na dúvida, chame antes de ir.</p>`}
    </div>
  </div>`;
}

export function renderFooter(s) {
  return `
  <div class="container footer__in">
    <div class="brand">${icon('flame')}<span class="brand__name">${esc(s.info.name)}</span></div>
    <p class="muted small">${esc(fullAddress(s.info.address))}</p>
    <p class="muted small">© ${new Date().getFullYear()} ${esc(s.info.name)}</p>
  </div>`;
}

export function renderLightboxItem(img) {
  return `<img src="${esc(img.src)}" alt="${esc(img.alt)}"><p>${esc(img.label)} ${kindBadge(img)}${img.credit ? ` <span class="muted small">· ${esc(img.credit)}</span>` : ''}</p>`;
}
