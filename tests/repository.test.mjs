// Rodar: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Repository, normalizeState } from '../js/data/repository.js';
import { MemoryBackend } from '../js/data/backends.js';
import { parsePrice, formatPrice, esc, isSafeImageSrc } from '../js/utils.js';

async function repo(initial = null, fallback = null) {
  const r = new Repository(new MemoryBackend(initial), { fallback });
  await r.init();
  return r;
}

test('dados iniciais trazem só as informações confirmadas', async () => {
  const s = (await repo()).get();
  assert.equal(s.info.name, 'Costelaria do Gordão');
  assert.equal(s.info.address.city, 'Itapecerica da Serra');
  assert.equal(s.info.rating.average, null);
  assert.equal(s.info.rating.count, 0);
  assert.equal(s.info.phone, '');
  assert.deepEqual(s.menu.map((c) => c.name), ['Pratos principais', 'Carnes', 'Porções', 'Bebidas']);
  assert.ok(s.menu.every((c) => c.items.length === 0), 'nenhum prato inventado');
  assert.ok(s.gallery.every((g) => g.src === null), 'nenhuma foto inventada');
  assert.equal(s.reviews.length, 0);
});

test('preço: aceita formatos brasileiros e recusa lixo', () => {
  assert.equal(parsePrice('49,90'), 49.9);
  assert.equal(parsePrice('R$ 1.234,50'), 1234.5);
  assert.equal(parsePrice('12.5'), 12.5);
  assert.equal(parsePrice(''), null);
  assert.throws(() => parsePrice('abc'), /Preço inválido/);
  assert.throws(() => parsePrice(-3), /Preço inválido/);
  assert.match(formatPrice(49.9), /49,90/);
  assert.equal(formatPrice(null), '');
});

test('cardápio: adicionar, editar preço e remover item', async () => {
  const r = await repo();
  const id = await r.addMenuItem('carnes', { name: 'Item teste', price: '89,90', description: 'x' });
  let item = r.get().menu.find((c) => c.id === 'carnes').items[0];
  assert.equal(item.id, id);
  assert.equal(item.price, 89.9);
  await r.updateMenuItem('carnes', id, { price: '95' });
  item = r.get().menu.find((c) => c.id === 'carnes').items[0];
  assert.equal(item.price, 95);
  assert.equal(item.name, 'Item teste');
  await r.updateMenuItem('carnes', id, { price: '' });
  assert.equal(r.get().menu.find((c) => c.id === 'carnes').items[0].price, null, 'preço pode ficar "a consultar"');
  await r.removeMenuItem('carnes', id);
  assert.equal(r.get().menu.find((c) => c.id === 'carnes').items.length, 0);
});

test('cardápio: validações', async () => {
  const r = await repo();
  await assert.rejects(r.addMenuItem('carnes', { name: '' }), /Nome do prato/);
  await assert.rejects(r.addMenuItem('nao-existe', { name: 'x' }), /Categoria não encontrada/);
  await assert.rejects(r.addCategory('carnes'), /já existe/);
  const cat = await r.addCategory('Sobremesas');
  await r.addMenuItem(cat, { name: 'x' });
  await assert.rejects(r.removeCategory(cat), /Remova os itens/);
});

test('erro na validação não altera nada', async () => {
  const r = await repo();
  const before = r.get();
  await assert.rejects(r.updateInfo({ name: 'Novo', phone: '123' }), /Telefone inválido/);
  assert.deepEqual(r.get(), before);
});

test('erro ao gravar mantém o estado anterior', async () => {
  const backend = new MemoryBackend();
  const r = new Repository(backend);
  await r.init();
  backend.save = async () => { throw new Error('disco cheio'); };
  await assert.rejects(r.updateInfo({ tagline: 'nova' }), /disco cheio/);
  assert.equal(r.get().info.tagline, 'Costela de chão, assada devagar no fogo. E o chopp vem em dobro.');
});

test('informações: telefone, instagram, nota e faixa de preço', async () => {
  const r = await repo();
  await r.updateInfo({ phone: '(11) 4704-0000', instagram: '@obrasa56', priceRange: { min: '40', max: '120' }, rating: { average: '4,9', count: 49 } });
  const i = r.get().info;
  assert.equal(i.phone, '(11) 4704-0000');
  assert.equal(i.instagram.url, 'https://www.instagram.com/obrasa56/');
  await assert.rejects(r.updateInfo({ priceRange: { min: 200, max: 100 } }), /mínimo é maior/);
  await assert.rejects(r.updateInfo({ rating: { average: 6, count: 1 } }), /entre 0 e 5/);
  await assert.rejects(r.updateInfo({ instagram: 'nome com espaço' }), /Instagram inválido/);
  await assert.rejects(r.updateInfo({ address: { cep: '123' } }), /CEP inválido/);
});

test('horários', async () => {
  const r = await repo();
  await r.setHours([{ day: 5, open: '11:30', close: '23:00' }, { day: 1, closed: true }]);
  const h = r.get().hours;
  assert.deepEqual(h[5], { day: 5, open: '11:30', close: '23:00', closed: false });
  assert.equal(h[1].closed, true);
  await assert.rejects(r.setHours([{ day: 2, open: '25:00' }]), /abertura inválido/);
});

test('galeria: enviar foto, marcar como ilustrativa, foto principal e remoção', async () => {
  const r = await repo();
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  await r.updateImage('img-fachada', { src: png, kind: 'oficial', credit: 'Foto do estabelecimento' });
  await r.updateInfo({ heroImageId: 'img-fachada' });
  assert.equal(r.get().info.heroImageId, 'img-fachada');
  await assert.rejects(r.updateImage('img-fachada', { src: 'javascript:alert(1)' }), /Imagem inválida/);
  await assert.rejects(r.updateImage('img-fachada', { kind: 'falsa' }), /Tipo de foto/);
  const extra = await r.addImage({ label: 'Extra', src: png, kind: 'ilustrativa' });
  assert.equal(r.get().gallery.find((g) => g.id === extra).kind, 'ilustrativa');
  await r.moveImage(extra, -1);
  assert.equal(r.get().gallery.at(-2).id, extra);
  await r.removeImage(extra);
  assert.ok(!r.get().gallery.some((g) => g.id === extra));
  await r.removeImage('img-fachada'); // espaço fixo: só esvazia
  const f = r.get().gallery.find((g) => g.id === 'img-fachada');
  assert.equal(f.src, null);
  assert.equal(r.get().info.heroImageId, null);
});

test('avaliações: envio público fica pendente até aprovar', async () => {
  const r = await repo();
  const id = await r.addReview({ author: 'Cliente', rating: 5, text: 'Ótimo' });
  assert.equal(r.get().reviews[0].status, 'pendente');
  await r.setReviewStatus(id, 'aprovada');
  assert.equal(r.get().reviews[0].status, 'aprovada');
  await assert.rejects(r.addReview({ author: 'x', rating: 7, text: 'y' }), /1 a 5/);
  await assert.rejects(r.setReviewStatus(id, 'qualquer'), /Status inválido/);
  await r.removeReview(id);
  assert.equal(r.get().reviews.length, 0);
});

test('exportar e importar backup', async () => {
  const a = await repo();
  await a.addMenuItem('bebidas', { name: 'Bebida teste', price: '8' });
  const json = a.exportJSON();
  const b = await repo();
  await b.importJSON(json);
  assert.equal(b.get().menu.find((c) => c.id === 'bebidas').items[0].name, 'Bebida teste');
  await assert.rejects(b.importJSON('{quebrado'), /não é um JSON/);
  await assert.rejects(b.importJSON('{"x":1}'), /backup do site/);
});

test('arquivo publicado é usado quando não há nada salvo', async () => {
  const published = normalizeState(null);
  published.info.tagline = 'publicado';
  const r = await repo(null, async () => published);
  assert.equal(r.get().info.tagline, 'publicado');
});

test('dados antigos/incompletos são completados e fotos perigosas descartadas', () => {
  const s = normalizeState({ info: { name: 'X' }, gallery: [{ id: 'a', label: 'a', src: 'javascript:1' }] });
  assert.equal(s.info.address.city, 'Itapecerica da Serra');
  assert.equal(s.gallery[0].src, null);
  assert.equal(s.hours.length, 7);
});

test('escape de HTML e checagem de imagem', () => {
  assert.equal(esc('<img onerror=x>'), '&lt;img onerror=x&gt;');
  assert.ok(isSafeImageSrc('https://exemplo.com/a.jpg'));
  assert.ok(!isSafeImageSrc('http://exemplo.com/a.jpg'));
  assert.ok(!isSafeImageSrc('data:text/html;base64,AAA'));
  assert.ok(isSafeImageSrc('img/picanha-fatiada.webp'), 'foto da pasta do site');
  assert.ok(!isSafeImageSrc('img/../admin.html'), 'não sai da pasta img');
  assert.ok(!isSafeImageSrc('img/x.svg'), 'svg não é aceito');
});
