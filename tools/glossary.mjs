// Glossário da Fóton: páginas /glossario/ e /glossario/<termo>/, dados estruturados (DefinedTerm),
// entradas do sitemap e a caixa "Termos deste artigo" nos artigos.
// Usado por tools/pages.mjs (build estático e servidor). Plano em docs/09-GLOSSARIO.md.

// assuntos do glossário, na ordem dos filtros; cada um aponta para o serviço que resolve
export const TOPICS = ['Tráfego pago', 'Métricas', 'Landing pages', 'Google Meu Negócio', 'Hospedagem'];
const CTA = {
  'Tráfego pago': ['Quer anunciar sem desperdiçar verba?', 'Conversamos sobre seu objetivo e o orçamento que faz sentido para começar.', 'Tráfego pago'],
  'Métricas': ['Quer entender o que seus anúncios estão trazendo?', 'Olhamos com você os números que importam para o seu negócio.', 'Tráfego pago'],
  'Landing pages': ['Quer uma página feita para gerar conversas?', 'Conte o que você vende e mostramos como seria a sua landing page.', 'Landing pages'],
  'Google Meu Negócio': ['Seu perfil no Google está completo?', 'Fazemos uma revisão do seu perfil e indicamos o que ajustar primeiro.', 'Google Meu Negócio'],
  'Hospedagem': ['Seu site está rápido e seguro?', 'Avaliamos a hospedagem atual e explicamos o que mudaria.', 'Hospedagem'],
};
export const termUrl = t => `glossario/${t.s}/`;
const norm = v => String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const letterOf = t => { const c = norm(t.t).charAt(0).toUpperCase(); return /[A-Z]/.test(c) ? c : '#'; };
// "Landing page" -> "landing page"; siglas e nomes próprios (CPC, Google Ads) ficam como estão
const inPhrase = t => /^[A-ZÀ-Ú][a-zà-ú0-9-]*( [a-zà-ú0-9-]+)*$/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;

// normaliza a lista (vinda de js/glossario.js ou do banco) e ordena de A a Z
export function prepTerms(list){
  return (list || []).map(x => ({
    s: x.s, t: x.t, n: x.n || '', d: x.d || '', c: x.c || '', a: x.a || [], r: x.r || [], p: x.p || [], html: x.html || '',
    autor: x.autor || '', author: x.author || null, iso: x.iso || '', upd: x.upd || '', updLabel: x.updLabel || '', seoTitle: x.seoTitle || '', seoDesc: x.seoDesc || '',
  })).filter(x => x.s && x.t).sort((a, b) => a.t.localeCompare(b.t, 'pt-BR', {sensitivity: 'base'}));
}

// termos citados num texto (pelo nome e pelos sinônimos), na ordem em que aparecem
export function termsIn(text, TERMS, skip){
  const plain = norm(String(text).replace(/<[^>]+>/g, ' '));
  const found = [];
  for (const t of TERMS) {
    if (t.s === skip) continue;
    let at = -1;
    for (const w of [t.t, t.n, ...t.a]) {
      const k = norm(w).trim();
      if (k.length < 3) continue;
      const m = new RegExp(`(^|[^a-z0-9])${reEsc(k)}($|[^a-z0-9])`).exec(plain);
      if (m && (at < 0 || m.index < at)) at = m.index;
    }
    if (at >= 0) found.push([at, t]);
  }
  return found.sort((a, b) => a[0] - b[0]).map(x => x[1]);
}

// caixa no fim do artigo com os termos do glossário que o texto usa
export function articleTermsBox(p, TERMS, R){
  if (!TERMS.length) return '';
  const list = termsIn(p.html != null ? p.html : (p.b || []).map(R.block).join(' '), TERMS).slice(0, 8);
  if (!list.length) return '';
  return `<nav class="gl-inart" aria-label="Termos do glossário neste artigo"><b>Termos deste artigo</b><ul>${list.map(t => `<li><a href="${termUrl(t)}">${R.esc(t.t)}</a></li>`).join('')}</ul><a class="link-arrow" href="glossario/">Ver o glossário completo</a></nav>`;
}

/**
 * Gera /glossario/ e uma página por termo.
 * @param {object} o
 * @param {Function} o.page monta a página com o modelo do site (de buildSite)
 * @param {Array} o.TERMS termos já preparados com prepTerms (só os publicados)
 * @param {Array} o.POSTS artigos publicados
 * @param {string} o.SITE endereço do site sem barra no fim
 * @param {object} o.R js/render.js
 * @returns {{files: Array<[string,string]>, urls: Array<object>}}
 */
export function glossaryPages({page, TERMS, POSTS, SITE, R}){
  const esc = R.esc, files = [], urls = [];
  if (!TERMS.length) return {files, urls};
  const SET = {'@type': 'DefinedTermSet', '@id': SITE + '/glossario/#glossario', name: 'Glossário de marketing da Fóton', url: SITE + '/glossario/'};
  const crumbs = (extra) => ({'@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    {'@type': 'ListItem', position: 1, name: 'Início', item: SITE + '/'},
    {'@type': 'ListItem', position: 2, name: 'Blog', item: SITE + '/blog/'},
    {'@type': 'ListItem', position: 3, name: 'Glossário', item: SITE + '/glossario/'},
    ...(extra ? [{'@type': 'ListItem', position: 4, name: extra.t, item: SITE + '/' + termUrl(extra)}] : [])]});
  const bySlug = new Map(TERMS.map(t => [t.s, t]));
  const lastmod = TERMS.reduce((m, t) => (t.upd || t.iso) > m ? (t.upd || t.iso) : m, '');

  // ---------- índice ----------
  const groups = new Map();
  for (const t of TERMS) { const l = letterOf(t); if (!groups.has(l)) groups.set(l, []); groups.get(l).push(t); }
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  const topics = TOPICS.filter(c => TERMS.some(t => t.c === c));
  const index = `<nav class="crumbs" aria-label="Você está em"><ol><li><a href="./">Início</a></li><li><a href="blog/">Blog</a></li><li aria-current="page">Glossário</li></ol></nav>
  <header class="gl-head">
    <h1>Glossário de marketing digital</h1>
    <p class="lead">Os termos que aparecem quando o assunto é anúncio, site e Google, explicados sem complicação. Cada um tem uma página com exemplo e o que fazer na prática.</p>
  </header>
  <div class="filters gl-filters" role="search">
    <div class="chips" id="gl-chips" aria-label="Filtrar por assunto"><button class="chip" type="button" aria-pressed="true" data-c="">Todos</button>${topics.map(c => `<button class="chip" type="button" aria-pressed="false" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <label class="search"><span class="sr">Buscar no glossário</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="gl-q" type="search" placeholder="Buscar termo, ex.: CPC" autocomplete="off"></label>
  </div>
  <nav class="gl-az" aria-label="Letras">${letters.map(l => groups.has(l) ? `<a href="glossario/#letra-${l.toLowerCase()}" data-l="${l}">${l}</a>` : `<span aria-hidden="true">${l}</span>`).join('')}</nav>
  <p class="count" id="gl-count" aria-live="polite">${TERMS.length} termos</p>
  <div class="gl-groups" id="gl-list">${[...groups].map(([l, list]) => `<section class="gl-group" id="letra-${l.toLowerCase()}" data-l="${l}"><h2>${l}</h2><ul>${list.map(t => `<li data-c="${esc(t.c)}" data-q="${esc(norm([t.t, t.n, ...t.a, t.d].join(' ')))}"><a href="${termUrl(t)}"><b>${esc(t.t)}</b>${t.n ? `<span>${esc(t.n)}</span>` : ''}</a><p>${esc(t.d)}</p></li>`).join('')}</ul></section>`).join('')}</div>
  <p class="empty" id="gl-empty" hidden>Nenhum termo encontrado. <button type="button" class="link-btn" id="gl-clear">Limpar busca</button></p>
  <aside class="art-cta gl-cta"><h2>Não achou o termo que procurava?</h2><p>Mande a dúvida para a gente. Respondemos e, se fizer sentido, ele entra no glossário.</p><a class="btn" href="contato/?assunto=Glossário">Mandar minha dúvida</a></aside>`;
  const indexLd = [{'@context': 'https://schema.org', ...SET, description: 'Termos de marketing digital explicados de forma simples: tráfego pago, métricas, landing pages, Google e hospedagem.', inLanguage: 'pt-BR',
    hasDefinedTerm: TERMS.map(t => ({'@type': 'DefinedTerm', name: t.t, description: t.d, url: SITE + '/' + termUrl(t)}))}, crumbs()];
  files.push(['glossario/index.html', page({view: 'glossario', path: 'glossario/', title: 'Glossário de marketing digital · Fóton Publicidade', desc: 'O que é CPC, CTR, landing page, tráfego pago e outros termos de marketing, explicados de forma simples para quem toca o próprio negócio.', jsonld: indexLd, bodyHTML: index, script: 'js/glossario-ui.js'})]);
  urls.push({loc: SITE + '/glossario/', pri: '0.7', mod: lastmod});

  // ---------- um termo ----------
  for (const t of TERMS) {
    const here = termUrl(t), url = SITE + '/' + here;
    const cta = CTA[t.c] || ['Quer aplicar isso na sua empresa?', 'Conte seu momento em uma conversa rápida.', ''];
    const rel = t.r.map(s => bySlug.get(s)).filter(Boolean);
    // artigos: os escolhidos no painel; sem escolha, os que citam o termo
    let posts = t.p.map(s => POSTS.find(x => x.s === s)).filter(Boolean);
    if (!posts.length) posts = POSTS.filter(p => termsIn(p.html != null ? p.html : (p.b || []).map(R.block).join(' '), [t]).length);
    posts = posts.slice(0, 3);
    const alt = [t.n, ...t.a].filter(Boolean).filter((v, i, a) => a.findIndex(x => norm(x) === norm(v)) === i && norm(v) !== norm(t.t));
    const html = `<nav class="crumbs" aria-label="Você está em"><ol><li><a href="./">Início</a></li><li><a href="blog/">Blog</a></li><li><a href="glossario/">Glossário</a></li><li aria-current="page">${esc(t.t)}</li></ol></nav>
  <header class="art-head gl-term-head">
    ${t.c ? `<a class="cat" href="glossario/?assunto=${encodeURIComponent(t.c)}">${esc(t.c)}</a>` : ''}<h1>O que é ${esc(inPhrase(t.t))}?</h1>
    ${t.n ? `<p class="gl-full">${esc(t.n)}</p>` : ''}
    <p class="gl-def"><span class="mono">Definição</span>${esc(t.d)}</p>
    <div class="meta">${t.upd || t.iso ? `<span>${t.upd ? 'Atualizado' : 'Publicado'} em <time datetime="${t.upd || t.iso}">${esc(t.updLabel || t.upd || t.iso)}</time></span>` : ''}<span>Por ${t.author && POSTS.some(p => p.author && p.author.id === t.author.id) ? `<a href="blog/autor/${esc(t.author.slug)}/">${esc(t.author.name)}</a>` : esc(t.autor || 'Fóton Publicidade')}</span></div>
  </header>
  <div class="art-grid gl-grid">
    <aside class="gl-side">${rel.length ? `<b>Termos relacionados</b><ul>${rel.map(x => `<li><a href="${termUrl(x)}">${esc(x.t)}</a></li>`).join('')}</ul>` : ''}<a class="link-arrow" href="glossario/">Todos os termos</a></aside>
    <div class="art-body">${t.html}
      ${alt.length ? `<p class="gl-alt"><b>Também chamado de:</b> ${alt.map(esc).join(', ')}.</p>` : ''}
      <aside class="art-cta"><h2>${esc(cta[0])}</h2><p>${esc(cta[1])}</p><a class="btn" href="contato/?assunto=${encodeURIComponent(cta[2] || t.c)}">Falar com a Fóton</a></aside>
    </div>
  </div>
  ${posts.length ? `<section class="related" aria-labelledby="rel-h"><h2 class="rel-h" id="rel-h">Artigos que falam de ${esc(t.t)}</h2><div class="posts rel">${posts.map(x => R.postCard(x, false, 'h3')).join('')}</div></section>` : ''}`;
    const ld = [{'@context': 'https://schema.org', '@type': 'DefinedTerm', '@id': url + '#termo', name: t.t, ...(alt.length ? {alternateName: alt} : {}), description: t.d, url, inLanguage: 'pt-BR', inDefinedTermSet: SET}, crumbs(t)];
    files.push([here + 'index.html', page({view: 'artigo', path: here, title: t.seoTitle || `O que é ${inPhrase(t.t)}? · Glossário da Fóton`, desc: t.seoDesc || t.d, jsonld: ld, articleHTML: html})]);
    urls.push({loc: url, pri: '0.6', mod: t.upd || t.iso});
  }
  return {files, urls};
}
