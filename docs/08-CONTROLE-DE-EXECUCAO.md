# 08 — Controle de execução

Atualizado em 9 dez 2026. Testes feitos no visualizador de artefatos (Chromium headless com Playwright) em 360, 390, 768 e 1280 px de largura.

## Status das fases
| Fase | Status | Evidência / observações |
|---|---|---|
| 0 — Diagnóstico | Concluída | Base era uma página única com rotas por `#hash`; artigos sem URL própria e sem metadados por página. |
| 1 — Arquitetura e URLs | Concluída | Geração estática com `node tools/build.mjs` (sem dependências). 6 páginas + 10 artigos + 404. Navegação entre páginas e abertura de artigo testadas. Links antigos com `#` redirecionam (testado `index.html#planos` → `/planos/`). |
| 2 — Sistema visual | Concluída | Componentes compartilhados em `js/render.js` (card de post, artigo, relacionados) e CSS em `css/style.css`. Foco visível e link "Pular para o conteúdo" em todas as páginas. |
| 3 — Institucional | Concluída | Sobre, Serviços, Planos e Contato com página própria, menu com estado ativo (`aria-current`). `contato/?assunto=pack-crescimento` preenche "Plano Crescimento" (testado). |
| 4 — Blog editorial | Concluída | Listagem com busca (título, resumo, categoria e texto, sem acento) + filtro por categoria, ambos na URL (`?q=`, `?cat=`), contador e estado vazio com "Limpar filtros" (testados). Artigo com migalhas, sumário, compartilhar (WhatsApp, LinkedIn, copiar link), CTA por categoria e "Leia também". |
| 5 — SEO | Concluída | Title, description, canonical, Open Graph e JSON-LD por URL (Organization só com dados reais; Blog; BlogPosting e BreadcrumbList por artigo). `sitemap.xml` com 16 URLs, sem `#`. `robots.txt` aponta o sitemap. 404 com `noindex`. |
| 6 — Jornada Google | Concluída | Cartão demonstrativo no mapa: selo "SIMULAÇÃO", "Sua Empresa", "Exemplo · Dentista · Centro", estrelas ilustrativas sem nota, "Aberto agora", ações Rota/Ligar/Site. Sem logos oficiais. Depende só da posição do scroll (reversível). Conferido em 1280 e 390 px. |
| 7 — QA | Concluída | Sem rolagem horizontal em 360 e 768 px em todas as páginas; sem erros de console nas páginas; movimento reduzido mantém conteúdo visível (testado antes, CSS inalterado). |
| 8 — Publicação | Pronta para o proprietário | README atualizado; zip de deploy regerado. Publicação no Render/Netlify feita pelo proprietário. |

## Decisões
- Geração estática por script em vez de framework: mantém o site sem backend, sem dependências e compatível com Static Site do Render. Os HTML gerados vão versionados, então o Render não precisa de build.
- Fonte única: `src/site.html` (modelo), `js/posts.js` (artigos), `js/config.js` (contatos e URL do site). Os HTML gerados não devem ser editados à mão.
- Instagram vazio em `js/config.js` esconde os links até existir o perfil oficial.

## Observação de teste
- No visualizador de artefatos, a 404 aparece sem estilo porque usa caminhos absolutos (`/css/...`), que só resolvem na raiz do domínio. No Render/Netlify funciona normalmente.

## Dados que exigem confirmação humana antes da publicação
- Número oficial de WhatsApp e texto de exibição (hoje é exemplo).
- E-mail oficial (hoje é exemplo).
- Instagram oficial (hoje vazio, links escondidos).
- Domínio final e URL canônica (hoje `https://foton.onrender.com`).
- Horário "Seg a sex, 9h às 18h" na página de contato.
- Datas de publicação dos artigos (preenchidas como exemplo).
- Seção de equipe (cargos genéricos, sem nomes ou fotos).
- Se "Frutal-MG" deve aparecer no site.
- Preços, descontos, limites e condições comerciais atuais (não alterados neste trabalho).

## Como rodar e publicar
- Gerar: `node tools/build.mjs`. Rodar local: `python3 -m http.server 8080`.
- Render: Static Site, Build Command vazio, Publish Directory `.` (ou Blueprint com `render.yaml`).

## Ajustes pedidos pelo proprietário (9 dez 2026, depois da entrega)
- Removidas as barras azuis (fendas) e a cauda ondulada do fóton.
- Perfil "Sua Empresa" aparece depois do mapa, abaixo dele.
- Etapa 02 virou uma trilha do serviço: Perfil no Google → Anúncios no Google e Instagram → Sua landing page → Cliente chamando no WhatsApp. O celular só entra depois que mapa e trilha somem, e mostra na prática as duas últimas etapas.
- No celular, sem shadowBlur no canvas e sem filtro de desfoque nas legendas (falhas de pixel e travadas).

## Backend do blog (10 dez 2026, pedido do proprietário)
A regra anterior "sem backend" foi substituída pelo pedido de um backend completo. Decisões:
- Um único serviço Node (Express) entrega o site, a API e o painel; banco Postgres. Hospedagem alvo: Render (Blueprint em `render.yaml`).
- O gerador de páginas virou módulo (`tools/pages.mjs`), usado pelo build estático e pelo servidor: mesmo HTML nos dois casos (conferido com diff).
- Artigos do painel guardam o corpo em HTML limpo (lista de tags permitidas no servidor). Os 10 artigos foram importados com os mesmos slugs e datas.
- Animações (`hero.js`, `story.js`, `motion.js`) não foram alteradas. Mudanças no front: formulário envia para `/api/leads` com plano B no WhatsApp; capa com foto opcional; campo anti-robô escondido.
- Testado localmente (Postgres 16) com Playwright em 400 e 1280 px: home, blog, contato, login, painel, editor, prévia, publicação, agendamento, troca de endereço com 301, conflito de edição, envio de imagem, leads e CSV.
