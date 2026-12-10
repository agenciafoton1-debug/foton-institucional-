# 06 — Blog, conteúdo e SEO

## Estado editorial de partida
A versão recebida possui dez artigos em `js/posts.js`, com os seguintes assuntos/slug:
- `landing-page-que-converte`
- `google-meu-negocio-guia`
- `quanto-investir-em-anuncios`
- `google-ads-ou-meta-ads`
- `avaliacoes-no-google`
- `hospedagem-o-que-considerar`
- `site-lento-perde-cliente`
- `titulos-de-anuncio`
- `metricas-que-importam`
- `bastidores-da-foton`

Preservar conteúdo e slugs existentes, salvo necessidade técnica fundamentada. Não apagar ou substituir artigos por texto genérico.

## Categorias atuais
As categorias são derivadas dos dados dos artigos. Preserve a taxonomia existente e evite criar dezenas de categorias com um único texto. Se propuser consolidação, documente os artigos afetados.

## Modelo editorial recomendado
Cada artigo deve conter, sempre que os dados existirem:
- slug estável;
- título único;
- descrição/resumo;
- categoria principal;
- data de publicação e, se aplicável, atualização;
- tempo de leitura calculado a partir do conteúdo;
- conteúdo semântico (parágrafos, H2/H3, listas, destaques, imagens e links);
- autor apenas se confirmado;
- CTA contextual;
- artigos relacionados.

## SEO por artigo
- `<title>` exclusivo e natural.
- meta description exclusiva, sem keyword stuffing.
- canonical absoluto para a URL final.
- Open Graph e Twitter metadata coerentes.
- `BlogPosting` JSON-LD somente com propriedades verdadeiras e consistentes com o conteúdo visível.
- Imagem social real/abstrata pertinente e acessível quando disponível.
- Breadcrumbs semânticos e links internos úteis.

## SEO técnico geral
- sitemap com URLs indexáveis reais, nunca URLs `#artigo-...` como destino principal.
- robots.txt apontando para sitemap correto.
- status HTTP e fallback do Render compatíveis com a arquitetura adotada.
- páginas sem conteúdo duplicado e sem canonical para URL errada.
- dados estruturados Organization com nome e URL confirmados; não preencher endereço, telefone ou redes fictícias.

## Qualidade editorial
- Português brasileiro natural.
- Explicar siglas e termos técnicos na primeira ocorrência.
- Exemplos claramente identificados como hipotéticos quando não forem casos reais.
- Não inventar dados, pesquisas, citações ou resultados.
- Não prometer primeira posição, vendas garantidas ou ROI garantido.
- Priorizar utilidade real, precisão e intenção de busca.

## Arquitetura
Escolher uma fonte editorial simples e sustentável. Evitar duplicar manualmente o mesmo artigo em múltiplos HTMLs sem mecanismo de geração. Se for necessário gerar páginas estáticas, usar ferramenta mínima e documentada, sem introduzir backend de produção. Manter o processo compatível com hospedagem estática do Render.
