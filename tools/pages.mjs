// Monta todas as páginas do site a partir do modelo (src/site.html), da configuração e dos artigos.
// Usado por tools/build.mjs (gera arquivos estáticos) e pelo servidor (server/index.mjs, gera em memória
// com os artigos vindos do banco). Mesma saída nos dois casos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {prepTerms, glossaryPages, articleTermsBox} from './glossary.mjs';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
export const R = createRequire(import.meta.url)(path.join(ROOT, 'js/render.js'));

// lê js/config.js, js/posts.js e js/glossario.js como o navegador leria
export function loadFiles(){
  const sandbox = {window: {}};
  vm.runInNewContext(read('js/config.js') + ';' + read('js/posts.js') + ';' + (fs.existsSync(path.join(ROOT, 'js/glossario.js')) ? read('js/glossario.js') : ''), sandbox);
  return {CFG: sandbox.window.FOTON, RAW_POSTS: sandbox.window.POSTS, RAW_GLOSSARY: sandbox.window.GLOSSARY || []};
}
export {prepTerms};

export const PAGES = [
  {view: 'inicio', path: '', title: 'Fóton Publicidade · Landing pages, tráfego pago e Google Meu Negócio', desc: 'Agência de landing pages, tráfego pago, Google Meu Negócio e hospedagem, com o contato chegando no seu WhatsApp.'},
  {view: 'sobre', path: 'sobre/', title: 'Sobre a Fóton · Fóton Publicidade', desc: 'Conheça a Fóton Publicidade: uma agência focada em fazer o telefone e o WhatsApp das empresas tocarem mais, com página, anúncios, Google e hospedagem.'},
  {view: 'servicos', path: 'servicos/', title: 'Serviços · Landing pages, tráfego pago, hospedagem e Google Meu Negócio', desc: 'Quatro serviços que funcionam juntos: landing pages, tráfego pago no Google e no Meta, hospedagem com domínio e Google Meu Negócio.'},
  {view: 'planos', path: 'planos/', title: 'Planos com setup e mensalidade · Fóton Publicidade', desc: 'Planos Presença, Crescimento e Aceleração: setup pago uma vez e mensalidade fixa, com o que está incluído em cada um.'},
  {view: 'blog', path: 'blog/', title: 'Blog da Fóton · Guias de landing page, anúncios e Google', desc: 'Guias práticos sobre landing pages, tráfego pago, Google Meu Negócio e hospedagem, escritos para quem toca o próprio negócio.'},
  {view: 'contato', path: 'contato/', title: 'Contato · Fóton Publicidade', desc: 'Fale com a Fóton pelo WhatsApp, e-mail ou formulário e conte o que sua empresa precisa.'},
];
const VIEWS = PAGES.map(p => p.view);
const PATH = Object.fromEntries(PAGES.map(p => [p.view, p.path || './']));
const xml = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const abs = (SITE, u) => /^https?:/.test(u) ? u : SITE + (u.startsWith('/') ? '' : '/') + u;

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
export function buildSite({CFG, POSTS, TPL = read('src/site.html'), rss = false, AUTHORS = [], POPULAR = [], TERMS = []}){
  const SITE = (CFG.site || '').replace(/\/$/, '');
  const esc = R.esc;
  const ORG = {'@context': 'https://schema.org', '@type': 'Organization', name: CFG.nome || 'Fóton Publicidade', url: SITE + '/', logo: SITE + '/img/logo-foton.png'};
  const files = new Map();

  // imagem de compartilhamento: a capa do artigo vira um JPG 1200x630 (WhatsApp e LinkedIn não leem WebP direito)
  const shareImg = p => p && p.coverId ? {url: `${SITE}/media/${p.coverId}/compartilhar.jpg`, w: 1200, h: 630, alt: p.imgAlt || p.t} : {url: SITE + '/img/og-foton.jpg', w: 1200, h: 630, alt: CFG.nome || 'Fóton Publicidade'};

  function page({view, path: here, title, desc, articleHTML, jsonld, ogType, keepScripts, image, noindex, og, bodyHTML, script}){
    let h = TPL;
    // só a seção desta página fica no HTML
    h = h.replace(/<!-- =+ [^\n]* =+ -->\n?/g, '');
    h = h.replace(/<section class="view" data-view="([a-z]+)"( hidden)?>[\s\S]*?\n<\/section>\n?/g, (m, v) => v === view ? m.replace(' hidden>', '>') : '');
    h = h.replace('data-page="{{PAGE}}"', `data-page="${view}"`);
    if (articleHTML) h = h.replace('<!--ARTICLE-->', articleHTML);
    if (bodyHTML) h = h.replace('<!--GLOSSARY-->', bodyHTML);
    if (script) h = h.replace('</body>', `<script src="${script}"></script>\n</body>`);
    if (view === 'blog') h = h.replace('<!--POSTS-->', POSTS.map((p, k) => R.postCard(p, k === 0)).join('')).replace('<!--POPULAR-->', R.popular(POPULAR));
    // links internos: #sobre -> sobre/ ; âncoras da própria página continuam na página
    h = h.replace(/href="#([a-z-]+)"/g, (m, id) => VIEWS.includes(id) ? `href="${PATH[id]}"` : `href="${here}#${id}"`);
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
    const ld = [ORG, ...(jsonld || [])].map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
    h = h.replace('<meta charset="utf-8">', `<meta charset="utf-8">${depth ? `\n<base href="${'../'.repeat(depth)}">` : ''}`);
    const feed = rss ? `<link rel="alternate" type="application/rss+xml" title="Blog da Fóton" href="${SITE}/rss.xml">\n` : '';
    const glCss = TERMS.length ? '<link rel="stylesheet" href="css/glossario.css">\n' : '';
    h = h.replace('</head>', `${glCss}${feed}${ld}\n</head>`);
    // a animação do topo e a jornada só existem na página inicial
    if (!keepScripts) h = h.replace(/<script src="js\/(hero|story)\.js"><\/script>\n?/g, '');
    return `<!DOCTYPE html>\n<!-- Gerado por tools/pages.mjs. Edite src/site.html, js/posts.js ou js/config.js (ou os artigos pelo painel). -->\n` + h.replace(/^<!DOCTYPE html>\n?/, '');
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
    return page({view: 'artigo', path: here, title: p.seoTitle || `${p.t} · Blog da Fóton`, desc: p.seoDesc || p.e, ogType: 'article', jsonld: ld, og, articleHTML: R.article(p, opts.related || POSTS, SITE, POPULAR).replace('<aside class="art-cta">', articleTermsBox(p, TERMS, R) + '<aside class="art-cta">'), noindex: opts.noindex});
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
    return page({view: 'artigo', path: here, title: `${a.name}${a.job ? ' · ' + a.job : ''} · Blog da Fóton`, desc: (a.bio || `Artigos de ${a.name} no Blog da Fóton.`).slice(0, 160), ogType: 'profile', jsonld: ld, og, articleHTML: R.authorProfile(a, mine)});
  }

  const out = [];
  for (const p of PAGES) {
    const extra = p.view === 'blog' ? [{'@context': 'https://schema.org', '@type': 'Blog', name: 'Blog da Fóton', url: SITE + '/blog/', blogPost: POSTS.map(x => ({'@type': 'BlogPosting', headline: x.t, url: SITE + '/' + R.postUrl(x), datePublished: x.iso}))}] : [];
    files.set((p.path || '') + 'index.html', page({...p, jsonld: extra, keepScripts: p.view === 'inicio'}));
    out.push({loc: SITE + '/' + p.path, pri: p.view === 'inicio' ? '1.0' : '0.8', mod: p.view === 'blog' && POSTS[0] ? POSTS[0].upd || POSTS[0].iso : ''});
  }
  for (const p of POSTS) {
    files.set(R.postUrl(p) + 'index.html', articlePage(p));
    out.push({loc: SITE + '/' + R.postUrl(p), pri: '0.7', mod: p.upd || p.iso});
  }

  // página de autor só para quem tem artigo publicado
  for (const a of AUTHORS) {
    if (!POSTS.some(p => p.author && p.author.id === a.id)) continue;
    files.set(`blog/autor/${a.slug}/index.html`, authorPage(a));
    out.push({loc: `${SITE}/blog/autor/${a.slug}/`, pri: '0.5'});
  }

  // glossário (docs/09-GLOSSARIO.md)
  const gl = glossaryPages({page, TERMS, POSTS, SITE, R});
  for (const [f, s] of gl.files) files.set(f, s);
  out.push(...gl.urls);

  // página 404
  let nf = page({view: 'inicio', path: '', title: 'Página não encontrada · Fóton Publicidade', desc: 'Esta página não existe ou mudou de endereço.'});
  nf = nf.replace(/<section class="view" data-view="inicio">[\s\S]*?\n<\/section>/, `<section class="view" data-view="404"><div class="band page-head nf"><p class="mono kick">Erro 404</p><h1>Este fóton se perdeu.</h1><p class="lead">A página que você procurou não existe ou mudou de endereço.</p><div class="ctas"><a class="btn" href="/">Ir para o início</a><a class="btn btn-ghost" href="/blog/">Ver o blog</a></div></div></section>`)
    .replace(/<link rel="canonical"[^>]*>\n?/, '<meta name="robots" content="noindex">\n').replace(/href="(?!https?:|mailto:|\/)([^"#][^"]*)"/g, 'href="/$1"').replace(/src="(?!https?:|\/)([^"]+)"/g, 'src="/$1"');
  files.set('404.html', nf);

  files.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${out.map(u => `  <url><loc>${u.loc}</loc>${u.mod ? `<lastmod>${u.mod}</lastmod>` : ''}<priority>${u.pri}</priority></url>`).join('\n')}\n</urlset>\n`);
  files.set('robots.txt', `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);

  if (rss) {
    const items = POSTS.slice(0, 30).map(p => `  <item>\n    <title>${xml(p.t)}</title>\n    <link>${SITE}/${R.postUrl(p)}</link>\n    <guid isPermaLink="true">${SITE}/${R.postUrl(p)}</guid>\n    <pubDate>${new Date((p.iso || '1970-01-01') + 'T12:00:00Z').toUTCString()}</pubDate>\n    <category>${xml(p.c)}</category>\n    <description>${xml(p.e)}</description>\n  </item>`).join('\n');
    files.set('rss.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>\n  <title>Blog da Fóton</title>\n  <link>${SITE}/blog/</link>\n  <atom:link href="${SITE}/rss.xml" rel="self" type="application/rss+xml"/>\n  <description>Guias práticos sobre landing pages, tráfego pago, Google Meu Negócio e hospedagem.</description>\n  <language>pt-BR</language>\n${items}\n</channel>\n</rss>\n`);
  }
  return Object.assign(files, {articlePage, count: {pages: PAGES.length, posts: POSTS.length, urls: out.length}});
}
