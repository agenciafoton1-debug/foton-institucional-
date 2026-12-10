# 04 — Requisitos e critérios de aceite

## Requisitos funcionais
- Todas as páginas institucionais são acessíveis pelo menu e pelo rodapé.
- Blog lista os artigos existentes e permite filtrar por categoria e pesquisar por termos relevantes.
- Cada artigo tem URL permanente e abre corretamente por acesso direto e refresh.
- Artigos relacionados levam a artigos válidos.
- Links de compartilhamento usam a URL canônica do artigo.
- CTA de contato funciona e não aponta para número/e-mail fictício como se fossem oficiais.
- Menu mobile abre/fecha, informa estado e fecha após navegação.
- Navegação do navegador (voltar/avançar) funciona.

## Requisitos editoriais
- Não criar estatísticas ou provas sociais fictícias.
- Não atribuir avaliações, estrelas, horários ou endereço a empresas reais sem dados confirmados.
- Datas devem ser consistentes e legíveis em pt-BR.
- Títulos claros, resumos úteis e subtítulos descritivos.
- Um artigo deve responder uma intenção de busca específica e oferecer próximos passos úteis.
- Links externos devem ser relevantes e não quebrar a leitura.

## Requisitos técnicos
- Manter publicação estática no Render, salvo autorização explícita.
- Não depender de APIs secretas, servidor próprio ou banco de dados.
- HTML semântico e headings hierárquicos.
- Metadados únicos por página/artigo.
- Sitemap atualizado com URLs finais reais.
- Sem erros críticos no console.
- Sem links internos quebrados.
- Layout utilizável em 360px de largura, sem rolagem horizontal indevida.
- Imagens com dimensões/reserva de espaço, formato eficiente e texto alternativo apropriado.

## Requisitos de acessibilidade e movimento
- Contraste adequado para texto e controles.
- Foco de teclado visível.
- Controles interativos com nomes acessíveis.
- Informação não pode depender apenas de cor ou animação.
- `prefers-reduced-motion` deve reduzir ou remover movimento não essencial.
- A jornada precisa ter fallback estático e continuar compreensível.

## Critérios de aceite final
- [ ] Início, Sobre, Serviços, Planos, Blog, Artigo e Contato funcionam.
- [ ] Todos os artigos existentes foram preservados.
- [ ] Cada artigo pode ser aberto por URL própria.
- [ ] Busca e filtros funcionam juntos e têm estado vazio compreensível.
- [ ] Metadados e canonical mudam corretamente por URL.
- [ ] Sitemap contém as URLs reais, sem hash URLs.
- [ ] Pop-up Google melhorado e sincronizado com a jornada.
- [ ] Layout validado em mobile, tablet e desktop.
- [ ] Redução de movimento e teclado testados.
- [ ] Nenhum conteúdo factual ou dado comercial foi inventado.
- [ ] README atualizado.
- [ ] Relatório final documenta testes e pendências.
