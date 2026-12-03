// Onde os dados ficam guardados.
// Todos os "backends" têm a mesma interface: load() / save(state) / clear().
// Para ligar num banco de dados de verdade, basta usar o ApiBackend
// (ou escrever outro com essas três funções) — o resto do sistema não muda.

const DB_NAME = 'costelaria-gordao';
const STORE = 'state';
const KEY = 'current';

/** Memória: usado nos testes. */
export class MemoryBackend {
  constructor(initial = null) { this.data = initial ? structuredClone(initial) : null; }
  async load() { return this.data ? structuredClone(this.data) : null; }
  async save(state) { this.data = structuredClone(state); }
  async clear() { this.data = null; }
}

/** Navegador: IndexedDB (aguenta fotos grandes), com localStorage de reserva. */
export class BrowserBackend {
  constructor() { this.dbPromise = null; }

  open() {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB indisponível')); return; }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this.dbPromise;
  }

  async tx(mode, fn) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const req = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(req?.result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error('Gravação cancelada (espaço cheio?)'));
    });
  }

  async load() {
    try {
      const v = await this.tx('readonly', (s) => s.get(KEY));
      if (v) return v;
    } catch { /* cai para o localStorage */ }
    try {
      const raw = localStorage.getItem(DB_NAME);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  async save(state) {
    try {
      await this.tx('readwrite', (s) => s.put(state, KEY));
      return;
    } catch (err) {
      try { localStorage.setItem(DB_NAME, JSON.stringify(state)); }
      catch { throw new Error('Não foi possível salvar: o armazenamento do navegador está cheio ou bloqueado.'); }
      console.warn('IndexedDB falhou, salvo no localStorage', err);
    }
  }

  async clear() {
    try { await this.tx('readwrite', (s) => s.delete(KEY)); } catch { /* ignora */ }
    try { localStorage.removeItem(DB_NAME); } catch { /* ignora */ }
  }
}

/**
 * Banco de dados futuro (API REST). Contrato esperado:
 *   GET  {baseUrl}/restaurante  -> JSON com o estado completo
 *   PUT  {baseUrl}/restaurante  -> grava o estado completo
 * Exige autenticação no servidor para gravar.
 */
export class ApiBackend {
  constructor(baseUrl, { token = null } = {}) { this.baseUrl = baseUrl.replace(/\/$/, ''); this.token = token; }
  headers() {
    const h = { 'Content-Type': 'application/json' };
    if (this.token) h.Authorization = `Bearer ${this.token}`;
    return h;
  }
  async load() {
    const res = await fetch(`${this.baseUrl}/restaurante`, { headers: this.headers() });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Erro ao carregar (${res.status})`);
    return res.json();
  }
  async save(state) {
    const res = await fetch(`${this.baseUrl}/restaurante`, { method: 'PUT', headers: this.headers(), body: JSON.stringify(state) });
    if (!res.ok) throw new Error(`Erro ao salvar (${res.status})`);
  }
  async clear() { throw new Error('Limpeza não é permitida pela API.'); }
}

/** Arquivo publicado (data/costelaria.json), só leitura. */
export async function loadPublishedFile(url = 'data/costelaria.json') {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}
