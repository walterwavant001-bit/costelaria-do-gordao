// Ponto único de criação do repositório usado no navegador.
// Para trocar por banco de dados: troque BrowserBackend por
// new ApiBackend('https://sua-api.com', { token }).

import { Repository } from './repository.js?v=7';
import { BrowserBackend, MemoryBackend, loadPublishedFile } from './backends.js?v=7';

/** ?demo no endereço: abre com dados INVENTADOS (data/demo.json), só na memória. */
export const isDemo = typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo');

let instance = null;

export async function getRepository() {
  if (!instance) {
    instance = isDemo
      ? new Repository(new MemoryBackend(), { fallback: () => loadPublishedFile('data/demo.json') })
      : new Repository(new BrowserBackend(), { fallback: () => loadPublishedFile() });
    await instance.init();
  }
  return instance;
}

/** Faixa fixa avisando que a página está em modo demonstração. */
export function showDemoBanner() {
  if (!isDemo) return;
  const bar = document.createElement('div');
  bar.className = 'demo-bar';
  bar.setAttribute('role', 'note');
  bar.innerHTML = '<strong>DEMONSTRAÇÃO</strong> · cardápio, preços, horários, telefone e comentários são inventados. Nada é salvo. <a href="./">Ver versão real</a>';
  document.body.prepend(bar);
  document.body.classList.add('is-demo');
}
