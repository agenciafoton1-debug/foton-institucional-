# 03 — Roadmap de evolução

A ordem é intencional. Primeiro garantir arquitetura e conteúdo; depois acabamento visual e movimento.

## Fase 0 — Diagnóstico e baseline
- Mapear todas as views, links, scripts, dados, assets e comportamentos.
- Rodar a versão atual localmente e registrar falhas existentes.
- Criar inventário dos dez artigos e categorias existentes.
- Registrar riscos, dados de exemplo e decisões pendentes.
**Saída:** diagnóstico reproduzível, sem alterações funcionais prematuras.

## Fase 1 — Arquitetura de informação e URLs
- Definir hierarquia de navegação institucional e editorial.
- Resolver URLs permanentes e individuais para artigos, compatíveis com Render estático.
- Garantir navegação direta, refresh, voltar/avançar do navegador e links compartilháveis.
- Evitar duplicação de conteúdo e manter uma fonte editorial simples.
**Saída:** arquitetura aprovada e decisão técnica documentada antes da migração.

## Fase 2 — Sistema visual e componentes
- Refinar grid, espaçamento, escala tipográfica, cores, botões, cards, formulários e estados.
- Padronizar cabeçalho, rodapé, breadcrumbs, cards de artigo e CTAs.
- Garantir consistência entre home, institucional, serviços, planos, blog e artigo.
- Não trocar a identidade Fóton por um template genérico.
**Saída:** sistema visual coeso e reutilizável.

## Fase 3 — Site institucional
- Refinar home com hierarquia clara entre proposta de valor, serviços, processo, prova verificável, artigos e contato.
- Refinar Sobre, Serviços, Planos e Contato.
- Remover duplicações e texto vago, sem alterar promessas ou preços sem autorização.
- Corrigir links e CTAs; tornar claro o próximo passo em cada página.
**Saída:** institucional completo, consistente e utilizável.

## Fase 4 — Blog editorial
- Construir página de blog com destaque editorial, listagem clara, busca e filtros por categoria.
- Melhorar cards com categoria, título, resumo, data e tempo de leitura quando disponível.
- Criar template de artigo com hierarquia tipográfica, leitura confortável, índice opcional para textos longos, imagens com alt, links internos, artigos relacionados e CTA contextual.
- Garantir navegação de retorno à categoria/blog e entre artigos.
- Preservar os dez artigos existentes e revisar apresentação/estrutura sem reescrever fatos arbitrariamente.
**Saída:** blog com experiência editorial completa, não apenas uma seção da home.

## Fase 5 — SEO técnico e compartilhamento
- Título, descrição, canonical, Open Graph e Twitter metadata únicos por URL.
- Dados estruturados adequados (Organization/LocalBusiness apenas com dados verdadeiros; BlogPosting para artigos).
- Sitemap completo e robots coerente com as URLs reais.
- Links internos rastreáveis, headings semânticos, imagens otimizadas e alt text.
- Evitar conteúdo duplicado, páginas órfãs e URLs quebradas.
- Não prometer posição no Google; SEO é implementação técnica/editorial, não garantia de ranking.
**Saída:** checklist SEO concluído e URLs verificadas.

## Fase 6 — Jornada animada e pop-up Google
- Melhorar a ficha que aparece na cena do mapa em `js/story.js`.
- Criar uma ficha demonstrativa convincente e legível, integrada ao visual Fóton.
- Animar entrada, hierarquia e pequenos detalhes sem competir com o conteúdo.
- Sincronizar com progresso do scroll; movimento reversível ao rolar para cima.
- Validar desktop, mobile, performance e `prefers-reduced-motion`.
**Saída:** cena aprimorada sem quebrar a jornada existente.

## Fase 7 — Qualidade, acessibilidade e performance
- Testar larguras móveis, tablet e desktop.
- Testar teclado, foco, labels, landmarks, contraste e redução de movimento.
- Verificar console, 404, links, formulários, navegação direta e histórico.
- Otimizar imagens e evitar scripts/dependências desnecessários.
- Verificar que a versão estática publica no Render sem build oculto.
**Saída:** relatório de QA com evidências.

## Fase 8 — Preparação de publicação
- Atualizar README, sitemap, robots, canonical e configuração.
- Identificar todos os dados de exemplo que precisam ser substituídos.
- Não publicar contatos falsos ou dados provisórios sem aviso.
- Produzir relatório final com riscos remanescentes e checklist pré-publicação.
**Saída:** pacote pronto para validação humana e publicação.

## Regra de escopo
Não transformar o roadmap em uma desculpa para reescrever tudo. Se uma fase puder ser concluída com alterações localizadas, prefira isso. Se a arquitetura exigir mudança maior, prove a necessidade, documente o custo e mantenha o deploy estático.
