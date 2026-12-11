/* Glossário da Fóton: termos de marketing explicados de forma simples.
   Com o servidor, os termos vivem no banco e são editados no painel (/admin, aba Glossário);
   este arquivo é a carga inicial e a fonte da versão estática (node tools/build.mjs).
   Campos: s = endereço, t = termo, n = nome por extenso, d = definição curta, c = assunto,
   a = sinônimos, r = termos relacionados, p = artigos relacionados, html = explicação. */
window.GLOSSARY = [
{
  s: 'cpc', t: 'CPC', n: 'custo por clique', c: 'Métricas',
  d: 'CPC é quanto você paga, em média, cada vez que alguém clica no seu anúncio. Ele mostra se o clique está saindo caro ou barato para o seu negócio.',
  a: ['custo por clique', 'CPC médio'], r: ['ctr', 'cpm', 'trafego-pago', 'palavra-chave'], p: ['quanto-investir-em-anuncios', 'metricas-que-importam'],
  html: `<p>No Google Ads e no Meta Ads, muitas campanhas cobram por clique. O CPC é a média do que cada clique custou num período.</p>
<h2>Como calcular</h2>
<p>Divida o valor investido pelo número de cliques. Exemplo: R$ 300 investidos que trouxeram 150 cliques dão um CPC de R$ 2.</p>
<h2>O que faz o CPC subir ou descer</h2>
<ul><li><b>Concorrência:</b> quanto mais empresas disputam a mesma <a href="/glossario/palavra-chave/">palavra-chave</a>, mais caro o leilão.</li><li><b>Qualidade do anúncio:</b> anúncios que recebem mais cliques (<a href="/glossario/ctr/">CTR</a> alto) e levam a uma página relevante costumam pagar menos.</li><li><b>Segmentação:</b> públicos muito disputados, como algumas profissões e bairros nobres, custam mais.</li></ul>
<aside class="tip">CPC baixo não é sinônimo de campanha boa. Um clique de R$ 5 que vira cliente vale mais do que dez cliques de R$ 0,50 que ninguém aproveita. Olhe sempre junto com a <a href="/glossario/taxa-de-conversao/">taxa de conversão</a>.</aside>`,
},
{
  s: 'cpm', t: 'CPM', n: 'custo por mil impressões', c: 'Métricas',
  d: 'CPM é quanto custa para o seu anúncio ser exibido mil vezes. É a métrica que mostra o preço de aparecer, antes de qualquer clique.',
  a: ['custo por mil', 'custo por mil impressões'], r: ['cpc', 'ctr', 'meta-ads', 'publico-alvo'], p: ['metricas-que-importam'],
  html: `<p>Cada vez que o anúncio aparece na tela de alguém conta como uma impressão. O CPM junta mil dessas exibições e diz quanto elas custaram.</p>
<h2>Como calcular</h2>
<p>Divida o investimento pelo número de impressões e multiplique por mil. Exemplo: R$ 50 para 10.000 impressões dá um CPM de R$ 5.</p>
<h2>Quando o CPM importa</h2>
<p>Ele pesa mais em campanhas de alcance e reconhecimento de marca, comuns no <a href="/glossario/meta-ads/">Meta Ads</a> (Instagram e Facebook). Quando o CPM sobe sem motivo aparente, pode ser época de muita disputa, como Black Friday e fim de ano, ou um <a href="/glossario/publico-alvo/">público</a> pequeno demais.</p>
<p>Sozinho, o CPM não diz se a campanha dá resultado. Ele precisa ser lido junto com o <a href="/glossario/ctr/">CTR</a> e o <a href="/glossario/cpc/">CPC</a>.</p>`,
},
{
  s: 'ctr', t: 'CTR', n: 'taxa de cliques', c: 'Métricas',
  d: 'CTR é a porcentagem de pessoas que clicaram no anúncio entre todas que o viram. Mostra se o anúncio chama atenção de quem você quer atingir.',
  a: ['taxa de clique', 'taxa de cliques', 'click-through rate'], r: ['cpc', 'cpm', 'taxa-de-conversao'], p: ['titulos-de-anuncio', 'metricas-que-importam'],
  html: `<p>O nome vem do inglês <i>click-through rate</i>. É a relação entre cliques e impressões.</p>
<h2>Como calcular</h2>
<p>Divida os cliques pelas impressões e multiplique por 100. Exemplo: 40 cliques em 2.000 exibições dão um CTR de 2%.</p>
<h2>Como melhorar o CTR</h2>
<ul><li>Título que fala do problema do cliente, não da empresa.</li><li>Oferta clara: o que a pessoa ganha ao clicar.</li><li>Anúncio mostrado para o <a href="/glossario/publico-alvo/">público</a> certo. Um bom texto para a pessoa errada continua sem cliques.</li></ul>
<p>CTR alto com poucas vendas costuma indicar que o anúncio promete uma coisa e a página entrega outra. Nesse caso, o problema está na <a href="/glossario/landing-page/">landing page</a>, não no anúncio.</p>`,
},
{
  s: 'taxa-de-conversao', t: 'Taxa de conversão', c: 'Métricas',
  d: 'Taxa de conversão é a porcentagem de visitantes que fazem a ação que você queria, como chamar no WhatsApp, preencher um formulário ou comprar.',
  a: ['conversão', 'conversões', 'taxa de conversao'], r: ['landing-page', 'cta', 'lead', 'custo-por-lead'], p: ['landing-page-que-converte', 'metricas-que-importam'],
  html: `<p>"Converter" é quando o visitante faz o que a página pede. Para uma empresa local, a conversão mais comum é a mensagem no WhatsApp ou a ligação.</p>
<h2>Como calcular</h2>
<p>Divida o número de conversões pelo número de visitantes e multiplique por 100. Exemplo: 12 mensagens em 400 visitas dão 3% de conversão.</p>
<h2>O que mais pesa na conversão</h2>
<ol><li><b>Clareza:</b> nos primeiros segundos a pessoa precisa entender o que você faz e para quem.</li><li><b>Um único próximo passo:</b> um <a href="/glossario/cta/">CTA</a> visível, repetido ao longo da página.</li><li><b>Confiança:</b> fotos reais, endereço, avaliações e prazo.</li><li><b>Velocidade:</b> página lenta perde gente antes de carregar.</li></ol>
<aside class="tip">Defina o que é conversão antes de anunciar. Sem isso, não dá para saber se o dinheiro do anúncio voltou.</aside>`,
},
{
  s: 'roas', t: 'ROAS', n: 'retorno sobre o investimento em anúncios', c: 'Métricas',
  d: 'ROAS mostra quanto voltou em vendas para cada real investido em anúncios. Um ROAS de 4 significa R$ 4 em vendas para cada R$ 1 de anúncio.',
  a: ['retorno sobre investimento em anúncios', 'return on ad spend'], r: ['custo-por-lead', 'taxa-de-conversao', 'trafego-pago'], p: ['quanto-investir-em-anuncios', 'metricas-que-importam'],
  html: `<p>A sigla vem do inglês <i>return on ad spend</i>. É uma das formas mais diretas de saber se a campanha se paga.</p>
<h2>Como calcular</h2>
<p>Divida a receita gerada pelos anúncios pelo valor investido neles. Exemplo: R$ 2.000 em vendas vindas de R$ 500 de anúncio dão ROAS 4.</p>
<h2>ROAS não é lucro</h2>
<p>O ROAS olha só para a verba de mídia. Ele não desconta custo do produto, impostos, comissão nem o trabalho da equipe. Por isso, um ROAS que parece bom pode não pagar a operação. Antes de anunciar, calcule qual é o mínimo que empata as contas do seu negócio.</p>
<p>Em serviços locais, em que a venda fecha no WhatsApp ou no balcão, é comum acompanhar primeiro o <a href="/glossario/custo-por-lead/">custo por lead</a> e anotar quais contatos viraram venda para chegar ao ROAS.</p>`,
},
{
  s: 'lead', t: 'Lead', c: 'Métricas',
  d: 'Lead é a pessoa que demonstrou interesse e deixou um jeito de ser contatada, como uma mensagem no WhatsApp, um telefone ou um e-mail.',
  a: ['leads', 'contato qualificado', 'potencial cliente'], r: ['custo-por-lead', 'taxa-de-conversao', 'landing-page'], p: ['landing-page-que-converte'],
  html: `<p>Nem todo visitante é lead. Ele vira lead quando se identifica e abre uma conversa: mandou mensagem, preencheu o formulário, ligou.</p>
<h2>Lead não é venda</h2>
<p>O lead é uma oportunidade. Para virar cliente, ainda depende de atendimento rápido, proposta clara e acompanhamento. Muita empresa perde venda porque demora horas para responder um lead que chegou quente.</p>
<h2>Como cuidar dos leads</h2>
<ul><li>Responda o quanto antes, principalmente no WhatsApp.</li><li>Anote de onde o lead veio (Google, Instagram, indicação). Assim você sabe qual canal funciona.</li><li>Registre o que aconteceu depois: virou cliente, pediu proposta, sumiu.</li></ul>`,
},
{
  s: 'custo-por-lead', t: 'Custo por lead', n: 'CPL', c: 'Métricas',
  d: 'Custo por lead (CPL) é quanto você investiu em anúncios para conseguir cada contato interessado. É a métrica que liga a verba ao que chega no seu WhatsApp.',
  a: ['CPL', 'custo por contato', 'custo por conversa'], r: ['lead', 'cpc', 'roas', 'taxa-de-conversao'], p: ['quanto-investir-em-anuncios', 'metricas-que-importam'],
  html: `<p>Para a maioria das empresas locais, o custo por lead diz mais do que cliques e impressões. Ele responde à pergunta: quanto custa fazer alguém me chamar?</p>
<h2>Como calcular</h2>
<p>Divida o investimento pelo número de leads. Exemplo: R$ 600 de anúncio que geraram 20 conversas no WhatsApp dão um CPL de R$ 30.</p>
<h2>Qual é um bom CPL</h2>
<p>Depende do quanto vale um cliente para você. Um CPL de R$ 30 é caro para quem vende um produto de R$ 40 e barato para quem fecha um serviço de R$ 3.000. Faça a conta: se de cada 5 leads você fecha 1 venda, cada cliente custou 5 vezes o CPL.</p>
<aside class="tip">Para baixar o CPL, quase sempre vale olhar a página antes do anúncio. Uma <a href="/glossario/landing-page/">landing page</a> que converte melhor reduz o custo de cada lead sem aumentar a verba.</aside>`,
},
{
  s: 'trafego-pago', t: 'Tráfego pago', c: 'Tráfego pago',
  d: 'Tráfego pago são as visitas que chegam ao seu site, perfil ou WhatsApp por meio de anúncios, como os do Google e do Instagram.',
  a: ['anúncios', 'mídia paga', 'trafego pago', 'gestão de tráfego'], r: ['trafego-organico', 'google-ads', 'meta-ads', 'cpc', 'remarketing'], p: ['quanto-investir-em-anuncios', 'google-ads-ou-meta-ads'],
  html: `<p>Em vez de esperar o cliente encontrar você, você paga para aparecer na frente de quem tem mais chance de comprar. As plataformas mais usadas por empresas locais são o <a href="/glossario/google-ads/">Google Ads</a> e o <a href="/glossario/meta-ads/">Meta Ads</a>.</p>
<h2>Vantagens</h2>
<ul><li>Resultado rápido: a campanha pode trazer visitas no mesmo dia.</li><li>Controle de quanto gastar por dia e de quem vê o anúncio.</li><li>Medição: dá para saber quanto custou cada clique e cada contato.</li></ul>
<h2>Cuidados</h2>
<p>Quando o anúncio para, as visitas param junto. Por isso, o ideal é usar o tráfego pago junto com o <a href="/glossario/trafego-organico/">tráfego orgânico</a> e mandar as pessoas para uma página preparada para converter.</p>
<p>A verba dos anúncios é paga direto à plataforma. A gestão de tráfego é o trabalho de montar, acompanhar e ajustar as campanhas.</p>`,
},
{
  s: 'trafego-organico', t: 'Tráfego orgânico', c: 'Tráfego pago',
  d: 'Tráfego orgânico são as visitas que chegam sem anúncio, por exemplo pela busca do Google, pelo Google Maps ou por um post que alguém compartilhou.',
  a: ['orgânico', 'trafego organico', 'busca orgânica'], r: ['trafego-pago', 'seo', 'google-meu-negocio'], p: ['google-meu-negocio-guia', 'avaliacoes-no-google'],
  html: `<p>Ninguém pagou pelo clique: a pessoa achou você sozinha. É o caso de quem pesquisa "dentista em Frutal" e clica no resultado do Google, ou acha a empresa no Maps.</p>
<h2>De onde vem</h2>
<ul><li>Busca do Google, trabalhada com <a href="/glossario/seo/">SEO</a>.</li><li>Perfil no <a href="/glossario/google-meu-negocio/">Google Meu Negócio</a>, que aparece no Maps.</li><li>Redes sociais, indicações e links em outros sites.</li></ul>
<h2>Orgânico ou pago?</h2>
<p>O orgânico demora mais para crescer, mas continua trazendo visitas sem custo por clique. O <a href="/glossario/trafego-pago/">tráfego pago</a> traz resultado rápido, mas para quando a verba acaba. Para a maioria das empresas, os dois juntos funcionam melhor do que qualquer um sozinho.</p>`,
},
{
  s: 'google-ads', t: 'Google Ads', c: 'Tráfego pago',
  d: 'Google Ads é a plataforma de anúncios do Google. Ela mostra sua empresa para quem está pesquisando o que você vende, na busca, no Maps, no YouTube e em outros sites.',
  a: ['anúncio no Google', 'anúncios do Google', 'Google AdWords', 'AdWords'], r: ['trafego-pago', 'palavra-chave', 'cpc', 'meta-ads'], p: ['google-ads-ou-meta-ads', 'titulos-de-anuncio', 'quanto-investir-em-anuncios'],
  html: `<p>O ponto forte do Google Ads é a intenção: a pessoa já está procurando. Quem digita "conserto de ar-condicionado perto de mim" tem um problema para resolver agora.</p>
<h2>Como funciona</h2>
<p>Você escolhe as <a href="/glossario/palavra-chave/">palavras-chave</a>, escreve os anúncios e define quanto quer gastar por dia. A cada pesquisa, o Google faz um leilão entre os anunciantes e leva em conta o lance e a qualidade do anúncio e da página. Na campanha de pesquisa, você paga quando alguém clica (<a href="/glossario/cpc/">CPC</a>).</p>
<h2>Quando faz mais sentido</h2>
<ul><li>Serviços que as pessoas procuram quando precisam: saúde, reformas, assistência técnica, advocacia.</li><li>Negócios locais que querem aparecer para quem está na região.</li></ul>
<p>O antigo nome era Google AdWords. Mudou para Google Ads em 2018.</p>`,
},
{
  s: 'meta-ads', t: 'Meta Ads', c: 'Tráfego pago',
  d: 'Meta Ads é a plataforma de anúncios da Meta, empresa dona do Instagram, do Facebook e do WhatsApp. Os anúncios aparecem no feed, nos stories e nos reels.',
  a: ['anúncio no Instagram', 'anúncios no Facebook', 'Facebook Ads', 'Instagram Ads'], r: ['trafego-pago', 'publico-alvo', 'pixel', 'cpm', 'google-ads'], p: ['google-ads-ou-meta-ads', 'quanto-investir-em-anuncios'],
  html: `<p>No Meta Ads a pessoa não está procurando você: ela está rolando o Instagram. O anúncio precisa interromper e despertar interesse. Por isso imagem, vídeo e as primeiras palavras pesam muito.</p>
<h2>Como funciona</h2>
<p>Você define o objetivo (mensagens no WhatsApp, visitas ao site, alcance), o <a href="/glossario/publico-alvo/">público</a> por região, idade e interesses, e o orçamento. A plataforma entrega o anúncio para quem tem mais chance de fazer a ação escolhida.</p>
<h2>Quando faz mais sentido</h2>
<ul><li>Produtos e serviços que se vendem bem pela imagem: comida, moda, estética, imóveis.</li><li>Ofertas e novidades que as pessoas ainda não sabem que querem.</li><li>Campanhas que levam direto para uma conversa no WhatsApp.</li></ul>`,
},
{
  s: 'remarketing', t: 'Remarketing', c: 'Tráfego pago',
  d: 'Remarketing é mostrar anúncios para quem já visitou seu site ou interagiu com sua empresa, lembrando a pessoa de voltar.',
  a: ['retargeting', 'anúncio de lembrete'], r: ['pixel', 'meta-ads', 'google-ads', 'trafego-pago'], p: ['google-ads-ou-meta-ads'],
  html: `<p>A maioria das pessoas não decide na primeira visita. Ela olha, compara e vai embora. O remarketing volta a aparecer para essa pessoa no Instagram, no YouTube ou em outros sites.</p>
<h2>Como funciona</h2>
<p>Um código de rastreamento instalado no site, como o <a href="/glossario/pixel/">pixel</a> da Meta ou a tag do Google, marca quem visitou. Depois, você cria uma campanha só para esse grupo.</p>
<h2>Boas práticas</h2>
<ul><li>Mostre algo novo: um depoimento, uma condição de pagamento, uma resposta para a dúvida mais comum.</li><li>Limite quantas vezes a pessoa vê o anúncio, para não cansar.</li><li>Tire da lista quem já virou cliente.</li></ul>
<aside class="tip">Para usar remarketing, o site precisa avisar os visitantes sobre cookies e rastreamento, conforme a LGPD.</aside>`,
},
{
  s: 'pixel', t: 'Pixel', n: 'Pixel da Meta', c: 'Tráfego pago',
  d: 'Pixel é um pequeno código instalado no site que avisa a plataforma de anúncios quando alguém visita uma página ou faz uma ação, como enviar um formulário.',
  a: ['pixel da Meta', 'pixel do Facebook', 'tag de conversão', 'tag do Google'], r: ['remarketing', 'meta-ads', 'taxa-de-conversao'], p: ['metricas-que-importam'],
  html: `<p>O nome mais comum é o Pixel da Meta, usado nos anúncios do Instagram e do Facebook. O Google tem o equivalente, chamado de tag do Google.</p>
<h2>Para que serve</h2>
<ul><li><b>Medir:</b> saber quantas conversões vieram de cada anúncio.</li><li><b>Otimizar:</b> a plataforma aprende quem converte e passa a mostrar o anúncio para pessoas parecidas.</li><li><b>Fazer <a href="/glossario/remarketing/">remarketing</a>:</b> anunciar para quem já visitou o site.</li></ul>
<h2>Cuidados</h2>
<p>Pixel instalado errado conta conversões em dobro ou não conta nenhuma, e a campanha passa a tomar decisões com números falsos. Teste depois de instalar e informe os visitantes sobre o uso de cookies.</p>`,
},
{
  s: 'palavra-chave', t: 'Palavra-chave', c: 'Tráfego pago',
  d: 'Palavra-chave é o termo que as pessoas digitam no Google. No anúncio e no SEO, é ela que define para quais pesquisas a sua empresa vai aparecer.',
  a: ['palavras-chave', 'keyword', 'termo de pesquisa'], r: ['google-ads', 'seo', 'cpc'], p: ['google-ads-ou-meta-ads', 'titulos-de-anuncio'],
  html: `<p>Quem pesquisa "pizzaria aberta agora" e quem pesquisa "como fazer massa de pizza" usam palavras parecidas, mas querem coisas diferentes. Escolher bem as palavras-chave é escolher quem vai ver você.</p>
<h2>Tipos de palavra-chave</h2>
<ul><li><b>Curtas:</b> "advogado". Muita busca, muita disputa e intenção vaga.</li><li><b>Longas:</b> "advogado trabalhista em Frutal". Menos busca, intenção clara, costumam converter melhor.</li><li><b>Negativas:</b> termos que você não quer, como "grátis" ou "curso", para não pagar por cliques inúteis.</li></ul>
<p>No <a href="/glossario/google-ads/">Google Ads</a>, a palavra-chave define em qual leilão você entra. No <a href="/glossario/seo/">SEO</a>, ela orienta o título e o texto da página.</p>`,
},
{
  s: 'publico-alvo', t: 'Público-alvo', c: 'Tráfego pago',
  d: 'Público-alvo é o grupo de pessoas que tem mais chance de comprar de você. Nos anúncios, é quem você escolhe para ver a campanha.',
  a: ['segmentação de público', 'persona', 'publico alvo'], r: ['meta-ads', 'cpm', 'remarketing'], p: ['google-ads-ou-meta-ads'],
  html: `<p>Anunciar para todo mundo é o jeito mais rápido de gastar a verba. Quanto melhor você define quem é o seu cliente, mais barato fica falar com ele.</p>
<h2>Como definir</h2>
<ul><li><b>Onde está:</b> cidade, bairro ou raio ao redor da empresa.</li><li><b>Quem é:</b> faixa de idade e momento de vida, quando isso importa para o que você vende.</li><li><b>O que procura:</b> o problema que ele quer resolver.</li></ul>
<h2>Público nos anúncios</h2>
<p>No <a href="/glossario/meta-ads/">Meta Ads</a> você monta o público por região, idade e interesses, ou usa quem já interagiu com a empresa. No Google, o público é definido sobretudo pelo que a pessoa pesquisa. Público muito pequeno encarece o <a href="/glossario/cpm/">CPM</a>; público grande demais dilui a verba.</p>`,
},
{
  s: 'landing-page', t: 'Landing page', n: 'página de destino', c: 'Landing pages',
  d: 'Landing page é uma página feita para um único objetivo, como fazer o visitante chamar no WhatsApp ou pedir um orçamento. É para onde o anúncio leva.',
  a: ['página de destino', 'página de captura', 'landing pages', 'LP'], r: ['cta', 'taxa-de-conversao', 'lead', 'trafego-pago'], p: ['landing-page-que-converte', 'site-lento-perde-cliente'],
  html: `<p>Um site institucional tem várias páginas e vários caminhos. A landing page tem um assunto só e um próximo passo só. Por isso ela costuma converter mais quem chega de um anúncio.</p>
<h2>O que uma boa landing page tem</h2>
<ol><li>Título que diz o que você faz e para quem.</li><li>Os benefícios principais, em frases curtas.</li><li>Provas de confiança: fotos reais, avaliações, endereço.</li><li>Um <a href="/glossario/cta/">CTA</a> claro, visível logo no começo e repetido.</li><li>Carregamento rápido no celular.</li></ol>
<h2>Landing page ou site?</h2>
<p>Não é um ou outro. O site apresenta a empresa; a landing page recebe quem veio de uma campanha específica. Muitas empresas começam pela landing page porque é mais rápida de fazer e mais fácil de medir.</p>`,
},
{
  s: 'cta', t: 'CTA', n: 'chamada para ação', c: 'Landing pages',
  d: 'CTA é o botão ou a frase que diz ao visitante o que fazer em seguida, como "Chamar no WhatsApp" ou "Pedir orçamento".',
  a: ['chamada para ação', 'call to action', 'botão de ação'], r: ['landing-page', 'taxa-de-conversao', 'lead'], p: ['landing-page-que-converte', 'titulos-de-anuncio'],
  html: `<p>A sigla vem do inglês <i>call to action</i>. Sem um CTA claro, o visitante lê, gosta e vai embora sem saber o próximo passo.</p>
<h2>Como escrever um bom CTA</h2>
<ul><li>Use verbo e resultado: "Agendar avaliação" diz mais do que "Enviar".</li><li>Um CTA principal por página. Dois caminhos iguais confundem.</li><li>Deixe o botão visível sem precisar rolar, e repita ao longo da página.</li><li>Reduza o medo: "Sem compromisso", "Resposta em até 1 hora", quando for verdade.</li></ul>
<p>No celular, o CTA que leva direto ao WhatsApp costuma ser o caminho mais curto entre o interesse e a conversa.</p>`,
},
{
  s: 'google-meu-negocio', t: 'Google Meu Negócio', n: 'Perfil da Empresa no Google', c: 'Google Meu Negócio',
  d: 'Google Meu Negócio é o perfil gratuito da sua empresa no Google e no Maps, com endereço, horário, telefone, fotos e avaliações. Hoje o Google chama de Perfil da Empresa.',
  a: ['Perfil da Empresa no Google', 'Google Business Profile', 'Google Meu Negocio', 'perfil no Google', 'Google Maps'], r: ['seo', 'trafego-organico', 'palavra-chave'], p: ['google-meu-negocio-guia', 'avaliacoes-no-google'],
  html: `<p>É o quadro que aparece quando alguém pesquisa o nome da sua empresa ou "padaria perto de mim". Para negócios locais, costuma ser a primeira impressão, antes mesmo do site.</p>
<h2>O que manter em dia</h2>
<ul><li>Categoria certa, horário (inclusive feriados), telefone e WhatsApp.</li><li>Fotos reais da fachada, do ambiente e do trabalho.</li><li>Respostas a todas as avaliações, boas e ruins.</li><li>Postagens com novidades e ofertas.</li></ul>
<h2>Por que importa</h2>
<p>O Google mostra no Maps as empresas mais relevantes, mais próximas e com melhor reputação. Um perfil completo e ativo tem mais chance de aparecer e de receber ligações, pedidos de rota e mensagens. É <a href="/glossario/trafego-organico/">tráfego orgânico</a>: não há custo por clique.</p>`,
},
{
  s: 'seo', t: 'SEO', n: 'otimização para buscadores', c: 'Google Meu Negócio',
  d: 'SEO é o conjunto de cuidados que ajudam o seu site a aparecer nos resultados gratuitos do Google para as pesquisas certas.',
  a: ['otimização para mecanismos de busca', 'search engine optimization', 'posicionamento no Google'], r: ['palavra-chave', 'trafego-organico', 'google-meu-negocio', 'hospedagem'], p: ['site-lento-perde-cliente', 'google-meu-negocio-guia'],
  html: `<p>A sigla vem do inglês <i>search engine optimization</i>. O objetivo é que o Google entenda do que trata cada página e a considere uma boa resposta para quem pesquisa.</p>
<h2>O que entra no SEO</h2>
<ul><li><b>Conteúdo:</b> páginas que respondem às dúvidas reais dos clientes, com a <a href="/glossario/palavra-chave/">palavra-chave</a> no título e no texto, sem exagero.</li><li><b>Técnica:</b> site rápido, que funciona bem no celular, com <a href="/glossario/ssl/">HTTPS</a> e endereços organizados.</li><li><b>Autoridade:</b> links de outros sites e menções da sua empresa.</li><li><b>SEO local:</b> perfil no <a href="/glossario/google-meu-negocio/">Google Meu Negócio</a> completo e avaliações.</li></ul>
<p>SEO leva semanas ou meses para mostrar resultado, mas continua trazendo visitas depois. Por isso combina bem com o <a href="/glossario/trafego-pago/">tráfego pago</a>, que traz resultado rápido enquanto o orgânico cresce.</p>`,
},
{
  s: 'hospedagem', t: 'Hospedagem', n: 'hospedagem de site', c: 'Hospedagem',
  d: 'Hospedagem é o serviço que mantém o seu site no ar, guardado em um servidor ligado à internet o tempo todo.',
  a: ['hospedagem de site', 'servidor', 'host', 'hosting'], r: ['dominio', 'ssl', 'seo'], p: ['hospedagem-o-que-considerar', 'site-lento-perde-cliente'],
  html: `<p>Todo site precisa de um lugar para ficar. Quando alguém digita o seu <a href="/glossario/dominio/">domínio</a>, o navegador busca os arquivos na hospedagem e mostra a página.</p>
<h2>O que observar</h2>
<ul><li><b>Velocidade:</b> hospedagem lenta deixa o site lento, e site lento perde visitante e posição no Google.</li><li><b>Estabilidade:</b> o site precisa ficar no ar o tempo todo.</li><li><b>Segurança e cópias:</b> certificado <a href="/glossario/ssl/">SSL</a>, atualizações e backup.</li><li><b>Suporte:</b> alguém que resolve quando algo dá errado.</li></ul>
<aside class="tip">Domínio e hospedagem são coisas diferentes. Os dois devem ficar no nome da sua empresa, para que você nunca perca o endereço do site.</aside>`,
},
{
  s: 'dominio', t: 'Domínio', c: 'Hospedagem',
  d: 'Domínio é o endereço do seu site na internet, como suaempresa.com.br. É o nome que as pessoas digitam para encontrar você.',
  a: ['endereço do site', 'registro de domínio', '.com.br'], r: ['hospedagem', 'ssl'], p: ['hospedagem-o-que-considerar'],
  html: `<p>O domínio é como o endereço da loja; a <a href="/glossario/hospedagem/">hospedagem</a> é o terreno onde ela fica. Um não funciona sem o outro.</p>
<h2>Como registrar</h2>
<p>Domínios terminados em .com.br são registrados no Registro.br, com CPF ou CNPJ. O registro é renovado periodicamente. Se esquecer de renovar, o site sai do ar e outra pessoa pode registrar o nome.</p>
<h2>Dicas para escolher</h2>
<ul><li>Curto, fácil de falar e de escrever.</li><li>Sem hífens e números, sempre que der.</li><li>Registrado no nome da sua empresa, com um e-mail que você controla.</li></ul>
<p>Com o domínio, você também pode ter e-mails profissionais, como contato@suaempresa.com.br.</p>`,
},
{
  s: 'ssl', t: 'SSL', n: 'certificado de segurança', c: 'Hospedagem',
  d: 'SSL é o certificado que protege a conexão entre o visitante e o seu site. É ele que faz o endereço começar com https e mostrar o cadeado no navegador.',
  a: ['certificado SSL', 'HTTPS', 'cadeado', 'TLS'], r: ['hospedagem', 'dominio', 'seo'], p: ['hospedagem-o-que-considerar'],
  html: `<p>Com o certificado, os dados enviados pelo visitante, como nome e telefone de um formulário, viajam criptografados. O nome técnico atual é TLS, mas o mercado continua chamando de SSL.</p>
<h2>Por que é obrigatório</h2>
<ul><li>Navegadores como o Chrome marcam sites sem HTTPS como "Não seguro", o que espanta visitantes.</li><li>O Google considera o HTTPS ao classificar páginas.</li><li>Formulários sem HTTPS expõem os dados de quem preencheu.</li></ul>
<p>Hoje existem certificados gratuitos e renovados automaticamente. Uma boa <a href="/glossario/hospedagem/">hospedagem</a> já inclui o SSL sem custo extra.</p>`,
},
];
