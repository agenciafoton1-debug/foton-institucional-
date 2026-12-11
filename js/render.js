/* Peças de HTML usadas tanto no navegador (js/app.js) quanto no gerador de páginas (tools/build.mjs).
   Fonte única: os cartões e o artigo saem iguais no site e nas páginas estáticas. */
(function (root) {
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const strip = v => String(v).replace(/<[^>]+>/g, '');
const rnd = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const MES = {jan:1, fev:2, mar:3, abr:4, mai:5, jun:6, jul:7, ago:8, set:9, out:10, nov:11, dez:12};
// "9 dez 2026" -> "2026-12-09"
const isoDate = d => { const m = String(d).match(/(\d+)\s+(\w{3})\w*\s+(\d{4})/); return m ? `${m[3]}-${String(MES[m[2].toLowerCase()] || 1).padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
const slugify = t => strip(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// palavras do texto do artigo (sem as tags); o tempo de leitura sai daqui, a ~200 palavras por minuto
const words = p => (strip(p.html != null ? p.html : (p.b || []).map(x => typeof x === 'string' ? x : x.h || x.tip || (x.l || x.n || []).join(' ')).join(' ')).match(/\S+/g) || []).length;
const readMin = n => Math.max(1, Math.ceil(n / 200));
function prep(list){
  return (list || []).map((p, i) => ({...p, i, m: readMin(words(p)), iso: p.iso || isoDate(p.d)}));
}
// perguntas frequentes no texto: blocos <details><summary>Pergunta</summary>resposta</details>
const faqs = h => [...String(h).matchAll(/<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)].map(m => ({q: strip(m[1]).trim(), a: strip(m[2]).replace(/\s+/g, ' ').trim()})).filter(f => f.q && f.a);

// capa abstrata por assunto: o fóton da logo (esfera com rastro) encontra um desenho do tema.
// Não é foto de caso real. Cada assunto tem seu desenho; a posição varia por artigo.
const MOTIF = {
  // um mapa com o pino e os anéis de alcance
  'Google Meu Negócio': (r, x, y) => `<g fill="none" stroke="#9fbaff">${[18, 34, 52].map((k, i) => `<circle cx="${x}" cy="${y}" r="${k}" opacity="${(.5 - i * .14).toFixed(2)}"/>`).join('')}</g>
    <path d="M${x} ${y + 4}c-9-12-14-19-14-26a14 14 0 0 1 28 0c0 7-5 14-14 26z" fill="#e6eeff"/><circle cx="${x}" cy="${y - 22}" r="5" fill="#3568fe"/>
    <path d="M0 ${y + 40} Q120 ${y + 10} 320 ${y + 52}M0 ${y + 70} Q170 ${y + 40} 320 ${y + 84}" stroke="#6998ff" stroke-opacity=".25" fill="none"/>`,
  // a página no celular com o botão aceso
  'Landing pages': (r, x, y) => `<rect x="${x - 34}" y="${y - 56}" width="68" height="118" rx="12" fill="#0c1430" stroke="#6998ff" stroke-opacity=".6"/>
    <rect x="${x - 24}" y="${y - 40}" width="40" height="6" rx="3" fill="#e6eeff" opacity=".9"/><rect x="${x - 24}" y="${y - 28}" width="48" height="4" rx="2" fill="#9aa0b4" opacity=".5"/><rect x="${x - 24}" y="${y - 20}" width="34" height="4" rx="2" fill="#9aa0b4" opacity=".5"/>
    <rect x="${x - 24}" y="${y + 34}" width="48" height="12" rx="6" fill="url(#cg${r})"/>`,
  // ondas de anúncio se espalhando a partir da fenda
  'Tráfego pago': (r, x, y) => `<path d="M${x - 70} ${y - 60}V${y - 10}M${x - 70} ${y + 10}V${y + 60}" stroke="#9fbaff" stroke-width="3" opacity=".7"/>
    <g fill="none" stroke="#6998ff">${[30, 58, 86, 114].map((k, i) => `<path d="M${x - 70} ${y - k * .9}A${k} ${k} 0 0 1 ${x - 70} ${y + k * .9}" opacity="${(.6 - i * .12).toFixed(2)}" transform="translate(${k * .35} 0)"/>`).join('')}</g>`,
  // servidores empilhados com as luzes acesas
  'Hospedagem': (r, x, y) => [0, 1, 2].map(i => `<rect x="${x - 44}" y="${y - 40 + i * 28}" width="88" height="22" rx="5" fill="#0c1430" stroke="#6998ff" stroke-opacity=".5"/><circle cx="${x - 32}" cy="${y - 29 + i * 28}" r="3" fill="${i === 1 ? '#25d366' : '#6998ff'}"/><rect x="${x - 2}" y="${y - 31 + i * 28}" width="34" height="4" rx="2" fill="#9aa0b4" opacity=".4"/>`).join(''),
};
function cover(n, cat){
  const r = rnd(n * 97 + 11);
  const m = MOTIF[cat];
  const mx = Math.round(m ? 190 + r() * 60 : 160), my = Math.round(m ? 70 + r() * 14 : 75);
  const cx = m ? 40 + r() * 70 : 70 + r() * 180, cy = 50 + r() * 34;
  let trail = '';
  for (let k = 3; k > 0; k--) trail += `<circle cx="${(cx - k * 13).toFixed(1)}" cy="${(cy + k * .6).toFixed(1)}" r="${(9 - k * 1.2).toFixed(1)}" fill="#6a63e8" opacity="${(.12 + (3 - k) * .07).toFixed(2)}"/>`;
  let dots = '';
  for (let k = 0; k < 16; k++) dots += `<circle cx="${(r() * 320).toFixed(1)}" cy="${(r() * 180).toFixed(1)}" r="${(r() * 1.2 + .3).toFixed(2)}" fill="#fff" opacity="${(r() * .5 + .15).toFixed(2)}"/>`;
  return `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <defs><linearGradient id="cg${n}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#3568fe"/><stop offset="1" stop-color="#7542f3"/></linearGradient>
    <radialGradient id="cb${n}" cx="${(mx / 320).toFixed(2)}" cy=".45" r=".7"><stop offset="0" stop-color="#18245e"/><stop offset="1" stop-color="#070b1c"/></radialGradient>
    <radialGradient id="co${n}"><stop offset="0" stop-color="#cfe0ff"/><stop offset=".45" stop-color="#6998ff" stop-opacity=".5"/><stop offset="1" stop-color="#3568fe" stop-opacity="0"/></radialGradient></defs>
    <rect width="320" height="180" fill="url(#cb${n})"/>${dots}
    ${m ? m(n, mx, my) : `<path d="M0 ${(170 - r() * 30).toFixed(1)} Q160 ${(70 + r() * 50).toFixed(1)} 320 ${(40 + r() * 40).toFixed(1)} V180 H0Z" fill="url(#cg${n})" opacity=".55"/>`}
    ${trail}<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="24" fill="url(#co${n})"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="8" fill="#6998ff"/><circle cx="${(cx - 2.5).toFixed(1)}" cy="${(cy - 2.5).toFixed(1)}" r="3" fill="#f2f6ff"/></svg>`;
}

// capa: foto enviada pelo painel (p.img) ou a arte abstrata gerada
const coverOf = (p, eager) => p.img ? `<img src="${esc(p.img)}" alt="${esc(p.imgAlt || '')}"${eager ? '' : ' loading="lazy"'} decoding="async">` : cover(p.i + 1, p.c);
const postUrl = p => `blog/${p.s}/`;
const authorUrl = a => `blog/autor/${a.slug}/`;
const avatar = (a, size) => a.photo ? `<img class="avatar" src="${esc(a.photo)}" alt="" width="${size}" height="${size}" loading="lazy">` : `<span class="avatar" aria-hidden="true" style="width:${size}px;height:${size}px">${esc(a.name.trim()[0] || 'F')}</span>`;
const postCard = (p, big, hn) => `<article class="post${big ? ' feat' : ''}">
  <div class="cover">${coverOf(p, big)}</div>
  <div class="body"><span class="cat">${esc(p.c)}</span><${hn || (big ? 'h2' : 'h3')}><a class="stretch" href="${postUrl(p)}">${esc(p.t)}</a></${hn || (big ? 'h2' : 'h3')}><p>${esc(p.e)}</p>
  <div class="meta"><time datetime="${p.iso}">${esc(p.d)}</time><span>${p.m} min de leitura</span></div></div></article>`;

// corpo do artigo: conteúdo nosso, com <b> permitido; subtítulos ganham âncora para o índice
const block = x => typeof x === 'string' ? `<p>${x}</p>`
  : x.h ? `<h2 id="${slugify(x.h)}">${x.h}</h2>`
  : x.l ? `<ul>${x.l.map(i => `<li>${i}</li>`).join('')}</ul>`
  : x.n ? `<ol>${x.n.map(i => `<li>${i}</li>`).join('')}</ol>`
  : x.tip ? `<aside class="tip">${x.tip}</aside>` : '';

function related(p, posts){
  const r = posts.filter(x => x !== p).sort((a, b) => (b.c === p.c) - (a.c === p.c) || a.i - b.i).slice(0, 3);
  return `<section class="related" aria-labelledby="rel-h"><h2 class="rel-h" id="rel-h">Leia também</h2><div class="posts rel">${r.map(x => postCard(x, false, 'h3')).join('')}</div></section>`;
}

// CTA contextual por categoria: convida a conversar sobre o assunto do texto, sem prometer resultado
const CTA = {
  'Landing pages': ['Quer uma página feita para gerar conversas?', 'Conte o que você vende e mostramos como seria a sua landing page.'],
  'Google Meu Negócio': ['Seu perfil no Google está completo?', 'Fazemos uma revisão do seu perfil e indicamos o que ajustar primeiro.'],
  'Tráfego pago': ['Quer anunciar sem desperdiçar verba?', 'Conversamos sobre seu objetivo e o orçamento que faz sentido para começar.'],
  'Hospedagem': ['Seu site está rápido e seguro?', 'Avaliamos a hospedagem atual e explicamos o que mudaria.'],
};

// corpo em HTML (artigos do painel): subtítulos h2 ganham âncora para o índice
const htmlBody = h => String(h).replace(/<h2>([\s\S]*?)<\/h2>/g, (m, t) => `<h2 id="${slugify(t)}">${t}</h2>`);
const htmlHeads = h => [...String(h).matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map(m => ({h: m[1]}));

// caixa do autor no fim do artigo
const authorBox = a => `<aside class="author-box">${avatar(a, 64)}<div><p class="ab-k">Escrito por</p><p class="ab-n"><a href="${authorUrl(a)}">${esc(a.name)}</a>${a.job ? ` <span>· ${esc(a.job)}</span>` : ''}</p>${a.bio ? `<p class="ab-b">${esc(a.bio)}</p>` : ''}<a class="ab-more" href="${authorUrl(a)}">Ver todos os artigos</a></div></aside>`;

// lista "Mais lidos" (últimos 30 dias)
const popular = (list, skip) => {
  const l = (list || []).filter(x => x !== skip && (!skip || x.s !== skip.s)).slice(0, 5);
  return l.length ? `<section class="popular" aria-labelledby="pop-h"><h2 id="pop-h">Mais lidos</h2><ol>${l.map(x => `<li><a href="${postUrl(x)}"><span class="cat">${esc(x.c)}</span><b>${esc(x.t)}</b><span class="pm">${x.m} min de leitura</span></a></li>`).join('')}</ol></section>` : '';
};

// página pública do autor
function authorProfile(a, posts){
  const links = [[a.linkedin, 'LinkedIn'], [a.instagram, 'Instagram']].filter(x => x[0]);
  return `<nav class="crumbs" aria-label="Você está em"><ol><li><a href="./">Início</a></li><li><a href="blog/">Blog</a></li><li aria-current="page">${esc(a.name)}</li></ol></nav>
  <header class="author-head">${avatar(a, 120)}<div><p class="ab-k">Autor</p><h1>${esc(a.name)}</h1>${a.job ? `<p class="ah-job">${esc(a.job)}</p>` : ''}${a.bio ? `<p class="ah-bio">${esc(a.bio)}</p>` : ''}${links.length ? `<p class="ah-links">${links.map(([u, t]) => `<a href="${esc(u)}" target="_blank" rel="noopener me">${t}</a>`).join('')}</p>` : ''}</div></header>
  <section aria-labelledby="ap-h"><h2 class="rel-h" id="ap-h">${posts.length ? `Artigos de ${esc(a.name.split(' ')[0])} (${posts.length})` : 'Nenhum artigo publicado ainda'}</h2><div class="posts">${posts.map(x => postCard(x, false, 'h3')).join('')}</div></section>`;
}

function article(p, posts, site, pop){
  const heads = p.html != null ? htmlHeads(p.html) : p.b.filter(x => x && x.h);
  const url = (site || '').replace(/\/$/, '') + '/' + postUrl(p);
  const cta = CTA[p.c] || ['Quer aplicar isso na sua empresa?', 'Conte seu momento em uma conversa rápida.'];
  const share = encodeURIComponent(p.t + ' ' + url);
  return `<nav class="crumbs" aria-label="Você está em"><ol><li><a href="./">Início</a></li><li><a href="blog/">Blog</a></li><li><a href="blog/?cat=${encodeURIComponent(p.c)}">${esc(p.c)}</a></li><li aria-current="page">${esc(p.t)}</li></ol></nav>
  <div class="read-bar" aria-hidden="true"><i></i></div>
  <header class="art-head">
    <a class="cat" href="blog/?cat=${encodeURIComponent(p.c)}">${esc(p.c)}</a><h1>${esc(p.t)}</h1>
    <p class="dek">${esc(p.e)}</p>
    <div class="meta"><time datetime="${p.iso}">${esc(p.d)}</time>${p.upd && p.upd !== p.iso ? `<span>Atualizado em <time datetime="${p.upd}">${esc(p.updLabel || p.upd)}</time></span>` : ''}<span>${p.m} min de leitura</span><span>Por ${p.author ? `<a href="${authorUrl(p.author)}">${esc(p.author.name)}</a>` : esc(p.autor || 'Fóton Publicidade')}</span></div>
  </header>
  <div class="cover">${coverOf(p, true)}</div>
  <div class="art-grid">
    ${heads.length >= 2 ? `<nav class="toc" aria-label="Neste artigo"><b>Neste artigo</b><ol>${heads.map(h => `<li><a href="${postUrl(p)}#${slugify(h.h)}">${strip(h.h)}</a></li>`).join('')}</ol></nav>` : '<span></span>'}
    <div class="art-body">${p.html != null ? htmlBody(p.html) : p.b.map(block).join('')}
      <div class="share"><span>Compartilhar</span><a href="https://wa.me/?text=${share}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/></svg>WhatsApp</a><a href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/></svg>LinkedIn</a><button type="button" class="copy" data-url="${esc(url)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>Copiar link</button></div>
      ${p.author ? authorBox(p.author) : ''}
      <aside class="art-cta"><h2>${esc(cta[0])}</h2><p>${esc(cta[1])}</p><a class="btn" href="contato/?assunto=${encodeURIComponent(p.c)}">Falar com a Fóton</a></aside>
    </div>
  </div>
  ${related(p, posts)}
  ${popular(pop, p)}`;
}

const R = {esc, strip, cover, coverOf, htmlBody, prep, words, readMin, faqs, popular, authorProfile, authorBox, postCard, postUrl, block, article, related, isoDate, slugify};
if (typeof module === 'object' && module.exports) module.exports = R; else root.FR = R;
})(typeof window !== 'undefined' ? window : globalThis);
