{
/* ================= Conteúdo (troque aqui) ================= */
const CFG = window.FOTON || {};
// canal de atendimento (atendimento em js/config.js): Instagram ou WhatsApp
const IG = CFG.atendimento === 'instagram' ? CFG.instagram || '' : '';
const WA = !IG && CFG.whatsapp ? 'https://wa.me/' + CFG.whatsapp : '';
// ig.me abre direto a conversa, mas só no aplicativo; no computador vai para o perfil
const MOVEL = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const IG_LINK = IG && MOVEL ? 'https://ig.me/m/' + IG.replace(/\/+$/, '').split('/').pop() : IG;
if (IG) document.querySelectorAll('a[data-wa], a[href^="https://wa.me/"]:not([href^="https://wa.me/?"])').forEach(a => { a.href = IG_LINK; a.target = '_blank'; a.rel = 'noopener'; });
// aplica a configuração central em todos os links e textos de contato
// (links de compartilhar, wa.me/?text=..., não têm número e ficam como estão)
document.querySelectorAll('a[href^="https://wa.me/"]:not([href^="https://wa.me/?"])').forEach(a => { if (!WA) { a.href = '#contato'; a.removeAttribute('target'); return; } if (a.hasAttribute('data-direct')) return; const t = a.dataset.msg || CFG.whatsappMensagem; a.href = WA + (a.hasAttribute('data-wa') && t ? '?text=' + encodeURIComponent(t) : ''); });
document.querySelectorAll('a[href^="mailto:"]').forEach(a => { if (CFG.email) a.href = 'mailto:' + CFG.email; });
document.querySelectorAll('[data-cfg]').forEach(el => { const v = CFG[el.dataset.cfg]; if (v) el.textContent = v; });
document.querySelectorAll('a[data-cfg-href]').forEach(a => { const v = CFG[a.dataset.cfgHref]; if (v) a.href = v; else a.hidden = true; });
document.querySelectorAll('[data-if]').forEach(el => { if (!CFG[el.dataset.if]) el.hidden = true; });
// no celular, o botão flutuante do WhatsApp some enquanto o topo está na tela (os CTAs já estão ali)
const heroEl = document.querySelector('.hero');
if (heroEl && 'IntersectionObserver' in window) new IntersectionObserver(es => document.body.classList.toggle('in-hero', es[0].intersectionRatio > .35), {threshold:[0, .35, .7]}).observe(heroEl);
// rolagem suave para âncoras dentro da página (funciona mesmo sem GSAP)
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-scroll]');
  if (!a) return;
  const el = document.querySelector(a.getAttribute('href'));
  if (!el) return;
  e.preventDefault();
  el.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'});
});

const SERVICES = [
  {id:'landing', k:'Passo 3 · Página', b:'Quem chega entende o que você faz e chama no WhatsApp.', t:'Landing pages', d:'Páginas de venda rápidas e bonitas, feitas para transformar visitante em contato ou em compra.', l:['Texto persuasivo e layout sob medida','Botão de WhatsApp e formulário integrados','Rápida no celular e pronta para anúncios','Pixel do Meta e Google Analytics instalados'], i:'M3 5h18v14H3zM3 9h18M7 13h6M7 16h4M15 13h3v3h-3z'},
  {id:'trafego', k:'Passo 2 · Anúncios', b:'Seus anúncios aparecem para quem tem perfil de cliente, e você sabe quanto custou cada contato.', t:'Tráfego pago', d:'Anúncios no Google e no Meta (Instagram e Facebook) com foco em contatos e vendas, não em curtidas.', l:['Estrutura de campanhas e públicos','Criativos testados toda semana','Acompanhamento do custo por contato','Relatório mensal em linguagem simples'], i:'M4 18l5-6 4 3 7-9M15 6h5v5'},
  {id:'hospedagem', k:'Sempre no ar', b:'Sua página fica rápida e com cadeado de segurança, sem você se preocupar com servidor.', t:'Hospedagem e domínio', d:'Seu site no ar, rápido e seguro, sem você precisar se preocupar com servidor, certificado ou backup.', l:['Registro e configuração de domínio','Certificado SSL (cadeado de segurança)','Backups e monitoramento','E-mail profissional com o seu domínio'], i:'M4 5h16v5H4zM4 14h16v5H4zM8 7.5h.01M8 16.5h.01'},
  {id:'google', k:'Passo 1 · Google', b:'Ser encontrado por quem já está procurando o que você vende, perto de você.', t:'Google Meu Negócio', d:'Sua empresa no mapa e na busca do Google, com perfil completo e avaliações que passam confiança.', l:['Criação ou recuperação do perfil','Fotos, horários, serviços e categorias','Postagens e respostas a avaliações','Acompanhamento de ligações e rotas'], i:'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'},
];

// Pacotes: setup (pago uma vez) + mensalidade. Preços ajustados ao estudo de mercado de Frutal-MG (dez/2026). Deixe vazio para mostrar 'Sob consulta'.
const PACKS = [
  {id:'presenca', t:'Presença', p:'Para MEIs, salões, oficinas e lanchonetes que precisam aparecer no mapa e atender melhor quem chama.', setup:'R$ 497', mes:'R$ 149', prazo:'3 a 5 dias úteis',
   l:['Perfil no Google criado ou recuperado e otimizado','Categorias, horários, fotos e serviços no Google','WhatsApp Business configurado (catálogo, saudação, respostas rápidas)','QR Code impresso para pedir avaliações','1 postagem por mês no Google']},
  {id:'crescimento', t:'Crescimento', p:'Para clínicas, estética e lojas que querem uma página profissional que transforma visita em contato.', setup:'R$ 997', off:15, setupOff:'R$ 847', mes:'R$ 249', prazo:'7 a 10 dias úteis', star:true,
   l:['Tudo do Presença','Landing page com botão de contato e mapa','Domínio .com.br no nome da sua empresa','Hospedagem com SSL e backup','2 postagens por mês e respostas às avaliações','Relatório mensal de uma página']},
  {id:'aceleracao', t:'Aceleração', p:'Para quem quer contatos novos toda semana com anúncios no Google ou no Instagram.', setup:'R$ 1.497', off:30, setupOff:'R$ 1.048', mes:'R$ 697', prazo:'10 a 15 dias úteis',
   l:['Tudo do Crescimento','Gestão de tráfego pago em 1 plataforma (Google ou Meta)','Postagens semanais no Google','E-mail profissional com o seu domínio','1 alteração na página por mês','Rotina de avaliações com plaquinha QR/NFC']},
];
const packCard = k => `<div class="pack${k.star ? ' star' : ''}">
  ${k.star ? '<span class="badge">Recomendado</span>' : ''}
  <h3>${esc(k.t)}</h3><p>${esc(k.p)}</p>
  ${k.mes ? `<div class="price"><span class="mes">${esc(k.mes)}</span><span class="per">/mês</span></div>
  ${k.off ? `<div class="setup">+ setup de <s>${esc(k.setup)}</s> por ${esc(k.setupOff)}</div><div class="off">${k.off}% off no setup na oferta de lançamento</div>` : `<div class="setup">+ ${esc(k.setup)} de setup (pago uma vez)</div>`}`
  : `<div class="price"><span class="mes soon">Sob consulta</span></div><div class="setup">Setup + mensalidade fixa</div>`}
  <div class="prazo">Pronto em ${esc(k.prazo)}</div>
  <ul>${k.l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
  <a class="btn${k.star ? '' : ' btn-line'}" href="#contato" data-wa data-direct data-interesse="Plano ${esc(k.t)}">Quero o ${esc(k.t)}</a></div>`;

// a landing não carrega js/render.js (só blog e artigos usam)
const FR = window.FR || {prep: () => [], cover: () => '', postCard: () => '', strip: t => t};
const POSTS = FR.prep(window.POSTS || []);
const TEAM = [
  {r:'Atendimento e estratégia', d:'Seu ponto de contato do briefing ao relatório.'},
  {r:'Criação e design', d:'Conceitos, artes e identidade visual.'},
  {r:'Mídia e tráfego', d:'Campanhas pagas, testes e métricas.'},
  {r:'Social media e vídeo', d:'Conteúdo, roteiros e edição.'},
];

const FAQ = [
  ['Em quanto tempo fica pronto?','Depende do plano: o Presença fica pronto em 3 a 5 dias úteis, o Crescimento em 7 a 10 e o Aceleração em 10 a 15, contando a partir do momento em que recebemos as informações e as fotos.'],
  ['O que é o setup?','É o trabalho de implantação, pago uma vez só: criação da página, registro do domínio, hospedagem, montagem do perfil no Google e estrutura das campanhas.'],
  ['O que a mensalidade cobre?','O que acontece todo mês: hospedagem no ar, postagens no Google, respostas às avaliações, gestão dos anúncios (no Aceleração) e relatório.'],
  ['Preciso ter domínio e hospedagem?','Não. Se você ainda não tem, registramos o domínio e cuidamos da hospedagem. Se já tem, usamos o que é seu.'],
  ['De quem é o domínio e o perfil do Google?','Seus. O domínio e o perfil do Google ficam sempre no nome da sua empresa.'],
  ['A verba dos anúncios está inclusa?','Não. A verba é paga direto ao Google e ao Meta, no seu cartão, e você vê exatamente quanto foi investido.'],
  ['Meu perfil no Google sumiu ou foi criado por outra pessoa. Dá para recuperar?','Na maioria dos casos, sim. Fazemos o pedido de propriedade ao Google e acompanhamos a verificação.'],
  ['Qual plano é para mim?','O Presença é para quem precisa aparecer no mapa e no Google. O Crescimento soma uma página profissional. O Aceleração soma anúncios para trazer contatos toda semana. Se ficar em dúvida, fale com a Fóton que indicamos o certo.'],
];

/* ================= Utilidades ================= */
const $ = s => document.querySelector(s);
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cover = FR.cover;
const page = document.body.dataset.page || 'inicio';
const set = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; return el; };

const svcCard = (s, full) => `<${full ? 'div' : 'a href="servicos/"'} class="card">
  <div class="body"><div class="svc-ico"><svg viewBox="0 0 24 24"><path d="${s.i}"/></svg></div>
  <h3>${esc(s.t)}</h3><p>${esc(s.d)}</p>
  ${full ? `<ul>${s.l.map(x => `<li>${esc(x)}</li>`).join('')}</ul><a class="link-arrow more" href="contato/?assunto=${s.id}">Pedir orçamento</a>` : ''}
  </div></${full ? 'div' : 'a'}>`;

const postCard = (p, big) => FR.postCard(p, big);

const SYS = ['google', 'trafego', 'landing', 'hospedagem'];
// mini cenas de cada serviço (HTML e CSS, dados de exemplo)
const VIS = {
  google: `<div class="mk mk-g"><div class="mk-pin"></div><div><b>Sua Empresa</b><span class="mk-st">★★★★★</span><span class="mk-row"><i>Rota</i><i>Ligar</i><i>Site</i></span></div></div>`,
  trafego: `<div class="mk mk-t"><div class="mk-ad"><span class="mk-tag">Patrocinado</span><b>Sua Empresa</b><span class="mk-l"></span></div><div class="mk-bars">${[34, 46, 41, 58, 66, 79].map(h => `<i style="height:${h}%"></i>`).join('')}</div></div>`,
  landing: `<div class="mk mk-l"><div class="mk-ph"><span class="mk-h"></span><span class="mk-h s"></span><span class="mk-img"></span><span class="mk-wa">Chamar no WhatsApp</span></div></div>`,
  hospedagem: `<div class="mk mk-h2"><div class="mk-url"><svg viewBox="0 0 24 24"><path d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z"/></svg>suaempresa.com.br</div><ul><li>Certificado SSL</li><li>Backup diário</li><li>No ar</li></ul></div>`,
};
const sysCard = (s, i) => `<a class="svx svx-${s.id}" href="#formulario" data-assunto="${esc(s.t)}">
  <div class="svx-vis" aria-hidden="true"><span class="mk-note">exemplo</span>${VIS[s.id]}</div>
  <div class="svx-body">
    <span class="svx-n mono">0${i + 1}</span>
    <h3>${esc(s.t)}</h3><p>${esc(s.b)}</p>
    <ul>${s.l.slice(0, 3).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <span class="svx-cta link-arrow">Quero este serviço</span>
  </div></a>`;

// Depoimentos: a seção só aparece quando houver pelo menos um. Exemplo:
// {nome:'Maria Souza', empresa:'Clínica Sorriso', texto:'Em um mês dobramos os contatos pelo WhatsApp.'}
const DEPOIMENTOS = [];
const quoteCard = d => `<figure class="quote"><blockquote>${esc(d.texto)}</blockquote><figcaption><b>${esc(d.nome)}</b>${d.empresa ? `<span>${esc(d.empresa)}</span>` : ''}</figcaption></figure>`;

/* ================= Render (só o que existe na página atual) ================= */
set('#home-services', SYS.map((id, i) => sysCard(SERVICES.find(s => s.id === id), i)).join(''));
if (DEPOIMENTOS.length && set('#quotes', DEPOIMENTOS.map(quoteCard).join(''))) $('#depoimentos').hidden = false;
for (const el of document.querySelectorAll('.packs')) if (!el.children.length) el.innerHTML = PACKS.map(packCard).join('');
set('#all-services', SERVICES.map(s => svcCard(s, true)).join(''));
set('#home-posts', POSTS.slice(0, 3).map((p, i) => postCard(p, i === 0)).join(''));
set('#team', TEAM.map((t, i) => `<div class="person"><div class="ph">${cover(40 + i)}</div><b>${esc(t.r)}</b><span>${esc(t.d)}</span></div>`).join(''));
set('#faq', FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join(''));
const assunto = set('#f-assunto', ['Quero conversar', ...PACKS.map(k => 'Plano ' + k.t), ...SERVICES.map(s => s.t), 'Outro assunto'].map(t => `<option>${esc(t)}</option>`).join(''));
set('#yr', String(new Date().getFullYear()));

// contato: assunto vindo do link (?assunto=landing | pack-crescimento | nome da categoria)
if (assunto) {
  const q = new URLSearchParams(location.search).get('assunto');
  if (q) {
    const s = SERVICES.find(x => x.id === q), k = PACKS.find(x => 'pack-' + x.id === q);
    const cats = {'Landing pages':'Landing pages','Google Meu Negócio':'Google Meu Negócio','Tráfego pago':'Tráfego pago','Hospedagem':'Hospedagem e domínio'};
    assunto.value = s ? s.t : k ? 'Plano ' + k.t : cats[q] || 'Quero conversar';
  }
}

// blog: busca e categorias funcionam juntas, e o estado fica no endereço (?cat=...&q=...)
const list = $('#post-list');
if (list) {
  const params = new URLSearchParams(location.search);
  const cats = ['Todos', ...new Set(POSTS.map(p => p.c))];
  let cat = cats.includes(params.get('cat')) ? params.get('cat') : 'Todos';
  const q = $('#q'); if (params.get('q')) q.value = params.get('q');
  set('#chips', cats.map(c => `<button class="chip" type="button" aria-pressed="${c === cat}">${esc(c)}</button>`).join(''));
  const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const render = () => {
    const term = norm(q.value.trim());
    const found = POSTS.filter(p => (cat === 'Todos' || p.c === cat) && norm(p.t + ' ' + p.e + ' ' + p.c + ' ' + FR.strip(p.html || JSON.stringify(p.b || []))).includes(term));
    list.innerHTML = found.map((p, k) => postCard(p, cat === 'Todos' && !term && k === 0)).join('');
    const empty = $('#empty');
    empty.hidden = found.length > 0;
    empty.innerHTML = `Nenhum artigo encontrado${term ? ` para "<b>${esc(q.value.trim())}</b>"` : ''}${cat !== 'Todos' ? ` em ${esc(cat)}` : ''}. <button type="button" class="link-btn" id="clear">Limpar filtros</button>`;
    $('#count').textContent = found.length === POSTS.length ? `${POSTS.length} artigos` : `${found.length} de ${POSTS.length} artigos`;
    const u = new URLSearchParams(); if (cat !== 'Todos') u.set('cat', cat); if (term) u.set('q', q.value.trim());
    history.replaceState(null, '', location.pathname + (u.toString() ? '?' + u : ''));
  };
  $('#chips').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    cat = b.textContent;
    for (const x of $('#chips').children) x.setAttribute('aria-pressed', x === b);
    render();
  });
  q.addEventListener('input', render);
  $('#empty').addEventListener('click', e => { if (!e.target.closest('#clear')) return; q.value = ''; cat = 'Todos'; for (const x of $('#chips').children) x.setAttribute('aria-pressed', x.textContent === 'Todos'); render(); q.focus(); });
  render();
}

// artigo: copiar link
document.addEventListener('click', e => {
  const b = e.target.closest('.copy'); if (!b) return;
  const t = b.lastChild; // o texto vem depois do ícone
  const done = () => { t.nodeValue = 'Link copiado'; setTimeout(() => t.nodeValue = 'Copiar link', 2000); };
  navigator.clipboard ? navigator.clipboard.writeText(b.dataset.url).then(done, done) : done();
});

// artigo: barra de leitura (o fóton percorre a linha) e índice que marca a seção atual
const art = $('.art-body');
if (art) {
  const bar = $('.read-bar i');
  const links = [...document.querySelectorAll('.toc a')];
  const heads = links.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1)))).filter(Boolean);
  let tick = 0;
  const upd = () => {
    tick = 0;
    const r = art.getBoundingClientRect(), total = r.height - innerHeight * .6;
    const k = Math.max(0, Math.min(1, (innerHeight * .25 - r.top) / Math.max(1, total)));
    if (bar) bar.style.transform = `scaleX(${k})`, bar.parentNode.style.setProperty('--k', k);
    let cur = -1;
    heads.forEach((h, i) => { if (h.getBoundingClientRect().top < innerHeight * .3) cur = i; });
    links.forEach((a, i) => i === cur ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(upd); }, {passive: true});
  addEventListener('resize', upd); upd();
}

/* ================= Cabeçalho e menu ================= */
const burger = $('#burger'), nav = $('#nav'), top = $('#top');
function closeMenu(){ nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); }
burger.addEventListener('click', () => {
  const open = !nav.classList.contains('open');
  nav.classList.toggle('open', open);
  burger.setAttribute('aria-expanded', open);
});
addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
const onScroll = () => top.classList.toggle('scrolled', scrollY > 8);
addEventListener('scroll', onScroll, {passive: true}); onScroll();

/* ================= Página única: menu e escolha do assunto ================= */
// fotos dos tipos de negócio: se o arquivo existir em img/lp/, ele entra no lugar da arte em bloco
if (CFG.fotosNegocios) document.querySelectorAll('.ph[data-foto]').forEach(el => { const im = new Image(); im.onload = () => { el.style.setProperty('--foto', `url("${el.dataset.foto}")`); el.classList.add('has'); el.closest('.shots').classList.add('on'); }; im.src = el.dataset.foto; });
// fecha o menu do celular ao tocar num item
nav.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
// marca no menu a seção que está na tela
const spy = [...document.querySelectorAll('a[data-spy]')].map(a => [a, document.querySelector(a.hash)]).filter(x => x[1]);
if (spy.length && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(e => {
    const hit = spy.find(x => x[1] === e.target);
    if (hit && e.isIntersecting) spy.forEach(([a]) => { a.classList.toggle('on', a === hit[0]); a === hit[0] ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
  }), {rootMargin: '-45% 0px -50% 0px'});
  spy.forEach(x => io.observe(x[1]));
}
// botões de plano e de serviço já deixam o assunto escolhido no formulário
document.addEventListener('click', e => {
  const a = e.target.closest('[data-assunto]');
  if (!a || !assunto) return;
  const v = a.dataset.assunto;
  if ([...assunto.options].some(o => o.value === v)) assunto.value = v;
});

/* ================= Formulário ================= */
// Com o servidor no ar, a mensagem é salva no painel (Contatos). Sem servidor (site estático),
// ou se o envio falhar, o formulário cai no plano B: abre o WhatsApp com a mensagem pronta.
const formOpened = Date.now();
$('#form') && $('#form').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, msg = $('#form-msg'), btn = f.querySelector('button[type="submit"]');
  let ok = true;
  for (const el of f.querySelectorAll('[required]')) {
    const bad = !el.value.trim() || (el.type === 'email' && !/^\S+@\S+\.\S+$/.test(el.value));
    el.classList.toggle('invalid', bad);
    if (bad) ok = false;
  }
  if (!ok) { msg.className = 'form-msg err'; msg.textContent = 'Preencha nome, e-mail válido e mensagem.'; return; }
  const text = `Olá, Fóton! Sou ${f.nome.value}. Assunto: ${f.assunto.value}. ${f.msg.value} (e-mail: ${f.email.value})`;
  // caminho alternativo: o canal de atendimento do momento (no WhatsApp, já com a mensagem pronta)
  const canal = IG ? 'Instagram' : WA ? 'WhatsApp' : '';
  const link = label => { const a = document.createElement('a'); a.href = IG ? IG_LINK : WA + '?text=' + encodeURIComponent(text); a.target = '_blank'; a.rel = 'noopener'; a.textContent = label; return a; };
  btn.disabled = true; msg.className = 'form-msg'; msg.textContent = 'Enviando...';
  let res = null;
  try {
    res = await fetch('/api/leads', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({
      nome: f.nome.value, email: f.email.value, tel: f.tel.value, assunto: f.assunto.value, msg: f.msg.value,
      website: f.website ? f.website.value : '', el: Date.now() - formOpened, page: location.pathname + location.search})});
  } catch {}
  btn.disabled = false;
  if (res && res.ok) {
    f.reset();
    msg.className = 'form-msg ok'; msg.innerHTML = '';
    msg.append('Mensagem recebida! Respondemos em até um dia útil.');
    if (canal) msg.append(' Se preferir, ', link(`chame agora no ${canal}`), '.');
    return;
  }
  let err = '';
  if (res && res.status !== 404 && res.status !== 405) { try { err = (await res.json()).error || ''; } catch {} }
  msg.className = 'form-msg err'; msg.innerHTML = '';
  msg.append(err || 'Não deu para enviar agora. Tente de novo em instantes.');
  if (canal) msg.append(' Se preferir, ', link(`fale com a gente no ${canal}`), '.');
});
}
