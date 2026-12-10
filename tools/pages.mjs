// Monta todas as páginas do site a partir do modelo (src/site.html) e da configuração.
// Usado por tools/build.mjs (gera arquivos estáticos) e pelo servidor (server/index.mjs, gera em memória).
// O site não tem blog: nenhuma página de artigo é publicada. articlePage só existe para a prévia do painel.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
export const R = createRequire(import.meta.url)(path.join(ROOT, 'js/render.js'));

// lê js/config.js como o navegador leria
export function loadFiles(){
  const sandbox = {window: {}};
  vm.runInNewContext(read('js/config.js'), sandbox);
  return {CFG: sandbox.window.FOTON};
}

export const PAGES = [
  {view: 'inicio', path: '', title: 'Fóton Publicidade · Landing pages, tráfego pago e Google Meu Negócio', desc: 'Agência de landing pages, tráfego pago, Google Meu Negócio e hospedagem, com o contato chegando no seu WhatsApp.'},
  {view: 'sobre', path: 'sobre/', title: 'Sobre a Fóton · Fóton Publicidade', desc: 'Conheça a Fóton Publicidade: uma agência focada em fazer o telefone e o WhatsApp das empresas tocarem mais, com página, anúncios, Google e hospedagem.'},
  {view: 'servicos', path: 'servicos/', title: 'Serviços · Landing pages, tráfego pago, hospedagem e Google Meu Negócio', desc: 'Quatro serviços que funcionam juntos: landing pages, tráfego pago no Google e no Meta, hospedagem com domínio e Google Meu Negócio.'},
  {view: 'planos', path: 'planos/', title: 'Planos com setup e mensalidade · Fóton Publicidade', desc: 'Planos Presença, Crescimento e Aceleração: setup pago uma vez e mensalidade fixa, com o que está incluído em cada um.'},
  {view: 'contato', path: 'contato/', title: 'Contato · Fóton Publicidade', desc: 'Fale com a Fóton pelo WhatsApp, e-mail ou formulário e conte o que sua empresa precisa.'},
];
const VIEWS = PAGES.map(p => p.view);
const PATH = Object.fromEntries(PAGES.map(p => [p.view, p.path || './']));
const abs = (SITE, u) => /^https?:/.test(u) ? u : SITE + (u.startsWith('/') ? '' : '/') + u;

/**
 * Gera o site inteiro.
 * @param {object} o
 * @param {object} o.CFG configuração (js/config.js)
 * @param {Array} [o.POSTS] artigos (usados só na prévia do painel, nunca publicados)
 * @param {string} [o.TPL] modelo HTML (padrão: src/site.html)
 * @returns {Map<string,string>} caminho do arquivo -> conteúdo
 */
export function buildSite({CFG, POSTS = [], TPL = read('src/site.html')}){
  const SITE = (CFG.site || '').replace(/\/$/, '');
  const esc = R.esc;
  const ORG = {'@context': 'https://schema.org', '@type': 'Organization', name: CFG.nome || 'Fóton Publicidade', url: SITE + '/', logo: SITE + '/img/logo-foton.png'};
  const files = new Map();

  function page({view, path: here, title, desc, articleHTML, jsonld, ogType, keepScripts, image, noindex}){
    let h = TPL;
    // só a seção desta página fica no HTML
    h = h.replace(/<!-- =+ [^\n]* =+ -->\n?/g, '');
    h = h.replace(/<section class="view" data-view="([a-z]+)"( hidden)?>[\s\S]*?\n<\/section>\n?/g, (m, v) => v === view ? m.replace(' hidden>', '>') : '');
    h = h.replace('data-page="{{PAGE}}"', `data-page="${view}"`);
    if (articleHTML) h = h.replace('<!--ARTICLE-->', articleHTML);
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
    h = h.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${esc(abs(SITE, image || '/img/og-foton.jpg'))}">`);
    h = h.replace(/<meta name="claude:search"[^>]*>\n?/, '');
    if (noindex) h = h.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex">');
    const ld = [ORG, ...(jsonld || [])].map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n');
    h = h.replace('<meta charset="utf-8">', `<meta charset="utf-8">${depth ? `\n<base href="${'../'.repeat(depth)}">` : ''}`);
    h = h.replace('</head>', `${ld}\n</head>`);
    // a animação do topo e a jornada só existem na página inicial
    if (!keepScripts) h = h.replace(/<script src="js\/(hero|story)\.js"><\/script>\n?/g, '');
    return `<!DOCTYPE html>\n<!-- Gerado por tools/pages.mjs. Edite src/site.html ou js/config.js. -->\n` + h.replace(/^<!DOCTYPE html>\n?/, '');
  }

  // prévia de artigo do painel (noindex); não vira página pública
  function articlePage(p, opts = {}){
    const here = R.postUrl(p);
    const img = p.img ? abs(SITE, p.img) : SITE + '/img/og-foton.jpg';
    const ld = [
      {'@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.t, description: p.e, datePublished: p.iso, dateModified: p.upd || p.iso, articleSection: p.c, inLanguage: 'pt-BR', mainEntityOfPage: SITE + '/' + here, url: SITE + '/' + here, image: img, author: {'@type': 'Organization', name: ORG.name}, publisher: ORG},
      {'@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        {'@type': 'ListItem', position: 1, name: 'Início', item: SITE + '/'},
        {'@type': 'ListItem', position: 2, name: 'Blog', item: SITE + '/blog/'},
        {'@type': 'ListItem', position: 3, name: p.t, item: SITE + '/' + here}]},
    ];
    return page({view: 'artigo', path: here, title: p.seoTitle || `${p.t} · Blog da Fóton`, desc: p.seoDesc || p.e, ogType: 'article', jsonld: ld, image: p.img, articleHTML: R.article(p, opts.related || POSTS, SITE), noindex: opts.noindex});
  }

  const out = [];
  for (const p of PAGES) {
    files.set((p.path || '') + 'index.html', page({...p, keepScripts: p.view === 'inicio'}));
    out.push({loc: SITE + '/' + p.path, pri: p.view === 'inicio' ? '1.0' : '0.8'});
  }

  // página 404
  let nf = page({view: 'inicio', path: '', title: 'Página não encontrada · Fóton Publicidade', desc: 'Esta página não existe ou mudou de endereço.'});
  nf = nf.replace(/<section class="view" data-view="inicio">[\s\S]*?\n<\/section>/, `<section class="view" data-view="404"><div class="band page-head nf"><p class="mono kick">Erro 404</p><h1>Este fóton se perdeu.</h1><p class="lead">A página que você procurou não existe ou mudou de endereço.</p><div class="ctas"><a class="btn" href="/">Ir para o início</a><a class="btn btn-ghost" href="/contato/">Falar com a Fóton</a></div></div></section>`)
    .replace(/<link rel="canonical"[^>]*>\n?/, '<meta name="robots" content="noindex">\n').replace(/href="(?!https?:|mailto:|\/)([^"#][^"]*)"/g, 'href="/$1"').replace(/src="(?!https?:|\/)([^"]+)"/g, 'src="/$1"');
  files.set('404.html', nf);

  files.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${out.map(u => `  <url><loc>${u.loc}</loc>${u.mod ? `<lastmod>${u.mod}</lastmod>` : ''}<priority>${u.pri}</priority></url>`).join('\n')}\n</urlset>\n`);
  files.set('robots.txt', `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`);

  return Object.assign(files, {articlePage, count: {pages: PAGES.length, urls: out.length}});
}
