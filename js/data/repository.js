// Todas as regras de cadastro e edição ficam aqui.
// A página pública e o painel só falam com este repositório.

import { createDefaultState, SCHEMA_VERSION, REVIEW_STATUS, IMAGE_KINDS } from './schema.js?v=6';
import { ValidationError, uid, parsePrice, isSafeImageSrc } from '../utils.js?v=6';

const clone = (v) => structuredClone(v);
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function text(value, field, { max = 300, required = false, label = field } = {}) {
  const s = String(value ?? '').trim();
  if (required && !s) throw new ValidationError(`Preencha: ${label}.`, field);
  if (s.length > max) throw new ValidationError(`${label}: máximo de ${max} caracteres.`, field);
  return s;
}

/** Junta o que veio salvo com o modelo atual (campos novos ganham valor padrão). */
export function normalizeState(raw) {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  const s = {
    ...base,
    ...raw,
    info: {
      ...base.info,
      ...(raw.info || {}),
      address: { ...base.info.address, ...(raw.info?.address || {}) },
      priceRange: { ...base.info.priceRange, ...(raw.info?.priceRange || {}) },
      rating: { ...base.info.rating, ...(raw.info?.rating || {}) },
      instagram: { ...base.info.instagram, ...(raw.info?.instagram || {}) },
    },
  };
  s.hours = base.hours.map((h) => ({ ...h, ...((raw.hours || []).find((x) => x.day === h.day) || {}) }));
  s.gallery = Array.isArray(raw.gallery) ? raw.gallery.filter((g) => g && g.id) : base.gallery;
  s.gallery.forEach((g) => { if (g.src && !isSafeImageSrc(g.src)) g.src = null; });
  s.menu = Array.isArray(raw.menu) ? raw.menu.map((c) => ({ ...c, items: Array.isArray(c.items) ? c.items : [] })) : base.menu;
  s.reviews = Array.isArray(raw.reviews) ? raw.reviews : [];
  s.version = SCHEMA_VERSION;
  return s;
}

export class Repository {
  /**
   * @param {object} backend  load/save/clear
   * @param {{ fallback?: () => Promise<object|null> }} opts  dado publicado usado quando ainda não há nada salvo
   */
  constructor(backend, { fallback = null } = {}) {
    this.backend = backend;
    this.fallback = fallback;
    this.state = null;
    this.listeners = new Set();
  }

  async init() {
    let raw = null;
    try { raw = await this.backend.load(); }
    catch (err) { console.error('Falha ao carregar dados salvos', err); }
    if (!raw && this.fallback) raw = await this.fallback();
    this.state = normalizeState(raw);
    return this.get();
  }

  get() { return clone(this.state); }

  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  async commit(mutator) {
    if (!this.state) throw new Error('Repositório não iniciado.');
    const draft = clone(this.state);
    const result = mutator(draft);
    draft.updatedAt = new Date().toISOString();
    await this.backend.save(draft); // se falhar, o estado anterior continua valendo
    this.state = draft;
    this.listeners.forEach((fn) => fn(this.get()));
    return result;
  }

  // ---------- Informações ----------
  updateInfo(patch) {
    return this.commit((s) => {
      const i = s.info;
      if ('name' in patch) i.name = text(patch.name, 'name', { required: true, max: 80, label: 'Nome' });
      if ('category' in patch) i.category = text(patch.category, 'category', { required: true, max: 80, label: 'Categoria' });
      if ('tagline' in patch) i.tagline = text(patch.tagline, 'tagline', { max: 160, label: 'Frase de apresentação' });
      if ('hoursNote' in patch) i.hoursNote = text(patch.hoursNote, 'hoursNote', { max: 120, label: 'Observação de horário' });
      if (patch.address) {
        const a = patch.address;
        i.address = {
          street: text(a.street ?? i.address.street, 'street', { max: 120, label: 'Endereço' }),
          district: text(a.district ?? i.address.district, 'district', { max: 60, label: 'Bairro' }),
          city: text(a.city ?? i.address.city, 'city', { required: true, max: 60, label: 'Cidade' }),
          state: text(a.state ?? i.address.state, 'state', { required: true, max: 2, label: 'UF' }).toUpperCase(),
          cep: text(a.cep ?? i.address.cep, 'cep', { max: 9, label: 'CEP' }),
        };
        if (i.address.cep && !/^\d{5}-?\d{3}$/.test(i.address.cep)) throw new ValidationError('CEP inválido.', 'cep');
      }
      if (patch.priceRange) {
        const min = parsePrice(patch.priceRange.min);
        const max = parsePrice(patch.priceRange.max);
        if (min !== null && max !== null && min > max) throw new ValidationError('O preço mínimo é maior que o máximo.', 'priceMin');
        i.priceRange = { min, max };
      }
      if (patch.rating) {
        const avg = Number(String(patch.rating.average).replace(',', '.'));
        const count = Number(patch.rating.count);
        if (!(avg >= 0 && avg <= 5)) throw new ValidationError('A nota deve ficar entre 0 e 5.', 'ratingAverage');
        if (!Number.isInteger(count) || count < 0) throw new ValidationError('Total de avaliações inválido.', 'ratingCount');
        i.rating = { average: Math.round(avg * 10) / 10, count, source: text(patch.rating.source ?? i.rating.source, 'ratingSource', { max: 120, label: 'Fonte da nota' }) };
      }
      if ('instagram' in patch) {
        const handle = text(patch.instagram, 'instagram', { max: 30, label: 'Instagram' }).replace(/^@/, '');
        if (handle && !/^[a-z0-9._]+$/i.test(handle)) throw new ValidationError('Usuário do Instagram inválido.', 'instagram');
        i.instagram = { handle, url: handle ? `https://www.instagram.com/${handle}/` : '' };
      }
      for (const key of ['phone', 'whatsapp']) {
        if (key in patch) {
          const v = text(patch[key], key, { max: 20 });
          const digits = v.replace(/\D/g, '');
          if (v && (digits.length < 10 || digits.length > 13)) throw new ValidationError(`${key === 'phone' ? 'Telefone' : 'WhatsApp'} inválido. Use DDD + número.`, key);
          i[key] = v;
        }
      }
      if ('heroImageId' in patch) {
        if (patch.heroImageId && !s.gallery.some((g) => g.id === patch.heroImageId)) throw new ValidationError('Foto principal não encontrada.', 'heroImageId');
        i.heroImageId = patch.heroImageId || null;
      }
    });
  }

  // ---------- Horários ----------
  setHours(list) {
    return this.commit((s) => {
      s.hours = s.hours.map((h) => {
        const n = list.find((x) => Number(x.day) === h.day);
        if (!n) return h;
        const open = String(n.open || '').trim();
        const close = String(n.close || '').trim();
        if (open && !TIME_RE.test(open)) throw new ValidationError('Horário de abertura inválido.', `open-${h.day}`);
        if (close && !TIME_RE.test(close)) throw new ValidationError('Horário de fechamento inválido.', `close-${h.day}`);
        return { day: h.day, open, close, closed: Boolean(n.closed) };
      });
    });
  }

  // ---------- Galeria ----------
  addImage({ label, src = null, alt = '', kind = 'oficial', credit = '' }) {
    return this.commit((s) => {
      const img = { id: uid('img'), slot: null, label: text(label, 'label', { required: true, max: 60, label: 'Título da foto' }), src: null, alt: '', kind: 'oficial', credit: '' };
      applyImage(img, { src, alt, kind, credit });
      s.gallery.push(img);
      return img.id;
    });
  }

  updateImage(id, patch) {
    return this.commit((s) => {
      const img = s.gallery.find((g) => g.id === id);
      if (!img) throw new ValidationError('Foto não encontrada.');
      if ('label' in patch) img.label = text(patch.label, 'label', { required: true, max: 60, label: 'Título da foto' });
      applyImage(img, patch);
    });
  }

  removeImage(id) {
    return this.commit((s) => {
      const img = s.gallery.find((g) => g.id === id);
      if (!img) throw new ValidationError('Foto não encontrada.');
      if (img.slot) { img.src = null; img.credit = ''; } // espaços fixos só esvaziam
      else s.gallery = s.gallery.filter((g) => g.id !== id);
      if (s.info.heroImageId === id && (!img.slot || !img.src)) s.info.heroImageId = null;
    });
  }

  moveImage(id, delta) {
    return this.commit((s) => {
      const i = s.gallery.findIndex((g) => g.id === id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= s.gallery.length) return;
      [s.gallery[i], s.gallery[j]] = [s.gallery[j], s.gallery[i]];
    });
  }

  // ---------- Cardápio ----------
  addCategory(name) {
    return this.commit((s) => {
      const n = text(name, 'categoryName', { required: true, max: 40, label: 'Nome da categoria' });
      if (s.menu.some((c) => c.name.toLowerCase() === n.toLowerCase())) throw new ValidationError('Essa categoria já existe.', 'categoryName');
      const id = uid('cat');
      s.menu.push({ id, name: n, items: [] });
      return id;
    });
  }

  renameCategory(id, name) {
    return this.commit((s) => {
      const c = findCategory(s, id);
      c.name = text(name, 'categoryName', { required: true, max: 40, label: 'Nome da categoria' });
    });
  }

  removeCategory(id) {
    return this.commit((s) => {
      const c = findCategory(s, id);
      if (c.items.length) throw new ValidationError('Remova os itens da categoria antes de apagá-la.');
      s.menu = s.menu.filter((x) => x.id !== id);
    });
  }

  addMenuItem(categoryId, item) {
    return this.commit((s) => {
      const c = findCategory(s, categoryId);
      const it = { id: uid('item'), ...cleanItem(item) };
      c.items.push(it);
      return it.id;
    });
  }

  updateMenuItem(categoryId, itemId, patch) {
    return this.commit((s) => {
      const c = findCategory(s, categoryId);
      const idx = c.items.findIndex((x) => x.id === itemId);
      if (idx < 0) throw new ValidationError('Item não encontrado.');
      c.items[idx] = { ...c.items[idx], ...cleanItem({ ...c.items[idx], ...patch }) };
    });
  }

  removeMenuItem(categoryId, itemId) {
    return this.commit((s) => {
      const c = findCategory(s, categoryId);
      c.items = c.items.filter((x) => x.id !== itemId);
    });
  }

  // ---------- Avaliações ----------
  addReview(review, { status = 'pendente' } = {}) {
    return this.commit((s) => {
      const r = cleanReview(review);
      if (!REVIEW_STATUS.includes(status)) throw new ValidationError('Status inválido.');
      const id = uid('rev');
      s.reviews.unshift({ id, ...r, status, createdAt: new Date().toISOString() });
      return id;
    });
  }

  setReviewStatus(id, status) {
    return this.commit((s) => {
      if (!REVIEW_STATUS.includes(status)) throw new ValidationError('Status inválido.');
      const r = s.reviews.find((x) => x.id === id);
      if (!r) throw new ValidationError('Avaliação não encontrada.');
      r.status = status;
    });
  }

  removeReview(id) {
    return this.commit((s) => { s.reviews = s.reviews.filter((x) => x.id !== id); });
  }

  // ---------- Dados ----------
  exportJSON() { return JSON.stringify(this.state, null, 2); }

  async importJSON(json) {
    let raw;
    try { raw = typeof json === 'string' ? JSON.parse(json) : json; }
    catch { throw new ValidationError('Arquivo inválido: não é um JSON.'); }
    if (!raw || typeof raw !== 'object' || !raw.info) throw new ValidationError('Arquivo inválido: não parece um backup do site.');
    const next = normalizeState(raw);
    await this.backend.save(next);
    this.state = next;
    this.listeners.forEach((fn) => fn(this.get()));
  }

  async reset() {
    await this.backend.clear();
    this.state = normalizeState(this.fallback ? await this.fallback() : null);
    this.listeners.forEach((fn) => fn(this.get()));
  }
}

function findCategory(s, id) {
  const c = s.menu.find((x) => x.id === id);
  if (!c) throw new ValidationError('Categoria não encontrada.');
  return c;
}

function cleanItem(item) {
  return {
    name: text(item.name, 'itemName', { required: true, max: 80, label: 'Nome do prato' }),
    description: text(item.description, 'itemDescription', { max: 240, label: 'Descrição' }),
    price: parsePrice(item.price),
    serves: text(item.serves, 'itemServes', { max: 40, label: 'Serve' }),
    available: item.available !== false,
  };
}

function cleanReview(r) {
  const rating = Number(r.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new ValidationError('Escolha uma nota de 1 a 5 estrelas.', 'reviewRating');
  return {
    author: text(r.author, 'reviewAuthor', { required: true, max: 60, label: 'Nome' }),
    rating,
    text: text(r.text, 'reviewText', { required: true, max: 800, label: 'Comentário' }),
    source: text(r.source || 'Site', 'reviewSource', { max: 40, label: 'Origem' }),
    date: r.date && !Number.isNaN(new Date(r.date).getTime()) ? new Date(r.date).toISOString() : new Date().toISOString(),
  };
}

function applyImage(img, patch) {
  if ('src' in patch) {
    if (patch.src && !isSafeImageSrc(patch.src)) throw new ValidationError('Imagem inválida. Envie um arquivo de imagem ou um link https.', 'src');
    img.src = patch.src || null;
  }
  if ('alt' in patch) img.alt = text(patch.alt, 'alt', { max: 140, label: 'Descrição da foto' }) || img.label;
  if ('kind' in patch) {
    if (!IMAGE_KINDS.includes(patch.kind)) throw new ValidationError('Tipo de foto inválido.', 'kind');
    img.kind = patch.kind;
  }
  if ('credit' in patch) img.credit = text(patch.credit, 'credit', { max: 80, label: 'Crédito' });
}
