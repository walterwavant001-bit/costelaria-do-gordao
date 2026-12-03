// Painel de administração: cadastro e edição de tudo o que aparece na página.
import { getRepository, showDemoBanner, isDemo } from './data/store.js?v=6';
import { WEEKDAYS, IMAGE_KINDS, REVIEW_STATUS } from './data/schema.js?v=6';
import { esc, formatPrice, formatDate, ValidationError } from './utils.js?v=6';
import { toast, stars, icon } from './components/ui.js?v=6';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
let repo;
let state;
let tab = 'info';
let editing = null; // { cat, item } do prato em edição

const TABS = [
  ['info', 'Informações'], ['horarios', 'Horários'], ['galeria', 'Galeria'],
  ['cardapio', 'Cardápio'], ['avaliacoes', 'Avaliações'], ['dados', 'Dados'],
];

/** Executa uma ação, mostra erro de validação no campo e avisa o resultado. */
async function run(action, okMsg, form = null) {
  if (form) {
    $$('.has-error', form).forEach((el) => el.classList.remove('has-error'));
    const fe = $('.form-error', form);
    if (fe) fe.textContent = '';
  }
  try {
    const out = await action();
    if (okMsg) toast(okMsg);
    return out === undefined ? true : out; // sucesso nunca devolve undefined
  } catch (err) {
    if (err instanceof ValidationError) {
      if (form) {
        const fe = $('.form-error', form);
        if (fe) fe.textContent = err.message;
        const field = err.field && form.querySelector(`[name="${err.field}"]`);
        field?.closest('.field')?.classList.add('has-error');
        field?.focus();
      }
      toast(err.message, 'err');
    } else {
      console.error(err);
      toast(err.message || 'Algo deu errado. Tente novamente.', 'err');
    }
    return undefined;
  }
}

// ---------------- Telas ----------------
const views = {
  info() {
    const i = state.info;
    return `
    <form class="card panel" data-form="info" novalidate>
      <h2>Dados do estabelecimento</h2>
      <div class="grid2">
        <label class="field"><span>Nome *</span><input name="name" value="${esc(i.name)}" maxlength="80" required></label>
        <label class="field"><span>Categoria *</span><input name="category" value="${esc(i.category)}" maxlength="80" required></label>
      </div>
      <label class="field"><span>Frase de apresentação (opcional)</span><input name="tagline" value="${esc(i.tagline)}" maxlength="160" placeholder="Escreva só o que o restaurante aprovar"></label>
      <h3>Endereço</h3>
      <div class="grid2">
        <label class="field"><span>Rua e número *</span><input name="street" value="${esc(i.address.street)}" required></label>
        <label class="field"><span>Bairro</span><input name="district" value="${esc(i.address.district)}"></label>
        <label class="field"><span>Cidade *</span><input name="city" value="${esc(i.address.city)}" required></label>
        <div class="grid2">
          <label class="field"><span>UF *</span><input name="state" value="${esc(i.address.state)}" maxlength="2" required></label>
          <label class="field"><span>CEP</span><input name="cep" value="${esc(i.address.cep)}" maxlength="9" inputmode="numeric"></label>
        </div>
      </div>
      <h3>Preço e avaliação</h3>
      <div class="grid4">
        <label class="field"><span>Preço mínimo por pessoa</span><input name="priceMin" value="${i.priceRange.min ?? ''}" inputmode="decimal"></label>
        <label class="field"><span>Preço máximo por pessoa</span><input name="priceMax" value="${i.priceRange.max ?? ''}" inputmode="decimal"></label>
        <label class="field"><span>Nota média (0 a 5)</span><input name="ratingAverage" value="${String(i.rating.average).replace('.', ',')}" inputmode="decimal"></label>
        <label class="field"><span>Total de avaliações</span><input name="ratingCount" value="${i.rating.count}" inputmode="numeric"></label>
      </div>
      <label class="field"><span>Fonte da nota</span><input name="ratingSource" value="${esc(i.rating.source)}" maxlength="120"></label>
      <h3>Contato</h3>
      <div class="grid3">
        <label class="field"><span>Instagram</span><input name="instagram" value="@${esc(i.instagram.handle)}"></label>
        <label class="field"><span>Telefone</span><input name="phone" value="${esc(i.phone)}" inputmode="tel" placeholder="Ainda não confirmado"></label>
        <label class="field"><span>WhatsApp</span><input name="whatsapp" value="${esc(i.whatsapp)}" inputmode="tel" placeholder="Ainda não confirmado"></label>
      </div>
      <p class="form-error" aria-live="assertive"></p>
      <div class="actions"><button class="btn btn--gold" type="submit">Salvar informações</button></div>
    </form>`;
  },

  horarios() {
    return `
    <form class="card panel" data-form="horarios" novalidate>
      <h2>Horário de funcionamento</h2>
      <label class="field"><span>Observação geral (aparece enquanto os horários por dia não forem preenchidos)</span>
        <input name="hoursNote" value="${esc(state.info.hoursNote)}" maxlength="120"></label>
      <div class="hours-edit">
        ${[1, 2, 3, 4, 5, 6, 0].map((d) => {
          const h = state.hours[d];
          return `<div class="hours-row" data-day="${d}">
            <strong>${WEEKDAYS[d]}</strong>
            <label class="field"><span>Abre</span><input type="time" name="open-${d}" value="${esc(h.open)}" ${h.closed ? 'disabled' : ''}></label>
            <label class="field"><span>Fecha</span><input type="time" name="close-${d}" value="${esc(h.close)}" ${h.closed ? 'disabled' : ''}></label>
            <label class="check"><input type="checkbox" name="closed-${d}" ${h.closed ? 'checked' : ''}> Fechado</label>
          </div>`;
        }).join('')}
      </div>
      <p class="muted small">Deixe em branco o que ainda não foi confirmado. A página mostra "A confirmar".</p>
      <p class="form-error" aria-live="assertive"></p>
      <div class="actions"><button class="btn btn--gold" type="submit">Salvar horários</button></div>
    </form>`;
  },

  galeria() {
    return `
    <div class="card panel">
      <h2>Galeria de fotos</h2>
      <p class="muted">Use fotos reais do restaurante, com autorização. Se uma foto não for do restaurante, marque como <strong>ilustrativa</strong>: a página mostra esse aviso em cima dela.</p>
      <div class="admin-gallery">
        ${state.gallery.map((g, idx) => `
        <article class="admin-photo" data-id="${esc(g.id)}">
          <div class="admin-photo__img">
            ${g.src ? `<img src="${esc(g.src)}" alt="${esc(g.alt)}">` : `<div class="tile__ph">${icon('camera')}<span>Sem foto</span></div>`}
            ${state.info.heroImageId === g.id ? '<span class="badge badge--ok hero-flag">Foto principal</span>' : ''}
          </div>
          <label class="field"><span>Título</span><input data-img-field="label" value="${esc(g.label)}" maxlength="60"></label>
          <label class="field"><span>Descrição (para acessibilidade)</span><input data-img-field="alt" value="${esc(g.alt)}" maxlength="140"></label>
          <div class="grid2">
            <label class="field"><span>Tipo</span><select data-img-field="kind">${IMAGE_KINDS.map((k) => `<option value="${k}" ${g.kind === k ? 'selected' : ''}>${k === 'oficial' ? 'Foto oficial' : 'Ilustrativa'}</option>`).join('')}</select></label>
            <label class="field"><span>Crédito</span><input data-img-field="credit" value="${esc(g.credit)}" maxlength="80" placeholder="Ex.: foto do restaurante"></label>
          </div>
          <div class="row-actions">
            <label class="btn btn--ghost btn--sm file-btn">${icon('camera')}<span>${g.src ? 'Trocar foto' : 'Enviar foto'}</span><input type="file" accept="image/*" data-upload hidden></label>
            ${g.src ? `<button class="btn btn--ghost btn--sm" type="button" data-act="hero">Usar no topo</button>` : ''}
            <button class="btn btn--ghost btn--sm" type="button" data-act="up" ${idx === 0 ? 'disabled' : ''} aria-label="Mover para a esquerda">${icon('left')}</button>
            <button class="btn btn--ghost btn--sm" type="button" data-act="down" ${idx === state.gallery.length - 1 ? 'disabled' : ''} aria-label="Mover para a direita">${icon('right')}</button>
            ${g.src || !g.slot ? `<button class="btn btn--danger btn--sm" type="button" data-act="remove">${g.slot ? 'Tirar foto' : 'Apagar'}</button>` : ''}
          </div>
        </article>`).join('')}
      </div>
      <form class="inline-form" data-form="new-photo" novalidate>
        <label class="field"><span>Novo espaço de foto</span><input name="label" placeholder="Ex.: Sobremesa" maxlength="60"></label>
        <button class="btn btn--gold" type="submit">Adicionar espaço</button>
        <p class="form-error" aria-live="assertive"></p>
      </form>
    </div>`;
  },

  cardapio() {
    return `
    <div class="card panel">
      <h2>Cardápio</h2>
      <p class="muted">Cadastre apenas pratos e preços confirmados pelo restaurante. Sem preço, a página mostra "Consulte".</p>
      ${state.menu.map((c) => `
      <section class="admin-cat" data-cat="${esc(c.id)}">
        <header class="admin-cat__head">
          <input class="admin-cat__name" value="${esc(c.name)}" data-cat-name aria-label="Nome da categoria" maxlength="40">
          <span class="muted small">${c.items.length} ${c.items.length === 1 ? 'item' : 'itens'}</span>
          <button class="btn btn--danger btn--sm" type="button" data-act="remove-cat">Apagar categoria</button>
        </header>
        ${c.items.length ? `<ul class="admin-items">${c.items.map((it) => editing && editing.item === it.id
          ? `<li>${itemForm(c.id, it)}</li>`
          : `<li class="admin-item ${it.available ? '' : 'is-off'}" data-item="${esc(it.id)}">
              <div><strong>${esc(it.name)}</strong>${it.description ? `<p class="muted small">${esc(it.description)}</p>` : ''}</div>
              <span class="price">${formatPrice(it.price) || '<span class="muted">sem preço</span>'}</span>
              <div class="row-actions">
                <button class="btn btn--ghost btn--sm" type="button" data-act="toggle">${it.available ? 'Indisponível' : 'Disponível'}</button>
                <button class="btn btn--ghost btn--sm" type="button" data-act="edit">Editar</button>
                <button class="btn btn--danger btn--sm" type="button" data-act="remove-item">Apagar</button>
              </div>
            </li>`).join('')}</ul>` : '<p class="muted small">Nenhum item cadastrado.</p>'}
        ${editing && editing.cat === c.id && editing.item === null ? itemForm(c.id) : `<button class="btn btn--ghost btn--sm" type="button" data-act="add-item">+ Adicionar item</button>`}
      </section>`).join('')}
      <form class="inline-form" data-form="new-cat" novalidate>
        <label class="field"><span>Nova categoria</span><input name="categoryName" placeholder="Ex.: Sobremesas" maxlength="40"></label>
        <button class="btn btn--gold" type="submit">Criar categoria</button>
        <p class="form-error" aria-live="assertive"></p>
      </form>
    </div>`;
  },

  avaliacoes() {
    const order = { pendente: 0, aprovada: 1, oculta: 2 };
    const list = [...state.reviews].sort((a, b) => order[a.status] - order[b.status]);
    const label = { pendente: 'Pendente', aprovada: 'Publicada', oculta: 'Oculta' };
    const cls = { pendente: 'badge--warn', aprovada: 'badge--ok', oculta: 'badge--bad' };
    return `
    <div class="card panel">
      <h2>Avaliações</h2>
      <p class="muted">A nota geral (${String(state.info.rating.average).replace('.', ',')} em ${state.info.rating.count} avaliações) é editada na aba Informações. Aqui ficam os comentários: os enviados pelo site chegam como <strong>pendentes</strong> e só aparecem depois de publicados.</p>
      ${list.length ? `<ul class="admin-reviews">${list.map((r) => `
        <li class="admin-review" data-review="${esc(r.id)}">
          <header><strong>${esc(r.author)}</strong> ${stars(r.rating)} <span class="badge ${cls[r.status]}">${label[r.status]}</span></header>
          <p>${esc(r.text)}</p>
          <p class="muted small">${esc(r.source)} · ${esc(formatDate(r.date))}</p>
          <div class="row-actions">
            ${REVIEW_STATUS.filter((s) => s !== r.status && s !== 'pendente').map((s) => `<button class="btn btn--ghost btn--sm" type="button" data-act="status" data-status="${s}">${s === 'aprovada' ? 'Publicar' : 'Ocultar'}</button>`).join('')}
            <button class="btn btn--danger btn--sm" type="button" data-act="remove-review">Apagar</button>
          </div>
        </li>`).join('')}</ul>` : '<p class="muted">Nenhum comentário ainda.</p>'}
      <form class="sub-form" data-form="new-review" novalidate>
        <h3>Cadastrar comentário recebido</h3>
        <p class="muted small">Use para registrar um comentário real (por exemplo, do Google ou do Instagram), com o nome que o cliente usou.</p>
        <div class="grid3">
          <label class="field"><span>Nome *</span><input name="reviewAuthor" maxlength="60"></label>
          <label class="field"><span>Nota *</span><select name="reviewRating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${n} estrela${n > 1 ? 's' : ''}</option>`).join('')}</select></label>
          <label class="field"><span>Origem</span><input name="reviewSource" placeholder="Google, Instagram..." maxlength="40"></label>
        </div>
        <div class="grid2">
          <label class="field"><span>Comentário *</span><textarea name="reviewText" maxlength="800"></textarea></label>
          <label class="field"><span>Data</span><input type="date" name="reviewDate"></label>
        </div>
        <p class="form-error" aria-live="assertive"></p>
        <button class="btn btn--gold" type="submit">Salvar e publicar</button>
      </form>
    </div>`;
  },

  dados() {
    return `
    <div class="card panel">
      <h2>Dados e publicação</h2>
      <p>As alterações ficam salvas <strong>neste navegador</strong>. Para que todos os visitantes vejam:</p>
      <ol class="steps">
        <li>Clique em <strong>Baixar arquivo de publicação</strong>.</li>
        <li>Coloque o arquivo <code>costelaria.json</code> dentro da pasta <code>data/</code> do site, substituindo o anterior.</li>
        <li>Envie a pasta do site para a hospedagem.</li>
      </ol>
      <div class="row-actions">
        <button class="btn btn--gold" type="button" data-act="export">Baixar arquivo de publicação</button>
        <label class="btn btn--ghost file-btn">Restaurar de um arquivo<input type="file" accept="application/json,.json" data-import hidden></label>
        <button class="btn btn--danger" type="button" data-act="reset">Descartar alterações deste navegador</button>
      </div>
      <p class="muted small">Última alteração: ${state.updatedAt ? esc(new Date(state.updatedAt).toLocaleString('pt-BR')) : 'nenhuma'}</p>
      <p class="muted small">Quando houver banco de dados, troque o armazenamento em <code>js/data/store.js</code> pelo <code>ApiBackend</code>; este painel continua igual.</p>
    </div>`;
  },
};

function itemForm(catId, it = null) {
  return `
  <form class="sub-form" data-form="item" data-cat="${esc(catId)}" data-item="${it ? esc(it.id) : ''}" novalidate>
    <div class="grid3">
      <label class="field"><span>Nome *</span><input name="itemName" value="${esc(it?.name ?? '')}" maxlength="80"></label>
      <label class="field"><span>Preço (R$)</span><input name="price" value="${it?.price != null ? String(it.price.toFixed(2)).replace('.', ',') : ''}" inputmode="decimal" placeholder="Ex.: 89,90"></label>
      <label class="field"><span>Serve</span><input name="itemServes" value="${esc(it?.serves ?? '')}" maxlength="40" placeholder="Ex.: 2 pessoas"></label>
    </div>
    <label class="field"><span>Descrição</span><textarea name="itemDescription" maxlength="240" rows="2">${esc(it?.description ?? '')}</textarea></label>
    <p class="form-error" aria-live="assertive"></p>
    <div class="row-actions">
      <button class="btn btn--gold btn--sm" type="submit">${it ? 'Salvar item' : 'Adicionar'}</button>
      <button class="btn btn--ghost btn--sm" type="button" data-act="cancel">Cancelar</button>
    </div>
  </form>`;
}

function render() {
  $('#tabs').innerHTML = TABS.map(([id, label]) => `<button type="button" role="tab" class="tab ${tab === id ? 'is-active' : ''}" aria-selected="${tab === id}" data-tab="${id}">${label}</button>`).join('');
  $('#view').innerHTML = views[tab]();
  $('#view').firstElementChild?.classList.add('enter');
  $('#site-name').textContent = state.info.name;
}

// ---------------- Imagens ----------------
const MAX_FILE = 15 * 1024 * 1024;

/** Reduz a foto (máx. 1600 px, JPEG) para caber no armazenamento e carregar rápido. */
function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) { reject(new ValidationError('Escolha um arquivo de imagem.')); return; }
    if (file.size > MAX_FILE) { reject(new ValidationError('Imagem muito grande (máx. 15 MB).')); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new ValidationError('Não foi possível ler essa imagem.')); };
    img.src = url;
  });
}

// ---------------- Eventos ----------------
function bind() {
  $('#tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    tab = b.dataset.tab; editing = null;
    history.replaceState(null, '', `#${tab}`);
    render();
  });

  const view = $('#view');

  view.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);
    const g = (k) => fd.get(k) ?? '';
    switch (form.dataset.form) {
      case 'info':
        await run(() => repo.updateInfo({
          name: g('name'), category: g('category'), tagline: g('tagline'),
          address: { street: g('street'), district: g('district'), city: g('city'), state: g('state'), cep: g('cep') },
          priceRange: { min: g('priceMin'), max: g('priceMax') },
          rating: { average: g('ratingAverage'), count: Number(g('ratingCount')), source: g('ratingSource') },
          instagram: g('instagram'), phone: g('phone'), whatsapp: g('whatsapp'),
        }), 'Informações salvas.', form);
        break;
      case 'horarios': {
        const list = WEEKDAYS.map((_, d) => ({ day: d, open: g(`open-${d}`), close: g(`close-${d}`), closed: fd.has(`closed-${d}`) }));
        if (await run(() => repo.setHours(list), null, form)) {
          await run(() => repo.updateInfo({ hoursNote: g('hoursNote') }), 'Horários salvos.', form);
        }
        break;
      }
      case 'new-photo':
        if (await run(() => repo.addImage({ label: g('label') }), 'Espaço criado. Agora envie a foto.', form)) form.reset();
        break;
      case 'new-cat':
        if (await run(() => repo.addCategory(g('categoryName')), 'Categoria criada.', form)) form.reset();
        break;
      case 'item': {
        const data = { name: g('itemName'), price: g('price'), description: g('itemDescription'), serves: g('itemServes') };
        const { cat, item } = form.dataset;
        const res = await run(() => (item ? repo.updateMenuItem(cat, item, data) : repo.addMenuItem(cat, data)), item ? 'Item atualizado.' : 'Item adicionado.', form);
        if (res !== undefined) { editing = null; render(); }
        break;
      }
      case 'new-review':
        if (await run(() => repo.addReview({ author: g('reviewAuthor'), rating: Number(g('reviewRating')), text: g('reviewText'), source: g('reviewSource') || 'Outro', date: g('reviewDate') || undefined }, { status: 'aprovada' }), 'Comentário publicado.', form)) form.reset();
        break;
      default:
    }
  });

  view.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    const photo = b.closest('[data-id]')?.dataset.id;
    const cat = b.closest('[data-cat]')?.dataset.cat;
    const item = b.closest('[data-item]')?.dataset.item;
    const review = b.closest('[data-review]')?.dataset.review;
    switch (act) {
      case 'hero': await run(() => repo.updateInfo({ heroImageId: photo }), 'Foto definida no topo da página.'); break;
      case 'up': await run(() => repo.moveImage(photo, -1)); break;
      case 'down': await run(() => repo.moveImage(photo, 1)); break;
      case 'remove': if (confirm('Remover esta foto?')) await run(() => repo.removeImage(photo), 'Foto removida.'); break;
      case 'add-item': editing = { cat, item: null }; render(); $('[data-form="item"] input')?.focus(); break;
      case 'edit': editing = { cat, item }; render(); $('[data-form="item"] input')?.focus(); break;
      case 'cancel': editing = null; render(); break;
      case 'toggle': {
        const it = state.menu.find((c) => c.id === cat).items.find((x) => x.id === item);
        await run(() => repo.updateMenuItem(cat, item, { available: !it.available }), it.available ? 'Marcado como indisponível.' : 'Marcado como disponível.');
        break;
      }
      case 'remove-item': if (confirm('Apagar este item do cardápio?')) await run(() => repo.removeMenuItem(cat, item), 'Item apagado.'); break;
      case 'remove-cat': if (confirm('Apagar esta categoria?')) await run(() => repo.removeCategory(cat), 'Categoria apagada.'); break;
      case 'status': await run(() => repo.setReviewStatus(review, b.dataset.status), b.dataset.status === 'aprovada' ? 'Comentário publicado.' : 'Comentário ocultado.'); break;
      case 'remove-review': if (confirm('Apagar este comentário?')) await run(() => repo.removeReview(review), 'Comentário apagado.'); break;
      case 'export': {
        const blob = new Blob([repo.exportJSON()], { type: 'application/json' });
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'costelaria.json' });
        a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        toast('Arquivo costelaria.json gerado.');
        break;
      }
      case 'reset':
        if (confirm('Descartar tudo o que foi alterado neste navegador? Faça antes o download do arquivo se quiser guardar.')) await run(() => repo.reset(), 'Alterações descartadas.');
        break;
      default:
    }
  });

  // salva campos da foto e nome da categoria ao sair do campo
  view.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.matches('[data-img-field]')) {
      const id = t.closest('[data-id]').dataset.id;
      await run(() => repo.updateImage(id, { [t.dataset.imgField]: t.value }), 'Foto atualizada.');
    } else if (t.matches('[data-upload]')) {
      const id = t.closest('[data-id]').dataset.id;
      const file = t.files[0];
      if (!file) return;
      await run(async () => repo.updateImage(id, { src: await fileToDataUrl(file) }), 'Foto enviada.');
    } else if (t.matches('[data-cat-name]')) {
      await run(() => repo.renameCategory(t.closest('[data-cat]').dataset.cat, t.value), 'Categoria renomeada.');
    } else if (t.matches('[data-import]')) {
      const file = t.files[0];
      if (!file) return;
      await run(async () => repo.importJSON(await file.text()), 'Dados restaurados.');
    } else if (t.matches('input[type=checkbox][name^="closed-"]')) {
      const row = t.closest('.hours-row');
      $$('input[type=time]', row).forEach((inp) => { inp.disabled = t.checked; });
    }
  });
}

async function start() {
  try {
    repo = await getRepository();
    state = repo.get();
    repo.subscribe((s) => { state = s; if (!editing) render(); });
    const fromHash = location.hash.slice(1);
    if (TABS.some(([id]) => id === fromHash)) tab = fromHash;
    bind();
    render();
    showDemoBanner();
    if (isDemo) $('.admin-top a[href="./"]').href = './?demo';
  } catch (err) {
    console.error(err);
    $('#view').innerHTML = '<div class="card panel"><p class="form-error">Não foi possível abrir o painel. Recarregue a página.</p></div>';
  }
}

start();
