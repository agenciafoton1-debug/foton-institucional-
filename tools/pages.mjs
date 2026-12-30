// Monta todas as páginas do site a partir do modelo (src/site.html), da configuração e dos artigos.
// Usado por tools/build.mjs (gera arquivos estáticos) e pelo servidor (server/index.mjs, gera em memória
// com os artigos vindos do banco). Mesma saída nos dois casos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import crypto from 'node:crypto';
import {prepTerms, glossaryPages, articleTermsBox} from './glossary.mjs';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
export const R = createRequire(import.meta.url)(path.join(ROOT, 'js/render.js'));

// serviços, planos, perguntas frequentes e os cartões deles vêm do topo de js/app.js (o mesmo que o navegador usa),
// para que o conteúdo já saia no HTML e o Google leia sem depender do JavaScript
export function loadContent(CFG = {}){
  const src = read('js/app.js');
  const a = src.indexOf('const SERVICES'), b = src.indexOf('/* ================= Render');
  if (a < 0 || b < 0) return null;
  const doc = {querySelector: () => null, querySelectorAll: () => [], body: {dataset: {}}};
  try {
    return vm.runInNewContext(src.slice(a, b) + ';({SERVICES, PACKS, FAQ, TEAM, SYS, svcCard, packCard, sysCard, esc, cover, DEPOIMENTOS, quoteCard})', {window: {FOTON: CFG, FR: R, POSTS: []}, document: doc});
  } catch (e) { return null; }
}

// título no Google: até ~60 caracteres aparece inteiro; acima disso, a marca sai do fim
export const fitTitle = (t, brand = 'Blog da Fóton') => [`${t} · ${brand}`, `${t} · Fóton`].find(x => x.length <= 60) || t;

// lê js/config.js, js/posts.js e js/glossario.js como o navegador leria
export function loadFiles(){
  const sandbox = {window: {}};
  vm.runInNewContext(read('js/config.js') + ';' + read('js/posts.js') + ';' + (fs.existsSync(path.join(ROOT, 'js/glossario.js')) ? read('js/glossario.js') : ''), sandbox);
  return {CFG: sandbox.window.FOTON, RAW_POSTS: sandbox.window.POSTS, RAW_GLOSSARY: sandbox.window.GLOSSARY || []};
}
export {prepTerms};

// a landing page é uma página só (âncoras #servicos, #planos...). O blog só é publicado com blog: true em js/config.js
export const LP_IDS = ['sobre', 'problema', 'como-funciona', 'servicos', 'planos', 'por-que', 'depoimentos', 'duvidas', 'contato', 'formulario'];
export const PAGES = [
  {view: 'inicio', path: '', title: 'Landing Page Fóton · Mais clientes para sua empresa', desc: 'A Fóton coloca sua empresa no Google, cria a página e os anúncios para quem procura virar cliente. Planos a partir de R$ 149 por mês.'},
  {view: 'privacidade', path: 'privacidade/', title: 'Política de privacidade · Landing Page Fóton', desc: 'Como a Fóton Publicidade trata os dados que você envia pelo formulário de contato, conforme a LGPD.'},
  {view: 'blog', path: 'blog/', blog: true, title: 'Blog da Fóton · Guias de landing page, anúncios e Google', desc: 'Guias práticos sobre landing pages, tráfego pago, Google Meu Negócio e hospedagem, escritos para quem toca o próprio negócio.'},
];
const VIEWS = PAGES.map(p => p.view);
const PATH = Object.fromEntries(PAGES.map(p => [p.view, p.path || './']));
const xml = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const abs = (SITE, u) => /^https?:/.test(u) ? u : SITE + (u.startsWith('/') ? '' : '/') + u;

// versão dos arquivos css/js no endereço (?v=<hash>): muda quando o arquivo muda, então o navegador
// pode guardar por um ano sem risco de mostrar versão velha (o servidor manda cache longo quando há ?v=)
const verCache = new Map();
export function ver(f){
  if (!verCache.has(f)) { let v = ''; try { v = crypto.createHash('md5').update(fs.readFileSync(path.join(ROOT, f))).digest('hex').slice(0, 8); } catch {} verCache.set(f, v); }
  return verCache.get(f);
}
const versioned = h => h.replace(/(href|src)="((?:css|js)\/[^"?#]+\.(?:css|js))"/g, (m, a, f) => f === 'js/posts.js' || !ver(f) ? m : `${a}="${f}?v=${ver(f)}"`);

// botões de contato (a[data-wa]) e textos de cada canal, conforme atendimento em js/config.js.
// O link certo já sai no HTML e vale sem JavaScript; no celular, js/app.js troca o perfil pela conversa (ig.me).
export function contato(h, CFG){
  const ig = CFG.atendimento === 'instagram' ? CFG.instagram || '' : '';
  const wa = !ig && CFG.whatsapp ? 'https://wa.me/' + CFG.whatsapp : '';
  const modo = ig ? 'instagram' : wa ? 'whatsapp' : '';
  h = h.replace(/ data-modo="(\w+)"( hidden)?/g, (m, x) => ` data-modo="${x}"${x === modo ? '' : ' hidden'}`);
  return h.replace(/<a\b[^>]*\sdata-wa\b[^>]*>/g, tag => {
    const plano = / data-direct\b/.test(tag) && (tag.match(/data-interesse="([^"]*)"/) || [])[1];
    const href = ig || (wa && plano ? `${wa}?text=${encodeURIComponent(`Oi! Vim pela página da Fóton e tenho interesse no ${plano}.`)}` : wa) || '#contato';
    return tag.replace(/ (target|rel)="[^"]*"/g, '').replace(/href="[^"]*"/, `href="${href}"`).replace(/>$/, modo ? ' target="_blank" rel="noopener">' : '>');
  });
}

/**
 * Gera o site inteiro.
 * @param {object} o
 * @param {object} o.CFG configuração (js/config.js)
 * @param {Array} o.POSTS artigos já preparados com R.prep, na ordem de exibição (mais novo primeiro)
 * @param {string} [o.TPL] modelo HTML (padrão: src/site.html)
 * @param {boolean} [o.rss] gera também rss.xml e o link para ele no <head>
 * @param {Array} [o.TERMS] termos publicados do glossário, já preparados com prepTerms
 * @returns {Map<string,string>} caminho do arquivo -> conteúdo
 */
export function buildSite({CFG, POSTS, TPL = read('src/site.html'), TPL2 = read('src/paginas.html'), rss = false, AUTHORS = [], POPULAR = [], TERMS = [], coverShare = false}){
  const SITE = (CFG.site || '').replace(/\/$/, '');
  const esc = R.esc;
  const ORG = {'@context': 'https://schema.org', '@type': 'Organization', name: CFG.nome || 'Fóton Publicidade', url: SITE + '/', logo: SITE + '/img/logo-foton.png'};
  const files = new Map();
  const C = loadContent(CFG);
  const toNum = v => v ? String(v).replace(/[^\d,]/g, '').replace(',', '.') : '';
  // a Fóton como empresa de serviços (sem endereço, telefone ou avaliação inventados)
  const BIZ = {'@context': 'https://schema.org', '@type': 'ProfessionalService', '@id': SITE + '/#empresa', name: ORG.name, url: SITE + '/', logo: ORG.logo, image: SITE + '/img/og-foton.jpg',
    description: 'Agência de landing pages, tráfego pago, Google Meu Negócio e hospedagem, com preço claro e entrega rápida.', inLanguage: 'pt-BR',
    ...(CFG.email ? {email: CFG.email} : {}), ...(CFG.instagram ? {sameAs: [CFG.instagram]} : {}),
    ...(C ? {knowsAbout: C.SERVICES.map(x => x.t), makesOffer: C.PACKS.filter(k => k.setup).map(k => ({'@type': 'Offer', name: 'Plano ' + k.t, description: k.p, url: SITE + '/#planos', price: toNum(k.setupOff || k.setup), priceCurrency: 'BRL'}))} : {})};
  const WEBSITE = {'@context': 'https://schema.org', '@type': 'WebSite', name: ORG.name, url: SITE + '/', inLanguage: 'pt-BR', publisher: {'@id': SITE + '/#empresa'}};
  const FAQLD = C && C.FAQ.length ? {'@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: C.FAQ.map(([q, a]) => ({'@type': 'Question', name: q, acceptedAnswer: {'@type': 'Answer', text: a}}))} : null;
  const SVCLD = C ? C.SERVICES.map(x => ({'@context': 'https://schema.org', '@type': 'Service', name: x.t, description: x.d, serviceType: x.t, provider: {'@id': SITE + '/#empresa'}, url: SITE + '/#servicos', areaServed: {'@type': 'Country', name: 'Brasil'}})) : [];
  const crumb = (name, here) => ({'@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{'@type': 'ListItem', position: 1, name: 'Início', item: SITE + '/'}, {'@type': 'ListItem', position: 2, name, item: SITE + '/' + here}]});
  // conteúdo que antes só aparecia com JavaScript
  const fill = h => !C ? h : h
    .replace('<div class="svxs" id="home-services"></div>', `<div class="svxs" id="home-services">${C.SYS.map((id, i) => C.sysCard(C.SERVICES.find(x => x.id === id), i)).join('')}</div>`)
    .replace('<div class="sec" id="depoimentos" hidden>', C.DEPOIMENTOS.length ? '<div class="sec" id="depoimentos">' : '<div class="sec" id="depoimentos" hidden>')
    .replace('<div class="quotes" id="quotes"></div>', `<div class="quotes" id="quotes">${C.DEPOIMENTOS.map(C.quoteCard).join('')}</div>`)
    .replace(/<div class="packs"><\/div>/g, `<div class="packs">${C.PACKS.map(C.packCard).join('')}</div>`)
    .replace('id="all-services"></div>', `id="all-services">${C.SERVICES.map(x => C.svcCard(x, true)).join('')}</div>`)
    .replace('<div class="faq" id="faq"></div>', `<div class="faq" id="faq">${C.FAQ.map(([q, a]) => `<details><summary>${C.esc(q)}</summary><p>${C.esc(a)}</p></details>`).join('')}</div>`)
    .replace('<div class="team" id="team"></div>', `<div class="team" id="team">${C.TEAM.map((t, i) => `<div class="person"><div class="ph">${C.cover(40 + i)}</div><b>${C.esc(t.r)}</b><span>${C.esc(t.d)}</span></div>`).join('')}</div>`);

  // imagem de compartilhamento: a capa do artigo vira um JPG 1200x630 (WhatsApp e LinkedIn não leem WebP direito)
  const shareImg = p => p && p.coverId ? {url: `${SITE}/media/${p.coverId}/compartilhar.jpg`, w: 1200, h: 630, alt: p.imgAlt || p.t}
    : p && coverShare ? {url: `${SITE}/${R.postUrl(p)}compartilhar.jpg`, w: 1200, h: 630, alt: p.t} : {url: SITE + '/img/og-foton.jpg', w: 1200, h: 630, alt: CFG.nome || 'Fóton Publicidade'};

  function page({view, path: here, title, desc, articleHTML, jsonld, ogType, keepScripts, image, noindex, og, bodyHTML, script}){
    // a landing (src/site.html) tem visual próprio; blog, artigo e prévias do painel usam src/paginas.html
    let h = ['inicio', 'privacidade'].includes(view) ? TPL : TPL2;
    // só a seção desta página fica no HTML
    h = h.replace(/<!-- =+ [^\n]* =+ -->\n?/g, '');
    h = h.replace(/<section class="view" data-view="([a-z]+)"( hidden)?>[\s\S]*?\n<\/section>\n?/g, (m, v) => v === view ? m.replace(/^(<section[^>]*) hidden>/, '$1>') : '');
    h = h.replace('data-page="{{PAGE}}"', `data-page="${view}"`);
    if (articleHTML) h = h.replace('<!--ARTICLE-->', articleHTML);
    h = contato(fill(h), CFG);
    if (bodyHTML) h = h.replace('<!--GLOSSARY-->', bodyHTML);
    // artigos no navegador (busca do blog) só quando o blog está publicado
    if (CFG.blog) h = h.replace('<script src="js/render.js', '<script src="js/posts.js" defer></script>\n<script src="js/render.js');
    if (script) h = h.replace('</body>', `<script src="${script}" defer></script>\n</body>`);
    if (view === 'blog') h = h.replace('<!--POSTS-->', POSTS.map((p, k) => R.postCard(p, k === 0)).join('')).replace('<!--POPULAR-->', R.popular(POPULAR));
    // links internos: #sobre -> sobre/ ; âncoras da própria página continuam na página
    // seções da landing (#planos, #contato...) vistas de outra página apontam para a página inicial
    h = h.replace(/href="#([a-z-]+)"/g, (m, id) => VIEWS.includes(id) ? `href="${PATH[id]}"` : here && LP_IDS.includes(id) ? `href="./#${id}"` : `href="${here}#${id}"`);
    // metadados
    const url = SITE + '/' + here;
    const depth = here.split('/').filter(Boolean).length;
    h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
    h = h.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`);
    h = h.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`);
    h = h.replace(/<meta property="og:type" content="[^"]*">/, `<meta property="og:type" content="${ogType || 'website'}">`);
    h = h.replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`);
    h = h.replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`);
    h = h.replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
    const im = og || {url: abs(SITE, image || '/img/og-foton.jpg'), w: 1200, h: 630, alt: CFG.nome || 'Fóton Publicidade'};
    h = h.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${esc(im.url)}">\n<meta property="og:image:width" content="${im.w}">\n<meta property="og:image:height" content="${im.h}">\n<meta property="og:image:alt" content="${esc(im.alt)}">`);
    h = h.replace(/<meta name="twitter:card" content="[^"]*">/, `<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:title" content="${esc(title)}">\n<meta name="twitter:description" content="${esc(desc)}">\n<meta name="twitter:image" content="${esc(im.url)}">${(og && og.extra) || ''}`);
    // Search Console (verificação) e Google Analytics (só carrega depois do aceite do visitante)
    if (CFG.gsc) h = h.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta name="google-site-verification" content="${esc(CFG.gsc)}">`);
    if (CFG.ga4) h = h.replace('</body>', `<script src="js/consent.js" data-ga="${esc(CFG.ga4)}" defer></script>\n</body>`);
    h = h.replace(/<meta name="claude:search"[^>]*>\n?/, '');
    if (noindex) h = h.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex">');
    // página indexável: idioma declarado e permissão para imagem grande e trecho completo no Google
    else h = h.replace(/(<link rel="canonical" href="[^"]*">)/, `$1\n<link rel="alternate" hreflang="pt-BR" href="${url}">\n<link rel="alternate" hreflang="x-default" href="${url}">\n<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">`);
    const ld = [ORG, ...(jsonld || [])].map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
    h = h.replace('<meta charset="utf-8">', `<meta charset="utf-8">${depth ? `\n<base href="${'../'.repeat(depth)}">` : ''}`);
    const feed = rss && CFG.blog ? `<link rel="alternate" type="application/rss+xml" title="Blog da Fóton" href="${SITE}/rss.xml">\n` : '';
    const glCss = TERMS.length && CFG.blog ? '<link rel="stylesheet" href="css/glossario.css">\n' : '';
    h = h.replace('</head>', `${glCss}${feed}${ld}\n</head>`);
    // a animação do topo e a jornada só existem na página inicial
    if (!keepScripts) h = h.replace(/<script src="js\/(hero|story)\.js"( defer)?><\/script>\n?/g, '');
    h = versioned(h);
    return `<!DOCTYPE html>\n<!-- Gerado por tools/pages.mjs. Edite src/site.html, js/app.js ou js/config.js. -->\n` + h.replace(/^<!DOCTYPE html>\n?/, '');
  }

  const authorUrl = a => `${SITE}/blog/autor/${a.slug}/`;
  const person = a => ({'@type': 'Person', name: a.name, url: authorUrl(a), ...(a.job ? {jobTitle: a.job} : {}), ...(a.photo ? {image: abs(SITE, a.photo)} : {}), ...([a.linkedin, a.instagram].filter(Boolean).length ? {sameAs: [a.linkedin, a.instagram].filter(Boolean)} : {})});

  function articlePage(p, opts = {}){
    const here = R.postUrl(p);
    const im = shareImg(p);
    const faq = R.faqs(p.html || '');
    const og = {...im, extra: `\n<meta property="article:published_time" content="${esc(p.iso_full || p.iso)}">${p.upd ? `\n<meta property="article:modified_time" content="${esc(p.upd_full || p.upd)}">` : ''}\n<meta property="article:section" content="${esc(p.c)}">${p.author ? `\n<meta property="article:author" content="${esc(authorUrl(p.author))}">` : ''}`};
    const ld = [
      {'@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.t, description: p.e, datePublished: p.iso_full || p.iso, dateModified: p.upd_full || p.upd || p.iso, articleSection: p.c, inLanguage: 'pt-BR', wordCount: R.words(p), mainEntityOfPage: SITE + '/' + here, url: SITE + '/' + here, image: {'@type': 'ImageObject', url: im.url, width: im.w, height: im.h}, author: p.author ? person(p.author) : {'@type': 'Organization', name: ORG.name, url: SITE + '/'}, publisher: ORG},
      ...(faq.length ? [{'@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(f => ({'@type': 'Question', name: f.q, acceptedAnswer: {'@type': 'Answer', text: f.a}}))}] : []),
      {'@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        {'@type': 'ListItem', position: 1, name: 'Início', item: SITE + '/'},
        {'@type': 'ListItem', position: 2, name: 'Blog', item: SITE + '/blog/'},
        {'@type': 'ListItem', position: 3, name: p.t, item: SITE + '/' + here}]},
    ];
    return page({view: 'artigo', path: here, title: p.seoTitle || fitTitle(p.t), desc: p.seoDesc || p.e, ogType: 'article', jsonld: ld, og, articleHTML: R.article(p, opts.related || POSTS, SITE, POPULAR).replace('<aside class="art-cta">', articleTermsBox(p, TERMS, R) + '<aside class="art-cta">'), noindex: opts.noindex});
  }

  // página do autor: foto, cargo, bio, redes e a lista dos artigos dele
  function authorPage(a){
    const here = `blog/autor/${a.slug}/`;
    const mine = POSTS.filter(p => p.author && p.author.id === a.id);
    const ld = [
      {'@context': 'https://schema.org', '@type': 'ProfilePage', url: SITE + '/' + here, mainEntity: person(a)},
      {'@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        {'@type': 'ListItem', position: 1, name: 'Início', item: SITE + '/'},
        {'@type': 'ListItem', position: 2, name: 'Blog', item: SITE + '/blog/'},
        {'@type': 'ListItem', position: 3, name: a.name, item: SITE + '/' + here}]},
    ];
    const og = a.photo ? {url: abs(SITE, a.photo), w: 800, h: 800, alt: a.name} : null;
    return page({view: 'artigo', path: here, title: fitTitle(`${a.name}${a.job ? ' · ' + a.job : ''}`), desc: (a.bio || `Artigos de ${a.name} no Blog da Fóton.`).slice(0, 160), ogType: 'profile', jsonld: ld, og, articleHTML: R.authorProfile(a, mine)});
  }

  const out = [];
  const BLOG = !!CFG.blog;
  for (const p of PAGES.filter(x => BLOG || !x.blog)) {
    const extra = p.view === 'inicio' ? [BIZ, WEBSITE, ...SVCLD, ...(FAQLD ? [FAQLD] : [])] : p.view === 'servicos' ? [...SVCLD, ...(FAQLD ? [FAQLD] : []), crumb('Serviços', p.path)] : p.view === 'blog' ? [crumb('Blog', p.path), {'@context': 'https://schema.org', '@type': 'Blog', name: 'Blog da Fóton', url: SITE + '/blog/', inLanguage: 'pt-BR', publisher: {'@id': SITE + '/#empresa'}, blogPost: POSTS.map(x => ({'@type': 'BlogPosting', headline: x.t, url: SITE + '/' + R.postUrl(x), datePublished: x.iso_full || x.iso, ...(x.upd ? {dateModified: x.upd_full || x.upd} : {})}))}] : [crumb({sobre: 'Sobre nós', planos: 'Planos', contato: 'Contato', privacidade: 'Privacidade'}[p.view] || p.title, p.path)];
    // planos: cada pacote como oferta, com setup (uma vez) e mensalidade separados
    if (p.view === 'inicio' && C) extra.push({'@context': 'https://schema.org', '@type': 'OfferCatalog', name: 'Planos da Fóton Publicidade', url: SITE + '/#planos', itemListElement: C.PACKS.filter(k => k.setup && k.mes).map(k => ({'@type': 'Offer', name: 'Plano ' + k.t, description: k.p, url: SITE + '/#planos', priceCurrency: 'BRL', price: toNum(k.setup),
      itemOffered: {'@type': 'Service', name: 'Plano ' + k.t, description: k.l.join('; '), provider: {'@id': SITE + '/#empresa'}},
      priceSpecification: [{'@type': 'UnitPriceSpecification', name: 'Setup (pago uma vez)', price: toNum(k.setup), priceCurrency: 'BRL'},
        {'@type': 'UnitPriceSpecification', name: 'Mensalidade', price: toNum(k.mes), priceCurrency: 'BRL', unitText: 'mês', referenceQuantity: {'@type': 'QuantitativeValue', value: 1, unitCode: 'MON'}}]}))});
    files.set((p.path || '') + 'index.html', page({...p, jsonld: extra, keepScripts: p.view === 'inicio'}));
    out.push({loc: SITE + '/' + p.path, pri: p.view === 'inicio' ? '1.0' : '0.8', mod: ['blog', 'inicio'].includes(p.view) && POSTS[0] ? POSTS.map(x => x.upd || x.iso).sort().pop() : ''});
  }
  for (const p of BLOG ? POSTS : []) {
    files.set(R.postUrl(p) + 'index.html', articlePage(p));
    out.push({loc: SITE + '/' + R.postUrl(p), pri: '0.7', mod: p.upd || p.iso, img: p.coverId ? abs(SITE, p.img) : ''});
  }

  // página de autor só para quem tem artigo publicado
  for (const a of BLOG ? AUTHORS : []) {
    if (!POSTS.some(p => p.author && p.author.id === a.id)) continue;
    files.set(`blog/autor/${a.slug}/index.html`, authorPage(a));
    out.push({loc: `${SITE}/blog/autor/${a.slug}/`, pri: '0.5'});
  }

  // glossário (docs/09-GLOSSARIO.md)
  const gl = BLOG ? glossaryPages({page, TERMS, POSTS, SITE, R}) : {files: new Map(), urls: []};
  for (const [f, s] of gl.files) files.set(f, s);
  out.push(...gl.urls);

  // página 404
  let nf = page({view: 'inicio', path: '', title: 'Página não encontrada · Fóton Publicidade', desc: 'Esta página não existe ou mudou de endereço.'});
  nf = nf.replace(/<section class="view" data-view="inicio">[\s\S]*?\n<\/section>/, `<section class="view" data-view="404"><div class="band page-head nf"><p class="mono kick">Erro 404</p><h1>Este fóton se perdeu.</h1><p class="lead">A página que você procurou não existe ou mudou de endereço.</p><div class="ctas"><a class="btn" href="/">Ir para o início</a><a class="btn btn-line" href="/#planos">Ver os planos</a></div></div></section>`)
    .replace(/<link rel="alternate" hreflang[^>]*>\n?/g, '').replace(/<meta name="robots" content="index[^>]*>\n?/, '').replace(/<link rel="canonical"[^>]*>\n?/, '<meta name="robots" content="noindex">\n').replace(/(?<!data-cfg-)href="(?!https?:|mailto:|\/)([^"#][^"]*)"/g, 'href="/$1"').replace(/src="(?!https?:|\/)([^"]+)"/g, 'src="/$1"').replace(/href="#(?!conteudo")/g, 'href="/#');
  files.set('404.html', nf);

  files.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${out.map(u => `  <url><loc>${xml(u.loc)}</loc>${u.mod ? `<lastmod>${u.mod}</lastmod>` : ''}<priority>${u.pri}</priority>${u.img ? `<image:image><image:loc>${xml(u.img)}</image:loc></image:image>` : ''}</url>`).join('\n')}\n</urlset>\n`);
  files.set('robots.txt', `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);

  if (rss && BLOG) {
    const items = POSTS.slice(0, 30).map(p => `  <item>\n    <title>${xml(p.t)}</title>\n    <link>${SITE}/${R.postUrl(p)}</link>\n    <guid isPermaLink="true">${SITE}/${R.postUrl(p)}</guid>\n    <pubDate>${new Date((p.iso || '1970-01-01') + 'T12:00:00Z').toUTCString()}</pubDate>\n    <category>${xml(p.c)}</category>\n    <description>${xml(p.e)}</description>\n  </item>`).join('\n');
    files.set('rss.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>\n  <title>Blog da Fóton</title>\n  <link>${SITE}/blog/</link>\n  <atom:link href="${SITE}/rss.xml" rel="self" type="application/rss+xml"/>\n  <description>Guias práticos sobre landing pages, tráfego pago, Google Meu Negócio e hospedagem.</description>\n  <language>pt-BR</language>\n${items}\n</channel>\n</rss>\n`);
  }
  return Object.assign(files, {articlePage, count: {pages: PAGES.filter(x => BLOG || !x.blog).length, posts: POSTS.length, urls: out.length}});
}
