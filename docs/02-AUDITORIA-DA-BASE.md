# 02 — Auditoria da base recebida

## Stack e publicação
- Site estático em HTML, CSS e JavaScript puro.
- Sem etapa de build e sem banco de dados na versão recebida.
- Publicação configurada para Render Static Site (`render.yaml`).
- GSAP e ScrollTrigger incluídos localmente em `js/vendor/`.
- Animações próprias em Canvas 2D e JavaScript.

## Arquivos principais
| Arquivo | Responsabilidade atual |
|---|---|
| `index.html` | Estrutura geral, navegação, views e conteúdo institucional |
| `css/style.css` | Identidade visual, layout, responsividade e estados |
| `js/config.js` | Nome, contatos, redes e URL do site |
| `js/app.js` | Dados comerciais, renderização de cards, filtros, artigos, navegação e formulário |
| `js/posts.js` | Dados editoriais dos artigos |
| `js/hero.js` | Animação do hero |
| `js/story.js` | Jornada visual do fóton no scroll, incluindo mapa e pop-up Google |
| `js/motion.js` | Animações de interface |
| `sitemap.xml` / `robots.txt` | Configuração inicial de rastreamento |
| `README.md` | Instruções atuais de execução e publicação |

## Estado funcional identificado
- Navegação por views com hash: `#inicio`, `#sobre`, `#servicos`, `#planos`, `#blog`, `#contato`.
- Página de artigo identificada por hash `#artigo-{slug}`.
- Dez artigos já cadastrados em `js/posts.js` na versão recebida.
- Busca textual e filtros por categoria implementados no cliente.
- Artigo individual é montado dinamicamente dentro de uma única view.
- Artigos relacionados são escolhidos pela categoria.
- Home destaca artigos e contém a narrativa da jornada do fóton.
- A animação da jornada é controlada por scroll e tem fallback para redução de movimento.

## Limitações que precisam ser tratadas
1. O modelo de URL por hash não oferece páginas de artigo tão robustas para indexação, canonical, compartilhamento e metadados próprios quanto páginas individuais.
2. O `document.title` muda em alguns estados, mas isso não substitui metadados completos por artigo.
3. O sitemap inicial é muito pequeno e precisa refletir as URLs reais que forem implementadas.
4. A ficha do mapa em `drawMap()` dentro de `js/story.js` é visualmente simples: atualmente mostra essencialmente “Sua empresa”, estrelas e “Aberto agora”.
5. A base contém dados de contato e endereço de site que o próprio README marca como exemplos. Não publicar como definitivos.
6. Existem afirmações institucionais e comerciais que devem ser preservadas, mas não ampliadas sem comprovação.

## Identidade visual existente
- Navy escuro como base (`--night`, `--night2`).
- Azul (`--brand`) e violeta (`--brand2`) como cores principais.
- Tipografia Sora e Inter, com JetBrains Mono em detalhes técnicos.
- Estética tecnológica, gradientes, brilho controlado e elementos de movimento.
- Logo e imagens locais em `img/`.

## Regra de implementação
A base é funcional e contém conteúdo que deve ser aproveitado. Audite antes de mudar. Não interprete a ausência de um CMS como autorização para construir um. Prefira uma arquitetura estática simples e confiável.
