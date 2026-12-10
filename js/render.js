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

function prep(list){
  return (list || []).map((p, i) => {
    const words = strip(p.html || JSON.stringify(p.b || [])).split(/\s+/).length;
    return {...p, i, m: Math.max(2, Math.round(words / 200)), iso: isoDate(p.d)};
  });
}

// capa abstrata: fótons com rastro sobre degradê (não é foto de caso real)
function cover(n){
  const r = rnd(n * 97 + 11), cx = 40 + r()*240, cy = 30 + r()*90;
  let trail = '';
  for (let k = 4; k > 0; k--) trail += `<circle cx="${(cx - k*16).toFixed(1)}" cy="${(cy + k*3).toFixed(1)}" r="${(3 + (4-k)*1.6).toFixed(1)}" fill="#6998ff" opacity="${(.12*(5-k)).toFixed(2)}"/>`;
  let dots = '';
  for (let k = 0; k < 14; k++) dots += `<circle cx="${(r()*320).toFixed(1)}" cy="${(r()*150).toFixed(1)}" r="${(r()*1.4+.4).toFixed(2)}" fill="#fff" opacity="${(r()*.6+.2).toFixed(2)}"/>`;
  return `<svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <defs><linearGradient id="cg${n}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#3568fe" stop-opacity=".55"/><stop offset="1" stop-color="#7542f3" stop-opacity=".75"/></linearGradient>
    <radialGradient id="co${n}"><stop offset="0" stop-color="#cfe0ff"/><stop offset=".45" stop-color="#6998ff"/><stop offset="1" stop-color="#3568fe" stop-opacity="0"/></radialGradient></defs>
    <rect width="320" height="150" fill="#080d20"/>
    <path d="M0 ${(150 - r()*40).toFixed(1)} Q160 ${(40 + r()*60).toFixed(1)} 320 ${(r()*50).toFixed(1)} V150 H0Z" fill="url(#cg${n})"/>
    ${dots}${trail}<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="26" fill="url(#co${n})"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="8" fill="#e6eeff"/></svg>`;
}

// capa: foto enviada pelo painel (p.img) ou a arte abstrata gerada
const coverOf = (p, eager) => p.img ? `<img src="${esc(p.img)}" alt="${esc(p.imgAlt || '')}"${eager ? '' : ' loading="lazy"'} decoding="async">` : cover(p.i + 1);
const postUrl = p => `blog/${p.s}/`;
const postCard = (p, big, hn) => `<article class="card post${big ? ' feat' : ''}">
  <div class="cover">${coverOf(p)}</div>
  <div class="body"><span class="tag">${esc(p.c)}</span><${hn || 'h3'}><a class="stretch" href="${postUrl(p)}">${esc(p.t)}</a></${hn || 'h3'}><p>${esc(p.e)}</p>
  <div class="meta more"><time datetime="${p.iso}">${esc(p.d)}</time><span>${p.m} min de leitura</span></div></div></article>`;

// corpo do artigo: conteúdo nosso, com <b> permitido; subtítulos ganham âncora para o índice
const block = x => typeof x === 'string' ? `<p>${x}</p>`
  : x.h ? `<h2 id="${slugify(x.h)}">${x.h}</h2>`
  : x.l ? `<ul>${x.l.map(i => `<li>${i}</li>`).join('')}</ul>`
  : x.n ? `<ol>${x.n.map(i => `<li>${i}</li>`).join('')}</ol>`
  : x.tip ? `<aside class="tip">${x.tip}</aside>` : '';

function related(p, posts){
  const r = posts.filter(x => x !== p).sort((a, b) => (b.c === p.c) - (a.c === p.c) || a.i - b.i).slice(0, 3);
  return `<section class="related" aria-labelledby="rel-h"><h2 class="rel-h" id="rel-h">Leia também</h2><div class="cards rel">${r.map(x => postCard(x, false, 'h3')).join('')}</div></section>`;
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

function article(p, posts, site){
  const heads = p.html != null ? htmlHeads(p.html) : p.b.filter(x => x && x.h);
  const url = (site || '').replace(/\/$/, '') + '/' + postUrl(p);
  const cta = CTA[p.c] || ['Quer aplicar isso na sua empresa?', 'Conte seu momento em uma conversa rápida.'];
  const share = encodeURIComponent(p.t + ' ' + url);
  return `<nav class="crumbs" aria-label="Você está em"><ol><li><a href="./">Início</a></li><li><a href="blog/">Blog</a></li><li><a href="blog/?cat=${encodeURIComponent(p.c)}">${esc(p.c)}</a></li><li aria-current="page">${esc(p.t)}</li></ol></nav>
  <header class="art-head">
    <span class="tag">${esc(p.c)}</span><h1>${esc(p.t)}</h1>
    <p class="dek">${esc(p.e)}</p>
    <div class="meta"><time datetime="${p.iso}">${esc(p.d)}</time>${p.upd && p.upd !== p.iso ? `<span>Atualizado em <time datetime="${p.upd}">${esc(p.updLabel || p.upd)}</time></span>` : ''}<span>${p.m} min de leitura</span><span>Por ${esc(p.autor || 'Fóton Publicidade')}</span></div>
  </header>
  <div class="cover">${coverOf(p, true)}</div>
  <div class="art-grid">
    ${heads.length >= 2 ? `<nav class="toc" aria-label="Neste artigo"><b>Neste artigo</b><ol>${heads.map(h => `<li><a href="${postUrl(p)}#${slugify(h.h)}">${strip(h.h)}</a></li>`).join('')}</ol></nav>` : '<span></span>'}
    <div class="art-body">${p.html != null ? htmlBody(p.html) : p.b.map(block).join('')}
      <div class="share"><span>Compartilhar</span><a href="https://wa.me/?text=${share}" target="_blank" rel="noopener">WhatsApp</a><a href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}" target="_blank" rel="noopener">LinkedIn</a><button type="button" class="copy" data-url="${esc(url)}">Copiar link</button></div>
      <aside class="art-cta"><h2>${esc(cta[0])}</h2><p>${esc(cta[1])}</p><a class="btn" href="contato/?assunto=${encodeURIComponent(p.c)}">Falar com a Fóton</a></aside>
    </div>
  </div>
  ${related(p, posts)}`;
}

const R = {esc, strip, cover, coverOf, htmlBody, prep, postCard, postUrl, block, article, related, isoDate, slugify};
if (typeof module === 'object' && module.exports) module.exports = R; else root.FR = R;
})(typeof window !== 'undefined' ? window : globalThis);
