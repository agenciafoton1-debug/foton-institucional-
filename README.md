# Landing Page Fóton

> **Dez/2026:** o site virou a Landing Page Fóton, página única com visual próprio (diferente do blog): `src/site.html` + `css/lp.css`, seções problema, como funciona, serviços, preços, por que a Fóton, dúvidas e contato com formulário. Blog, artigos e prévias do painel usam `src/paginas.html` + `css/style.css`. Fotos de negócios: coloque `salao.jpg`, `oficina.jpg` e `loja.jpg` em `img/lp/` e ligue `fotosNegocios: true` em `js/config.js`. `/sobre/`, `/servicos/`, `/planos/` e `/contato/` redirecionam (301) para a seção correspondente. O blog e o glossário estão fora do ar (`blog: false` em `js/config.js`); os artigos e termos continuam no banco e no painel `/admin`. Depoimentos: preencha o array `DEPOIMENTOS` em `js/app.js` e a seção aparece sozinha. Endereço e CNPJ: campos `endereco` e `cnpj` em `js/config.js`.

Site estático (HTML, CSS e JavaScript puro). Cada página e cada artigo tem endereço próprio (`/sobre/`, `/planos/`, `/blog/<slug>/` etc.). As animações usam Canvas 2D, GSAP e ScrollTrigger, todos dentro do projeto (`js/vendor/`). Pode ser publicado de dois jeitos: **estático** (só os HTML, como hoje no Netlify) ou **com servidor** (Node + Postgres), que adiciona o painel em `/admin`, os artigos no banco e os contatos salvos. Veja a seção "Servidor, banco e painel".

## Como as páginas são geradas

Os HTML de cada página são gerados por um script Node sem dependências:

```
node tools/build.mjs
```

Ele lê `src/site.html` (o modelo), `js/config.js` e `js/posts.js`, e escreve `index.html`, `sobre/`, `servicos/`, `planos/`, `blog/`, `contato/`, uma pasta por artigo em `blog/<slug>/`, `404.html`, `sitemap.xml` e `robots.txt`, cada página com título, descrição, canonical, Open Graph e JSON-LD próprios.

**Edite sempre `src/site.html`, `js/posts.js` e `js/config.js`, nunca os HTML gerados.** Depois de qualquer mudança, rode o comando acima e publique a pasta inteira. Para criar um artigo, adicione um objeto em `js/posts.js` (o campo `s` vira o endereço) e rode o build.

Links antigos com `#` (por exemplo `/#planos` ou `/#post/slug`) são redirecionados para o endereço novo.

## Antes de publicar

1. Em `js/config.js`, confira o e-mail, o Instagram e o canal de atendimento (veja abaixo).
2. Se o endereço final não for `https://foton.onrender.com`, troque o campo `site` em `js/config.js` e rode o build: canonical, Open Graph, sitemap e robots são atualizados juntos.

### Canal de atendimento: Instagram ou WhatsApp

O campo `atendimento` em `js/config.js` decide para onde vão todos os botões de contato, inclusive os dos planos.

- `'instagram'` (atual): abre a conversa (`ig.me`) no celular e o perfil no computador.
- `'whatsapp'`: volta ao funcionamento anterior, com a mensagem pronta e o mini formulário.

Para voltar ao WhatsApp, preencha `whatsapp` e `whatsappExibicao`, troque `atendimento` para `'whatsapp'` e rode `node tools/build.mjs`.

## Rodar no computador

Abra um terminal na pasta do projeto e rode:

```
python3 -m http.server 8080
```

Depois abra http://localhost:8080.

## Publicar no Render (grátis)

**Opção A, pelo GitHub:**

1. Envie esta pasta para um repositório no GitHub.
2. No Render, clique em New, depois em Blueprint, e escolha o repositório. O arquivo `render.yaml` já configura um Static Site com cache.
3. Se preferir criar à mão, use New, depois Static Site. Deixe o Build Command vazio (os HTML já vão gerados) e use `.` como Publish Directory.

**Domínio próprio:** em Settings, depois Custom Domains, adicione o `.com.br` e aponte o DNS conforme as instruções do Render.

## Onde mudar cada coisa

| O quê | Arquivo |
|---|---|
| Contatos, redes, nome, endereço do site | `js/config.js` |
| Textos e estrutura das páginas | `src/site.html` (depois rode o build) |
| Gerador das páginas, títulos e descrições | `tools/build.mjs` |
| Visual do artigo, cards e listagem | `js/render.js` |
| Cores e fontes | topo de `css/style.css` (variáveis `--brand`, `--night` etc.) |
| Serviços, planos, preços, FAQ | arrays no topo de `js/app.js` |
| Artigos do blog | `js/posts.js` |
| Laboratório quântico (topo) | `js/hero.js` |
| Jornada do fóton (scroll) | `js/story.js` |
| Animações de interface (GSAP) | `js/motion.js` |

## Acessibilidade e fallback

- Com "reduzir movimento" ligado no sistema, as animações param. A jornada vira quatro etapas estáticas, e todo o conteúdo continua visível.
- Se o GSAP não carregar, o site continua funcionando. A jornada usa a própria rolagem, e nada fica escondido.

## Servidor, banco e painel (dez/2026)

Com o servidor, os artigos ficam no banco Postgres e são editados pelo painel em `/admin`. As páginas continuam saindo do mesmo modelo (`src/site.html` + `js/render.js`), então o visual e as animações são os mesmos.

**O que o servidor faz**

| Recurso | Onde |
|---|---|
| Site e blog gerados com os artigos do banco (refaz sozinho ao publicar e na hora de um agendado) | `server/content.mjs`, `tools/pages.mjs` |
| Painel: artigos (rascunho, publicar, agendar, prévia celular/computador, histórico de 30 versões, SEO), imagens, contatos, usuários | `admin/`, `server/admin-api.mjs` |
| Login com senha (bcrypt), sessão em cookie HttpOnly, limite de tentativas, níveis admin e editor | `server/auth.mjs` |
| Formulário de contato salvo no banco, anti-robô, aviso por e-mail opcional, exportação CSV | `server/leads.mjs` |
| `sitemap.xml`, `rss.xml`, `robots.txt` e `js/posts.js` gerados do banco | `server/content.mjs` |
| API pública de leitura: `GET /api/posts`, `GET /api/posts/<slug>` | `server/index.mjs` |
| Imagens enviadas viram WebP (até 1920 px) e ficam no banco, servidas em `/media/<id>/<nome>` | `server/admin-api.mjs` |
| Trocar o endereço de um artigo publicado deixa o antigo redirecionando (301) | `slug_redirects` |

Na primeira subida, as tabelas são criadas (`server/schema.sql`) e os 10 artigos de `js/posts.js` são importados com os mesmos endereços. Depois disso, **os artigos passam a ser editados só pelo painel**; `js/posts.js` fica como cópia para a versão estática.

**Variáveis de ambiente**

| Variável | Para quê |
|---|---|
| `DATABASE_URL` | Endereço do Postgres (obrigatória) |
| `SITE_URL` | Endereço final, ex. `https://www.fotonpublicidade.com.br` (canonical, sitemap, RSS) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Cria o primeiro administrador se o banco não tiver usuários (senha com 8+ caracteres) |
| `LEAD_NOTIFY_TO`, `SMTP_URL`, `MAIL_FROM` | Opcional: e-mail de aviso a cada contato novo |
| `MIGRATE_FROM_URL` | Só na troca de banco: endereço do banco antigo. Na subida, se o banco novo estiver vazio, tudo é copiado. Apague depois. |
| `NODE_ENV=production` | Cookie de sessão só em HTTPS |

**Rodar no computador**

```
npm install
DATABASE_URL=postgres://usuario@localhost:5432/foton ADMIN_EMAIL=voce@exemplo.com ADMIN_PASSWORD=uma-senha-longa npm start
```

Abra http://localhost:3000 (site) e http://localhost:3000/admin (painel).

**Publicar no Render:** o `render.yaml` cria o Web Service (Node) e o Postgres. Em New > Blueprint, escolha o repositório e preencha `SITE_URL`, `ADMIN_EMAIL` e `ADMIN_PASSWORD`. Custo aproximado: US$ 7 (servidor) + US$ 6 (banco) por mês. Os planos grátis servem só para teste (o servidor dorme e o banco grátis expira em 30 dias).

**Versão estática continua funcionando:** `node tools/build.mjs` gera os HTML a partir de `js/posts.js`. Nela não há painel e o formulário abre o WhatsApp com a mensagem pronta (plano B automático).
