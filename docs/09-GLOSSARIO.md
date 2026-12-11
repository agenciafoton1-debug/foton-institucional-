# 09 · Glossário de marketing (plano e implementação)

Pedido do usuário (11 dez 2026): um glossário no blog com os termos do mercado explicados de forma simples ("o que é CPC", "landing page", "tráfego pago"). Cada termo tem página própria, atrai buscas do Google, dá autoridade ao site e serve de destino para links dos artigos.

## 1. Estrutura e endereços

| Página | Endereço | O que mostra |
|---|---|---|
| Índice | `/glossario/` | Título, introdução, busca, barra A–Z, termos agrupados por letra (nome + definição curta), atalho por assunto |
| Termo | `/glossario/<slug>/` | Trilha (Início › Blog › Glossário › termo), "O que é X?", definição curta em destaque, explicação longa, "também chamado de", termos relacionados, artigos relacionados, chamada para o serviço do assunto |

- Slug = nome do termo sem acento (`cpc`, `landing-page`, `trafego-pago`).
- Se o slug mudar no painel, o endereço antigo redireciona (301) para o novo, igual aos artigos.
- O glossário fica dentro do Blog: o menu "Blog" fica aceso nas páginas do glossário, o blog ganha um link "Glossário" e o rodapé também.
- Os artigos ganham a caixa "Termos deste artigo" com links para os termos do glossário citados no texto (detecção automática pelo nome e pelos sinônimos).

## 2. Modelo de dados (tabela `glossary_terms`)

| Campo | Uso |
|---|---|
| `slug` | endereço, único |
| `term` | nome exibido ("CPC") |
| `full_name` | nome por extenso, opcional ("custo por clique") |
| `short_def` | 1 ou 2 frases. Vai no topo da página, no índice, na descrição do Google e no `DefinedTerm.description` |
| `body_html` | explicação longa (mesmo editor e mesma limpeza de HTML dos artigos) |
| `aliases` | sinônimos e grafias ("custo por clique", "CPC médio"). Usados na busca e para achar o termo nos artigos |
| `category` | assunto: Tráfego pago, Landing pages, Google Meu Negócio, Hospedagem, Métricas. Define a chamada para o serviço |
| `related_terms` | slugs de outros termos (escolhidos no painel) |
| `related_posts` | slugs de artigos escolhidos no painel. Se vazio, o site usa os artigos que citam o termo |
| `author_id` | mesmo modelo dos artigos: usuário do painel com página em `/blog/autor/<slug>/`; vazio = "Fóton Publicidade" |
| `seo_title`, `seo_desc` | opcionais; vazios = "O que é X? Glossário da Fóton" e a definição curta |
| `status` | `draft` ou `published` |
| `created_by`, `updated_by`, `created_at`, `updated_at`, `published_at` | controle |

Tabela auxiliar `glossary_redirects (old_slug, term_id)` para os endereços antigos.

Carga inicial: `js/glossario.js` (mesmo papel de `js/posts.js`). No primeiro boot com a tabela vazia, os termos entram no banco. A versão estática (`node tools/build.mjs`) gera as páginas a partir desse arquivo.

## 3. Painel `/admin`

Nova seção **Glossário** no menu:
- Lista com busca, filtro Publicados/Rascunhos e botão Excluir.
- Editor: termo, nome por extenso, endereço, definição curta (contador de 160 caracteres), explicação (editor visual com negrito, itálico, link, subtítulo, lista), sinônimos, assunto, termos relacionados e artigos relacionados (caixas de marcar), autor, título e descrição para o Google com prévia do resultado, Publicar / Salvar rascunho / Excluir.
- Trava contra duas pessoas salvando o mesmo termo ao mesmo tempo (igual aos artigos) e registro no histórico de ações (`audit_log`).
- Editor e admin podem editar o glossário (mesma regra dos artigos).

Código isolado em arquivos próprios para não conflitar com o resto do painel: `admin/glossario.js` (tela) e `server/glossary.mjs` (API, carga inicial). O `admin.js` só ganhou um gancho para extensões.

## 4. SEO

- `<title>` e meta description próprios por termo; canonical absoluto.
- JSON-LD: índice com `DefinedTermSet` (lista de `DefinedTerm`) e `BreadcrumbList`; termo com `DefinedTerm` (`name`, `alternateName`, `description`, `url`, `inDefinedTermSet`) e `BreadcrumbList`.
- Sitemap: `/glossario/` e cada termo publicado, com `lastmod`.
- Links internos: termo ↔ termos relacionados, termo → artigos, artigo → termos, blog → glossário.
- Rascunhos não aparecem no site, no sitemap nem na API.

## 5. Termos iniciais (22)

Tráfego pago: Tráfego pago, Tráfego orgânico, Google Ads, Meta Ads, Remarketing, Pixel, Palavra-chave, Público-alvo.
Métricas: CPC, CPM, CTR, Taxa de conversão, ROAS, Lead, Custo por lead (CPL).
Landing pages: Landing page, CTA.
Google Meu Negócio: Google Meu Negócio (Perfil da Empresa no Google), SEO.
Hospedagem: Hospedagem, Domínio, SSL.

Regras do texto: português simples, sem clientes nem números inventados (contas de exemplo aparecem como exemplo), sem travessões e sem frases feitas.

## 6. Aceite

- `/glossario/` e um termo abrem sem rolagem lateral em 400 px e 1280 px.
- Busca filtra por nome, sinônimo e definição; letras sem termo aparecem apagadas.
- Termo novo publicado no painel aparece no índice, no sitemap e nos artigos que o citam sem reiniciar o servidor.
- Rascunho não aparece no site.
