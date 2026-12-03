# Costelaria do Gordão — página do restaurante

Página pública (`index.html`) + painel de administração (`admin.html`).
HTML, CSS e JavaScript puros: não precisa instalar nada.

## Abrir no computador

```bash
cd costelaria-do-gordao
python3 -m http.server 5656
```

- Página: http://localhost:5656/
- Painel: http://localhost:5656/admin.html

(Precisa ser por servidor; abrir o arquivo com dois cliques não carrega os módulos JavaScript.)

## Testes

```bash
cd costelaria-do-gordao
node --test tests/repository.test.mjs
```

## Como publicar o que foi editado no painel

1. No painel, aba **Dados**, clique em **Baixar arquivo de publicação**.
2. Substitua `data/costelaria.json` pelo arquivo baixado.
3. Envie a pasta `costelaria-do-gordao/` para a hospedagem (Netlify, Vercel, GitHub Pages, Hostinger etc.).

Os visitantes leem `data/costelaria.json`. O que é editado no painel fica salvo
só no navegador de quem editou, até ser publicado.

## Estrutura

```
index.html            página pública
admin.html            painel (marcado como noindex)
css/styles.css        tema (preto, dourado, brasa) e animações
css/admin.css         estilos do painel
data/costelaria.json     dados publicados (lidos pelos visitantes)
js/app.js             página pública: monta as seções, galeria ampliada, abas, formulário
js/admin.js           painel: informações, horários, galeria, cardápio, avaliações, dados
js/utils.js           preço, escape de HTML, validação de imagem
js/components/
  sections.js         uma função por seção (topo, galeria, cardápio, avaliações, mapa, contato)
  ui.js               ícones, estrelas, animação ao rolar, contador, aviso, brasas do topo
  hours.js            "aberto agora" e tabela de horários
js/data/
  schema.js           dados iniciais (somente informações confirmadas)
  repository.js       todas as regras de cadastro/edição e validações
  backends.js         onde os dados ficam: navegador (IndexedDB), memória (testes), API (futuro)
  store.js            escolhe o armazenamento usado
tests/repository.test.mjs
```

## Ligar num banco de dados

Em `js/data/store.js`, troque `new BrowserBackend()` por
`new ApiBackend('https://sua-api', { token })`. A API precisa de
`GET /restaurante` e `PUT /restaurante` (estado completo em JSON).
O painel e a página não mudam.

**Antes de publicar o painel na internet**, ele precisa de login no servidor.
Hoje ele não tem senha, porque uma senha só no navegador não protege nada.
Até lá, use o painel só no seu computador e publique pelo arquivo `costelaria.json`.

## Regras de conteúdo

- Nenhum prato, preço, foto, telefone ou comentário foi inventado. Os espaços vazios mostram "em atualização", "a confirmar" ou "foto em breve".
- Fotos que não forem do restaurante devem ser marcadas como **ilustrativa**: a página mostra o aviso em cima da foto.
- Ainda sem nota: a página mostra "Seja o primeiro a avaliar" até a nota ser cadastrada no painel.
- Avaliações enviadas pelo site chegam como **pendentes** e só aparecem depois de publicadas no painel.
  Sem banco de dados, elas ficam no navegador de quem enviou; a coleta pública passa a funcionar de verdade quando a API for ligada.
