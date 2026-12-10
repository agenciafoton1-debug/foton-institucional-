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

// capas ilustradas, uma por artigo (mesma paleta da marca: noite, azul do F, roxo, esfera de luz)
let UID = 0;
const ARTES = {
  // celular com landing page; o fóton acende o botão de chamada
  'landing-page-que-converte': u => `<rect x="118" y="14" width="84" height="150" rx="14" fill="#0d1430" stroke="#2b3a78" stroke-width="2"/>
    <rect x="128" y="30" width="64" height="8" rx="4" fill="#3568fe" opacity=".9"/><rect x="128" y="44" width="48" height="5" rx="2.5" fill="#a3aec9" opacity=".45"/>
    <rect x="128" y="56" width="64" height="30" rx="6" fill="url(#g${u})" opacity=".55"/>
    <rect x="128" y="94" width="64" height="4" rx="2" fill="#a3aec9" opacity=".3"/><rect x="128" y="102" width="52" height="4" rx="2" fill="#a3aec9" opacity=".3"/>
    <rect x="134" y="116" width="52" height="16" rx="8" fill="#25d366"/><rect x="146" y="122" width="28" height="4" rx="2" fill="#fff" opacity=".9"/>
    <path d="M10 140 C70 128 120 128 160 124" stroke="url(#t${u})" stroke-width="5" fill="none" stroke-linecap="round"/>
    <circle cx="160" cy="124" r="26" fill="url(#o${u})" opacity=".8"/>
    <g fill="#a3aec9" opacity=".25"><rect x="22" y="30" width="70" height="6" rx="3"/><rect x="22" y="44" width="50" height="6" rx="3"/><rect x="228" y="40" width="70" height="6" rx="3"/><rect x="242" y="54" width="56" height="6" rx="3"/></g>`,
  // mapa da cidade: um único pino aceso entre vários apagados
  'google-meu-negocio-guia': u => `<g stroke="#1b2550" stroke-width="10" fill="none" stroke-linecap="round"><path d="M-10 52 H330"/><path d="M-10 112 H330"/><path d="M70 -10 V160"/><path d="M190 -10 V160"/><path d="M262 -10 L300 160"/></g>
    <g stroke="#2b3a78" stroke-width="1.5" fill="none" stroke-dasharray="4 6"><path d="M-10 52 H330"/><path d="M-10 112 H330"/></g>
    <g fill="#2b3a78"><circle cx="40" cy="84" r="5"/><circle cx="120" cy="30" r="5"/><circle cx="232" cy="88" r="5"/><circle cx="290" cy="28" r="5"/><circle cx="110" cy="136" r="5"/></g>
    <circle cx="160" cy="70" r="46" fill="url(#o${u})" opacity=".55"/>
    <path d="M160 34c-15 0-26 11-26 26 0 19 26 42 26 42s26-23 26-42c0-15-11-26-26-26z" fill="url(#g${u})"/><circle cx="160" cy="60" r="10" fill="#e6eeff"/>`,
  // barras de verba crescendo, o fóton no topo da maior
  'quanto-investir-em-anuncios': u => `<g stroke="#1b2550" stroke-width="1"><path d="M30 130 H300"/><path d="M30 100 H300" stroke-dasharray="3 5"/><path d="M30 70 H300" stroke-dasharray="3 5"/><path d="M30 40 H300" stroke-dasharray="3 5"/></g>
    ${[[50,24],[96,40],[142,58],[188,80],[234,104]].map(([x,h],k)=>`<rect x="${x}" y="${130-h}" width="30" height="${h}" rx="5" fill="url(#g${u})" opacity="${(.35+k*.15).toFixed(2)}"/>`).join('')}
    <g fill="#e6eeff" opacity=".7"><ellipse cx="65" cy="100" rx="11" ry="4"/><ellipse cx="111" cy="84" rx="11" ry="4"/></g>
    <path d="M60 96 L250 22" stroke="url(#t${u})" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="249" cy="20" r="24" fill="url(#o${u})"/><circle cx="249" cy="20" r="7" fill="#e6eeff"/>`,
  // bifurcação: busca de um lado, feed do outro, o fóton escolhendo o caminho
  'google-ads-ou-meta-ads': u => `<path d="M20 120 C90 120 110 75 150 75" stroke="url(#t${u})" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M150 75 C190 75 200 38 240 38" stroke="#3568fe" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M150 75 C190 75 200 112 240 112" stroke="#7542f3" stroke-width="3" fill="none" stroke-linecap="round"/>
    <rect x="244" y="22" width="62" height="32" rx="16" fill="#0d1430" stroke="#3568fe" stroke-width="2"/><circle cx="262" cy="37" r="7" fill="none" stroke="#e6eeff" stroke-width="2.5"/><path d="M267 42 l6 6" stroke="#e6eeff" stroke-width="2.5" stroke-linecap="round"/><rect x="278" y="35" width="20" height="4" rx="2" fill="#a3aec9" opacity=".6"/>
    <rect x="248" y="92" width="54" height="40" rx="8" fill="#0d1430" stroke="#7542f3" stroke-width="2"/>${[0,1,2].map(i=>[0,1].map(j=>`<rect x="${254+i*16}" y="${98+j*15}" width="12" height="11" rx="2" fill="#7542f3" opacity="${.35+.2*((i+j)%2)}"/>`).join('')).join('')}
    <circle cx="150" cy="75" r="28" fill="url(#o${u})"/><circle cx="150" cy="75" r="8" fill="#e6eeff"/>`,
  // cinco estrelas acendendo da esquerda para a direita
  'avaliacoes-no-google': u => `<rect x="44" y="34" width="232" height="82" rx="16" fill="#0d1430" stroke="#2b3a78" stroke-width="2"/><path d="M92 116 l-10 18 22-18z" fill="#0d1430" stroke="#2b3a78" stroke-width="2" stroke-linejoin="round"/><rect x="86" y="112" width="20" height="6" fill="#0d1430"/>
    ${[0,1,2,3,4].map(k=>{const x=82+k*39,y=66;return `<path transform="translate(${x} ${y}) scale(${k===4?1.15:1})" d="M0-16l4.7 9.6 10.5 1.5-7.6 7.4 1.8 10.5L0 8l-9.4 5 1.8-10.5-7.6-7.4 10.5-1.5z" fill="${k<4?`url(#g${u})`:'#e6eeff'}" opacity="${(.45+k*.14).toFixed(2)}"/>`}).join('')}
    <g fill="#a3aec9" opacity=".4"><rect x="70" y="92" width="120" height="5" rx="2.5"/><rect x="70" y="101" width="80" height="5" rx="2.5"/></g>
    <circle cx="238" cy="66" r="30" fill="url(#o${u})" opacity=".75"/>`,
  // servidor com luzes e uma nuvem; o fóton circula entre eles
  'hospedagem-o-que-considerar': u => `<path d="M206 62c0-14 11-24 25-24 10 0 18 5 22 13 3-1 6-2 9-2 12 0 21 9 21 21s-9 20-21 20h-52c-11 0-19-8-19-18 0-6 3-10 7-13z" fill="#0d1430" stroke="#7542f3" stroke-width="2"/>
    ${[0,1,2].map(k=>`<rect x="70" y="${30+k*34}" width="104" height="26" rx="6" fill="#0d1430" stroke="#2b3a78" stroke-width="2"/><circle cx="86" cy="${43+k*34}" r="4" fill="${k===1?'#25d366':'#3568fe'}"/><circle cx="100" cy="${43+k*34}" r="4" fill="#3568fe" opacity=".5"/><rect x="118" y="${40+k*34}" width="44" height="5" rx="2.5" fill="#a3aec9" opacity=".35"/>`).join('')}
    <path d="M174 76 C196 76 196 60 214 58" stroke="url(#t${u})" stroke-width="4" fill="none" stroke-linecap="round" stroke-dasharray="2 7"/>
    <circle cx="190" cy="70" r="20" fill="url(#o${u})"/><circle cx="190" cy="70" r="6" fill="#e6eeff"/>`,
  // velocímetro com o ponteiro no máximo e linhas de velocidade
  'site-lento-perde-cliente': u => `<path d="M90 120 A70 70 0 0 1 230 120" stroke="#1b2550" stroke-width="16" fill="none" stroke-linecap="round"/>
    <path d="M90 120 A70 70 0 0 1 230 120" stroke="url(#g${u})" stroke-width="16" fill="none" stroke-linecap="round" stroke-dasharray="190 300"/>
    ${[0,1,2,3,4,5,6].map(k=>{const a=Math.PI*(1-k/6);return `<path d="M${(160+56*Math.cos(a)).toFixed(1)} ${(120-56*Math.sin(a)).toFixed(1)} L${(160+48*Math.cos(a)).toFixed(1)} ${(120-48*Math.sin(a)).toFixed(1)}" stroke="#a3aec9" stroke-width="2" opacity=".5"/>`}).join('')}
    <path d="M160 120 L208 78" stroke="#e6eeff" stroke-width="4" stroke-linecap="round"/><circle cx="160" cy="120" r="8" fill="#e6eeff"/>
    <g stroke="url(#t${u})" stroke-width="3" stroke-linecap="round"><path d="M14 40 H66"/><path d="M4 58 H56"/><path d="M24 76 H64"/></g>
    <circle cx="214" cy="73" r="22" fill="url(#o${u})"/>`,
  // título sendo escrito: aspas, linhas de texto e cursor de luz
  'titulos-de-anuncio': u => `<text x="34" y="78" font-family="Georgia,serif" font-size="74" fill="url(#g${u})" opacity=".9">“</text>
    <rect x="92" y="40" width="170" height="14" rx="7" fill="#e6eeff" opacity=".9"/><rect x="92" y="64" width="128" height="14" rx="7" fill="#e6eeff" opacity=".9"/>
    <rect x="92" y="96" width="150" height="6" rx="3" fill="#a3aec9" opacity=".4"/><rect x="92" y="108" width="110" height="6" rx="3" fill="#a3aec9" opacity=".4"/>
    <rect x="226" y="60" width="4" height="22" rx="2" fill="#6998ff"/>
    <circle cx="228" cy="71" r="22" fill="url(#o${u})"/>
    <g fill="#3568fe" opacity=".5"><rect x="270" y="40" width="22" height="14" rx="4"/><rect x="270" y="64" width="34" height="14" rx="4" fill="#7542f3"/></g>`,
  // gráfico de linha: pontos medidos e o fóton no pico
  'metricas-que-importam': u => `<g stroke="#1b2550" stroke-width="1" fill="none">${[30,60,90,120].map(y=>`<path d="M30 ${y} H300" stroke-dasharray="3 5"/>`).join('')}<path d="M30 20 V130 H300"/></g>
    <path d="M30 118 L80 100 L130 108 L180 70 L230 78 L280 34 V130 H30Z" fill="url(#g${u})" opacity=".3"/>
    <path d="M30 118 L80 100 L130 108 L180 70 L230 78 L280 34" stroke="url(#t${u})" stroke-width="3.5" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
    ${[[80,100],[130,108],[180,70],[230,78]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4.5" fill="#0d1430" stroke="#6998ff" stroke-width="2"/>`).join('')}
    <circle cx="280" cy="34" r="24" fill="url(#o${u})"/><circle cx="280" cy="34" r="7" fill="#e6eeff"/>`,
  // bastidores: quatro etapas ligadas por um rastro de luz
  'bastidores-da-foton': u => `<path d="M40 104 C90 104 90 56 140 56 S190 104 240 104 S280 56 290 50" stroke="url(#t${u})" stroke-width="4" fill="none" stroke-linecap="round"/>
    ${[[40,104],[140,56],[240,104]].map(([x,y],k)=>`<circle cx="${x}" cy="${y}" r="16" fill="#0d1430" stroke="${k%2?'#7542f3':'#3568fe'}" stroke-width="2.5"/><text x="${x}" y="${y+5}" text-anchor="middle" font-family="Sora,Inter,sans-serif" font-weight="700" font-size="14" fill="#e6eeff">${k+1}</text>`).join('')}
    <circle cx="290" cy="50" r="26" fill="url(#o${u})"/><circle cx="290" cy="50" r="9" fill="#e6eeff"/>
    <g fill="#a3aec9" opacity=".35"><rect x="20" y="128" width="40" height="5" rx="2.5"/><rect x="120" y="80" width="40" height="5" rx="2.5"/><rect x="220" y="128" width="40" height="5" rx="2.5"/></g>`,
};
function arte(slug){
  const f = ARTES[slug]; if (!f) return '';
  const u = 'a' + (++UID);
  let dots = ''; const r = rnd(slug.length * 131 + slug.charCodeAt(0));
  for (let k = 0; k < 16; k++) dots += `<circle cx="${(r()*320).toFixed(1)}" cy="${(r()*150).toFixed(1)}" r="${(r()*1.2+.4).toFixed(2)}" fill="#fff" opacity="${(r()*.5+.15).toFixed(2)}"/>`;
  return `<svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <defs><linearGradient id="g${u}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#3568fe"/><stop offset="1" stop-color="#7542f3"/></linearGradient>
    <linearGradient id="t${u}" x1="0" x2="1"><stop offset="0" stop-color="#7542f3" stop-opacity="0"/><stop offset=".6" stop-color="#7542f3" stop-opacity=".7"/><stop offset="1" stop-color="#cfe0ff"/></linearGradient>
    <radialGradient id="o${u}"><stop offset="0" stop-color="#cfe0ff"/><stop offset=".45" stop-color="#6998ff" stop-opacity=".8"/><stop offset="1" stop-color="#3568fe" stop-opacity="0"/></radialGradient>
    <radialGradient id="b${u}" cx=".7" cy=".1" r="1"><stop offset="0" stop-color="#1a1f4f"/><stop offset="1" stop-color="#080d20"/></radialGradient></defs>
    <rect width="320" height="150" fill="url(#b${u})"/>${dots}${f(u)}</svg>`;
}

// capa: foto enviada pelo painel (p.img), a arte própria do artigo ou a arte abstrata gerada
const coverOf = (p, eager) => p.img ? `<img src="${esc(p.img)}" alt="${esc(p.imgAlt || '')}"${eager ? '' : ' loading="lazy"'} decoding="async">` : (arte(p.s) || cover(p.i + 1));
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
