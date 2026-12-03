// Funções pequenas usadas pela página pública e pelo painel.

export class ValidationError extends Error {
  constructor(message, field = null) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
  }
}

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapa texto antes de colocar no HTML (evita injeção de código). */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

export function uid(prefix = 'id') {
  const rnd = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rnd}`;
}

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 42.5 -> "R$ 42,50"; null -> "" */
export function formatPrice(value) {
  if (value === null || value === undefined || value === '') return '';
  const n = Number(value);
  return Number.isFinite(n) ? BRL.format(n) : '';
}

/** Igual a formatPrice, mas sem ",00" em valores redondos: 40 -> "R$ 40" */
export function formatPriceShort(value) {
  const s = formatPrice(value);
  return s.replace(/,00$/, '');
}

/** "42,50" | "R$ 42.50" | 42.5 -> 42.5; vazio -> null; inválido -> erro */
export function parsePrice(input) {
  if (input === null || input === undefined) return null;
  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input < 0) throw new ValidationError('Preço inválido.', 'price');
    return Math.round(input * 100) / 100;
  }
  const raw = String(input).replace(/R\$|\s/g, '');
  if (raw === '') return null;
  // aceita "1.234,56", "1234,56" e "1234.56"
  const normalized = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : raw;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    throw new ValidationError('Preço inválido. Use o formato 49,90.', 'price');
  }
  return Math.round(Number(normalized) * 100) / 100;
}

export function formatRating(n) {
  return Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function fullAddress(address) {
  const { street, district, city, state, cep } = address;
  const place = [street, [district, city].filter(Boolean).join(', ')].filter(Boolean).join(' – ');
  return [`${place}${state ? ` – ${state}` : ''}`, cep].filter(Boolean).join(', ');
}

export function mapsQuery(address) {
  const { street, district, city, state, cep } = address;
  return encodeURIComponent([street, district, `${city} - ${state}`, cep].filter(Boolean).join(', '));
}

export function onlyDigits(s) {
  return String(s ?? '').replace(/\D/g, '');
}

/** Só aceita imagem embutida (data:image/...), endereço https ou arquivo da pasta img/ do site. */
export function isSafeImageSrc(src) {
  if (typeof src !== 'string') return false;
  return /^data:image\/(png|jpe?g|webp|gif|avif);base64,/i.test(src)
    || /^https:\/\//i.test(src)
    || /^img\/[\w-]+\.(png|jpe?g|webp|gif|avif)$/i.test(src);
}

export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}
