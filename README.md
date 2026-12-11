# Fóton Publicidade: site institucional

Site estático (HTML, CSS e JavaScript puro). Cada página tem endereço próprio (`/sobre/`, `/servicos/`, `/planos/`, `/contato/`). As animações usam Canvas 2D, GSAP e ScrollTrigger, todos dentro do projeto (`js/vendor/`). Pode ser publicado de dois jeitos: **estático** (só os HTML, como hoje no Netlify) ou **com servidor** (Node + Postgres), que adiciona o painel em `/admin` e os contatos salvos. Veja a seção "Servidor, banco e painel".

## Como as páginas são geradas

Os HTML de cada página são gerados por um script Node sem dependências:

```
node tools/build.mjs
```

Ele lê `src/site.html` (o modelo) e `js/config.js`, e escreve `index.html`, `sobre/`, `servicos/`, `planos/`, `contato/`, `404.html`, `sitemap.xml` e `robots.txt`, cada página com título, descrição, canonical, Open Graph e JSON-LD próprios.

**Edite sempre `src/site.html` e `js/config.js`, nunca os HTML gerados.** Depois de qualquer mudança, rode o comando acima e publique a pasta inteira.

O site não tem blog (o blog da agência é um projeto separado). Endereços antigos `/blog/...`, `/rss.xml` e `/feed` redirecionam para o início.

Links antigos com `#` (por exemplo `/#planos`) são redirecionados para o endereço novo.

## Antes de publicar

1. Em `js/config.js`, troque o WhatsApp e o e-mail de exemplo pelos oficiais e preencha o Instagram (vazio esconde os links).
2. Se o endereço final não for `https://foton.onrender.com`, troque o campo `site` em `js/config.js` e rode o build: canonical, Open Graph, sitemap e robots são atualizados juntos.
3. Em `src/site.html`, remova o aviso de "contatos de exemplo" do rodapé e rode o build.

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
| Cores e fontes | topo de `css/style.css` (variáveis `--brand`, `--night` etc.) |
| Serviços, planos, preços, FAQ | arrays no topo de `js/app.js` |
| Laboratório quântico (topo) | `js/hero.js` |
| Jornada do fóton (scroll) | `js/story.js` |
| Animações de interface (GSAP) | `js/motion.js` |

## Acessibilidade e fallback

- Com "reduzir movimento" ligado no sistema, as animações param. A jornada vira quatro etapas estáticas, e todo o conteúdo continua visível.
- Se o GSAP não carregar, o site continua funcionando. A jornada usa a própria rolagem, e nada fica escondido.

## Servidor, banco e painel (dez/2026)

Com o servidor, as páginas saem do mesmo modelo (`src/site.html`), então o visual e as animações são os mesmos. O painel em `/admin` guarda os contatos do formulário. A parte de artigos do painel ainda existe, mas nada do que for escrito lá aparece no site.

**O que o servidor faz**

| Recurso | Onde |
|---|---|
| Site gerado em memória a partir do modelo | `server/content.mjs`, `tools/pages.mjs` |
| Painel: artigos (rascunho, publicar, agendar, prévia celular/computador, histórico de 30 versões, SEO), imagens, contatos, usuários | `admin/`, `server/admin-api.mjs` |
| Login com senha (bcrypt), sessão em cookie HttpOnly, limite de tentativas, níveis admin e editor | `server/auth.mjs` |
| Formulário de contato salvo no banco, anti-robô, aviso por e-mail opcional, exportação CSV | `server/leads.mjs` |
| `sitemap.xml` e `robots.txt` | `server/content.mjs` |
| Imagens enviadas viram WebP (até 1920 px) e ficam no banco, servidas em `/media/<id>/<nome>` | `server/admin-api.mjs` |

Na primeira subida, as tabelas são criadas (`server/schema.sql`).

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

**Versão estática continua funcionando:** `node tools/build.mjs` gera os HTML. Nela não há painel e o formulário abre o WhatsApp com a mensagem pronta (plano B automático).
