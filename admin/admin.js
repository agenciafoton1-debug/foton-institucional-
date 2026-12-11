/* Painel da Fóton: artigos, imagens, contatos e usuários. JavaScript puro, sem dependências. */
(() => {
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const app = $('#app');
let ME = null, LEAVE_GUARD = null;

// ---------- utilidades ----------
async function api(path, opts = {}){
  const o = {method: 'GET', headers: {}, ...opts};
  if (o.body && !(o.body instanceof FormData)) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(o.body); }
  const res = await fetch('/api' + path, o);
  let data = {};
  try { data = await res.json(); } catch {}
  if (res.status === 401 && !path.startsWith('/auth')) { ME = null; if (location.hash && location.hash !== '#/login') sessionStorage.setItem('after-login', location.hash); location.hash = '#/login'; throw new Error(data.error || 'Faça login.'); }
  if (!res.ok) { const e = new Error(data.error || 'Algo deu errado. Tente de novo.'); e.status = res.status; e.data = data; throw e; }
  return data;
}
function toast(msg, bad){
  const t = $('#toast'); t.textContent = msg; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', bad ? 5000 : 2500);
}
const fmtDate = d => d ? new Date(d).toLocaleString('pt-BR', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'}) : '';
const fmtDay = d => d ? new Date(d).toLocaleDateString('pt-BR', {day: 'numeric', month: 'short', year: 'numeric'}) : '';
const slugify = t => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100);
// datetime-local usa a hora local do navegador
const toLocalInput = d => { if (!d) return ''; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
const LEAD_STATUS = {novo: 'Novo', em_contato: 'Em conversa', proposta: 'Proposta enviada', negociacao: 'Negociando', cliente: 'Virou cliente', perdido: 'Perdido'};
const STATE = {publicado: 'Publicado', agendado: 'Agendado', rascunho: 'Rascunho'};
const waNumber = p => { let n = String(p || '').replace(/\D/g, ''); if (n.length >= 10 && n.length <= 11) n = '55' + n; return n.length >= 12 ? n : ''; };

function modal(html, cls = ''){
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="box ${cls}" role="dialog" aria-modal="true">${html}</div>`;
  const close = () => { m.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(m);
  return {el: m, close};
}

// extensões do painel (ex.: admin/glossario.js) registram rotas e itens de menu em window.FOTON_ADMIN_EXT
const EXT = window.FOTON_ADMIN_EXT || [];
const CTX = {api, toast, modal, esc, $, $$, slugify, fmtDate, fmtDay, main: () => $('#main'), me: () => ME, guard: fn => { LEAVE_GUARD = fn; }};

// ---------- roteamento ----------
const routes = [
  ...EXT.flatMap(x => x.routes.map(([re, fn]) => [re, (...a) => fn(CTX, ...a)])),
  [/^#\/login$/, viewLogin, true],
  [/^#\/?$/, viewDashboard],
  [/^#\/posts$/, viewPosts],
  [/^#\/posts\/(new|\d+)$/, viewEditor],
  [/^#\/media$/, viewMedia],
  [/^#\/leads$/, viewLeads],
  [/^#\/leads\/(\d+)$/, viewLead],
  [/^#\/users$/, viewUsers],
  [/^#\/conta$/, viewAccount],
  [/^#\/config$/, viewSettings],
];
async function route(){
  const h = location.hash || '#/';
  if (!ME && h !== '#/login') {
    try { ME = (await api('/admin/me')).user; } catch { return; }
  }
  for (const [re, fn, bare] of routes) {
    const m = h.match(re);
    if (!m) continue;
    LEAVE_GUARD = null;
    if (ED) { ED.destroy(); ED = null; document.body.classList.remove('focus-mode', 'kb-open'); }
    if (bare) return fn(...m.slice(1));
    shell(h);
    try { await fn(...m.slice(1)); } catch (e) { $('.main').innerHTML = `<div class="card err">${esc(e.message)}</div>`; }
    return;
  }
  location.hash = '#/';
}
addEventListener('hashchange', route);
addEventListener('beforeunload', e => { if (LEAVE_GUARD && LEAVE_GUARD()) { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#/"]');
  if (a && LEAVE_GUARD && LEAVE_GUARD() && !confirm('Há alterações não salvas. Sair mesmo assim?')) e.preventDefault();
});

let newLeads = 0;
function shell(h){
  const nav = [['#/', 'Início'], ['#/posts', 'Artigos'], ...EXT.flatMap(x => x.nav || []), ['#/media', 'Mídia'], ['#/leads', 'Contatos'], ...(ME.role === 'admin' ? [['#/users', 'Usuários'], ['#/config', 'Configurações']] : []), ['#/conta', 'Minha conta']];
  const cur = h === '#/' || h === '#' ? '#/' : nav.slice(1).find(([k]) => h.startsWith(k))?.[0];
  app.innerHTML = `<div class="mobile-bar"><button type="button" id="menu-btn" aria-label="Abrir menu">☰</button><img src="/img/logo-foton.png" alt="Fóton"></div>
  <div class="shell">
    <aside class="side" id="side">
      <a class="logo" href="#/"><img src="/img/logo-foton.png" alt="Fóton Publicidade"></a>
      ${nav.map(([k, t]) => `<a class="nav${k === cur ? ' on' : ''}" href="${k}">${t}${k === '#/leads' && newLeads ? `<span class="badge count">${newLeads}</span>` : ''}</a>`).join('')}
      <a class="nav" href="/" target="_blank" rel="noopener">Ver o site ↗</a>
      <div class="foot"><b>${esc(ME.name)}</b>${ME.role === 'admin' ? 'Administrador' : 'Editor'} · <a href="#" id="logout">Sair</a></div>
    </aside>
    <main class="main" id="main"></main>
  </div>`;
  $('#menu-btn').onclick = () => $('#side').classList.toggle('open');
  $('#side').addEventListener('click', e => { if (e.target.closest('a')) $('#side').classList.remove('open'); });
  $('#logout').onclick = async e => { e.preventDefault(); await api('/auth/logout', {method: 'POST'}).catch(() => {}); ME = null; location.hash = '#/login'; };
}
const main = () => $('#main');

// ---------- login ----------
function viewLogin(){
  app.innerHTML = `<div class="login"><form class="card" id="lf">
    <img src="/img/logo-foton.png" alt="Fóton Publicidade">
    <h1>Entrar no painel</h1>
    <div class="field"><label for="le">E-mail</label><input id="le" type="email" autocomplete="username" required></div>
    <div class="field"><label for="lp">Senha</label><input id="lp" type="password" autocomplete="current-password" required></div>
    <p class="err" id="lerr"></p>
    <button class="btn" style="width:100%">Entrar</button>
  </form></div>`;
  $('#le').focus();
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    const b = $('#lf button'); b.disabled = true; $('#lerr').textContent = '';
    try {
      ME = (await api('/auth/login', {method: 'POST', body: {email: $('#le').value, password: $('#lp').value}})).user;
      location.hash = sessionStorage.getItem('after-login') || '#/'; sessionStorage.removeItem('after-login');
    } catch (err) { $('#lerr').textContent = err.message; b.disabled = false; }
  };
}

// ---------- início ----------
async function viewDashboard(){
  const [s, v] = await Promise.all([api('/admin/stats'), api('/admin/views').catch(() => ({total: 0, top: []}))]);
  newLeads = s.leads.novos;
  main().innerHTML = `<div class="topbar"><h1>Olá, ${esc(ME.name.split(' ')[0])}</h1><a class="btn" href="#/posts/new">+ Novo artigo</a></div>
  <div class="grid4">
    <a class="card stat" href="#/posts" style="text-decoration:none;color:inherit"><b>${s.posts.publicados}</b><span>artigos publicados</span></a>
    <a class="card stat" href="#/posts" style="text-decoration:none;color:inherit"><b>${s.posts.agendados + s.posts.rascunhos}</b><span>${s.posts.agendados} agendados · ${s.posts.rascunhos} rascunhos</span></a>
    <a class="card stat" href="#/leads" style="text-decoration:none;color:inherit"><b>${s.leads.novos}</b><span>contatos novos sem resposta</span></a>
    <a class="card stat" href="#/leads" style="text-decoration:none;color:inherit"><b>${s.leads.mes}</b><span>contatos nos últimos 30 dias</span></a>
  </div>
  <div class="card" style="margin-bottom:22px"><h2>Mais lidos nos últimos 30 dias <span class="muted small">(${v.total} leituras de artigos)</span></h2>
    ${v.top.length ? `<div class="list">${v.top.map((x, i) => `<a class="row lead-row" href="#/posts/${x.id}"><div style="min-width:0"><div class="t">${i + 1}. ${esc(x.title)}</div><div class="m">/blog/${esc(x.slug)}/</div></div><div class="r"><b>${x.n}</b><span class="m">leituras</span></div></a>`).join('')}</div>` : '<p class="muted">Ainda sem leituras contadas. A contagem começa agora e aparece aqui e no blog ("Mais lidos").</p>'}
  </div>
  ${(() => {
    const st = Object.fromEntries(s.crm.stages.map(x => [x.status, x]));
    const open = ['em_contato', 'proposta', 'negociacao'].reduce((a, k) => a + (st[k]?.total || 0), 0);
    return `<div class="card"><div class="topbar" style="margin-bottom:10px"><h2 style="margin:0;margin-right:auto">Para chamar hoje</h2><a class="btn ghost sm" href="#/leads">Abrir contatos</a></div>
      ${s.crm.due.length ? `<div class="list">${s.crm.due.map(l => `<a class="row lead-row" href="#/leads/${l.id}"><div style="min-width:0"><div class="t">${esc(l.name)}</div><div class="m">${esc(l.next_action || 'Retornar contato')} · ${LEAD_STATUS[l.status]}</div></div><div class="r">${dueBadge(l)}</div></a>`).join('')}</div>` : '<p class="muted">Nenhum retorno marcado para hoje.</p>'}
      ${s.crm.noNext ? `<p class="small muted" style="margin-top:10px">${s.crm.noNext} contato(s) em negociação sem próximo passo marcado.</p>` : ''}
    </div>
    <div class="card"><h2>Funil</h2><div class="funnel">${STAGE_KEYS.map(k => `<a href="#/leads" class="${k}"><b>${st[k]?.n || 0}</b><span>${LEAD_STATUS[k]}</span>${st[k]?.total ? `<span class="m">${money(st[k].total)}</span>` : ''}</a>`).join('')}</div>
      ${open ? `<p class="small muted" style="margin-top:10px">Em negociação: ${money(open)}.</p>` : ''}</div>`;
  })()}
  <div class="card"><h2>Últimos contatos</h2>
    ${s.recent.length ? `<div class="list">${s.recent.map(l => `<a class="row lead-row" href="#/leads/${l.id}"><div><div class="t">${esc(l.name)}</div><div class="m">${esc(l.subject || SOURCE[l.source] || 'Sem assunto')} · ${fmtDate(l.created_at)}</div></div><div class="r"><span class="badge ${l.status}">${LEAD_STATUS[l.status]}</span></div></a>`).join('')}</div>` : '<p class="muted">Nenhum contato ainda. Eles aparecem aqui quando alguém preencher o formulário do site.</p>'}
  </div>`;
}

// ---------- artigos ----------
async function viewPosts(){
  const {posts} = await api('/admin/posts');
  let tab = sessionStorage.getItem('posts-tab') || 'todos', term = '';
  main().innerHTML = `<div class="topbar"><h1>Artigos</h1><a class="btn" href="#/posts/new">+ Novo artigo</a></div>
  <div class="filters"><div class="tabs" id="tabs">${['todos', 'publicado', 'agendado', 'rascunho'].map(t => `<button type="button" data-t="${t}" aria-pressed="${t === tab}">${t === 'todos' ? 'Todos' : STATE[t] + 's'} (${t === 'todos' ? posts.length : posts.filter(p => p.state === t).length})</button>`).join('')}</div>
  <input type="search" id="ps" placeholder="Buscar por título ou categoria"></div>
  <div class="list" id="pl"></div>`;
  const draw = () => {
    const n = slugify(term);
    const list = posts.filter(p => (tab === 'todos' || p.state === tab) && (!n || slugify(p.title + ' ' + p.category).includes(n)));
    $('#pl').innerHTML = list.length ? list.map(p => `<a class="row" href="#/posts/${p.id}">
      ${p.cover_url ? `<img class="thumb" src="${esc(p.cover_url)}" alt="">` : '<span class="thumb"></span>'}
      <div style="min-width:0"><div class="t">${esc(p.title)}</div><div class="m">${esc(p.category || 'Sem categoria')} · /blog/${esc(p.slug)}/</div></div>
      <div class="r"><span class="badge ${p.state}">${STATE[p.state]}</span><span class="m">${p.state === 'rascunho' ? 'editado ' + fmtDay(p.updated_at) : fmtDay(p.published_at)}</span><button class="btn danger sm" type="button" data-pdel="${p.id}" aria-label="Excluir ${esc(p.title)}">Excluir</button></div></a>`).join('')
      : '<div class="empty">Nenhum artigo aqui.</div>';
  };
  $('#tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; sessionStorage.setItem('posts-tab', tab); $$('#tabs button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); };
  $('#ps').oninput = e => { term = e.target.value; draw(); };
  $('#pl').addEventListener('click', async e => {
    const b = e.target.closest('[data-pdel]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const p = posts.find(x => x.id == b.dataset.pdel);
    if (!confirm(`Excluir "${p.title}"? Isso não pode ser desfeito.${p.state === 'publicado' ? ' O endereço do artigo vai deixar de funcionar.' : ''}`)) return;
    try { await api('/admin/posts/' + p.id, {method: 'DELETE'}); posts.splice(posts.indexOf(p), 1); toast('Artigo excluído.'); draw(); } catch (err) { toast(err.message, true); }
  });
  draw();
}

// limpeza do que é colado de Word/Google Docs/sites: mantém só a estrutura
const ALLOWED = {P:1, H2:1, H3:1, B:1, STRONG:1, I:1, EM:1, U:1, A:1, UL:1, OL:1, LI:1, BLOCKQUOTE:1, BR:1, IMG:1, FIGURE:1, FIGCAPTION:1, ASIDE:1, HR:1, TABLE:1, THEAD:1, TBODY:1, TR:1, TH:1, TD:1, DETAILS:1, SUMMARY:1};
function cleanPaste(html){
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walk = node => {
    for (const el of [...node.children]) {
      walk(el);
      let tag = el.tagName;
      if (tag === 'H1') tag = 'H2';
      if (/^H[4-6]$/.test(tag)) tag = 'H3';
      if (tag === 'DIV') tag = 'P';
      if (/^(SCRIPT|STYLE|META|LINK|TITLE|IFRAME|OBJECT|SVG)$/.test(tag)) { el.remove(); continue; }
      if (!ALLOWED[tag]) { el.replaceWith(...el.childNodes); continue; }
      const keep = {A: ['href'], IMG: ['src', 'alt']}[tag] || [];
      const n = tag === el.tagName ? el : Object.assign(document.createElement(tag), {innerHTML: el.innerHTML});
      for (const a of [...el.attributes]) if (!keep.includes(a.name)) n.removeAttribute?.(a.name); else if (n !== el) n.setAttribute(a.name, a.value);
      if (tag === 'ASIDE') n.className = 'tip';
      if (tag === 'A' && /^\s*javascript:/i.test(n.getAttribute('href') || '')) n.removeAttribute('href');
      if (n !== el) el.replaceWith(n);
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

// ---------- editor de artigos (motor TipTap em admin/vendor/foton-editor.js) ----------
let ED = null; // editor aberto (destruído ao trocar de tela)
let LINKS = null; // artigos e termos do glossário para a busca de links internos
async function linkTargets(){
  if (!LINKS) {
    const [a, g] = await Promise.all([api('/admin/posts').catch(() => ({posts: []})), api('/admin/glossario').catch(() => ({terms: []}))]);
    LINKS = [...(a.posts || []).filter(x => x.state === 'publicado').map(x => ({title: x.title, url: `/blog/${x.slug}/`, kind: 'Artigo'})),
      ...(g.terms || []).filter(x => x.status === 'published').map(x => ({title: 'Glossário: ' + x.term, url: `/glossario/${x.slug}/`, kind: 'Glossário'}))];
  }
  return LINKS;
}
const foldText = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
async function searchLinks(q){
  const k = foldText(q).split(/\s+/).filter(Boolean);
  return (await linkTargets()).filter(x => k.every(w => foldText(x.title + ' ' + x.url).includes(w)));
}
// pergunta curta em janela do painel (no lugar do prompt() do navegador, que no celular é ruim)
function askText(question, value = ''){
  return new Promise(done => {
    const m = modal(`<form class="ask"><label for="ask-i">${esc(question)}</label><input type="text" id="ask-i" value="${esc(value)}" autocomplete="off"><div class="actions"><button class="btn ghost" type="button" data-close>Cancelar</button><button class="btn" type="submit">OK</button></div></form>`, 'narrow');
    let ok = false;
    const obs = new MutationObserver(() => { if (!m.el.isConnected) { obs.disconnect(); if (!ok) done(null); } });
    obs.observe(document.body, {childList: true});
    $('form', m.el).onsubmit = e => { e.preventDefault(); ok = true; const v = $('#ask-i', m.el).value; m.close(); done(v); };
    setTimeout(() => $('#ask-i', m.el).focus(), 30);
  });
}

// checklist de SEO do artigo (a palavra-chave principal fica salva no artigo)
function seoChecks(d){
  const kw = foldText(d.kw).trim(), has = t => kw && foldText(t).includes(kw);
  const firstP = (d.html.match(/<p[^>]*>([\s\S]*?)<\/p>/) || [, ''])[1].replace(/<[^>]+>/g, '');
  const h2 = [...d.html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map(m => m[1].replace(/<[^>]+>/g, ''));
  const links = [...d.html.matchAll(/href="([^"]*)"/g)].map(m => m[1]);
  const internal = links.filter(u => /^\/(blog|glossario|servicos|planos|contato|sobre)\b/.test(u) || u.includes(location.host)).length;
  const imgs = [...d.html.matchAll(/<img[^>]*>/g)].map(m => m[0]);
  const noAlt = imgs.filter(i => !/alt="[^"]+"/.test(i)).length;
  const title = d.seoTitle || d.title, desc = d.seoDesc || d.excerpt;
  const list = [];
  const add = (ok, text, warn) => list.push({ok: ok === true ? 'ok' : ok === 'warn' ? 'warn' : 'bad', text, warn});
  if (!kw) list.push({ok: 'info', text: 'Defina a palavra-chave principal para ver as dicas abaixo.'});
  else {
    add(has(title), 'Palavra-chave no título');
    add(has(firstP), 'Palavra-chave no primeiro parágrafo');
    add(has(d.slug.replace(/-/g, ' ')) || has(d.slug), 'Palavra-chave no endereço');
    add(has(desc), 'Palavra-chave na descrição do Google');
    add(h2.some(has) ? true : 'warn', 'Palavra-chave em algum subtítulo (H2)');
  }
  add(d.words >= 900 ? true : d.words >= 500 ? 'warn' : false, `Tamanho do texto: ${d.words} palavras (bom a partir de 900)`);
  add(h2.length >= 2 ? true : 'warn', `${h2.length} subtítulo${h2.length === 1 ? '' : 's'} H2 (ideal: um a cada 250 a 300 palavras)`);
  add(internal >= 2 ? true : internal === 1 ? 'warn' : false, `${internal} link${internal === 1 ? '' : 's'} para outras páginas do site (ideal: 2 ou mais)`);
  if (imgs.length) add(!noAlt, noAlt ? `${noAlt} imagem(ns) sem descrição` : 'Todas as imagens têm descrição');
  add(title.length >= 30 && title.length <= 60 ? true : title ? 'warn' : false, `Título no Google com ${title.length} caracteres (ideal: 30 a 60)`);
  add(desc.length >= 120 && desc.length <= 160 ? true : desc ? 'warn' : false, `Descrição com ${desc.length} caracteres (ideal: 120 a 160)`);
  return list;
}

async function viewEditor(id){
  let isNew = id === 'new';
  const [{categories}, data, {authors}] = await Promise.all([api('/admin/categories'), isNew ? {post: null} : api('/admin/posts/' + id), api('/admin/authors')]);
  let p = data.post || {title: '', slug: '', excerpt: '', category: '', body_html: '', cover_id: null, cover_url: '', cover_alt: '', seo_title: '', seo_desc: '', seo_kw: '', author: '', author_id: ME.id, status: 'draft', published_at: null, state: 'rascunho'};
  let slugTouched = !isNew, dirty = false, mode = 'visual', saving = false;
  let backupKey = 'foton-rascunho-' + id;
  const backup = JSON.parse(localStorage.getItem(backupKey) || 'null');
  const readOnly = !isNew && ME.role !== 'admin' && p.author_id && p.author_id !== ME.id;

  main().innerHTML = `<div class="topbar ed-top"><h1>${isNew ? 'Novo artigo' : 'Editar artigo'}</h1>
    <span class="badge ${p.state}" id="st-badge">${STATE[p.state]}</span>
    <span class="save-state" id="e-sync" aria-live="polite"></span>
    <button class="btn ghost sm" type="button" id="b-focus" title="Modo foco: só o texto na tela (Ctrl+Shift+F)" aria-pressed="false">Modo foco</button>
    <button class="btn ghost sm" type="button" id="b-keys" title="Atalhos de teclado (Ctrl+/)">Atalhos</button>
    <button class="btn ghost sm" type="button" id="b-prev">Prévia</button>
    ${!isNew && p.state === 'publicado' ? `<a class="btn ghost sm" href="/blog/${esc(p.slug)}/" target="_blank" rel="noopener">Ver no site ↗</a>` : ''}
  </div>
  ${backup && backup.saved > new Date(p.updated_at || 0).getTime() ? `<div class="card" id="bk" style="margin-bottom:16px;border-color:#5a4520">Há uma cópia não salva deste artigo de ${fmtDate(backup.saved)} neste navegador. <button class="btn sm" type="button" id="bk-yes">Recuperar</button> <button class="btn sm ghost" type="button" id="bk-no">Descartar</button></div>` : ''}
  ${readOnly ? `<div class="card" style="margin-bottom:16px;border-color:#5a4520">Este artigo é de ${esc(p.author_name || 'outro autor')}. Você pode ler, mas só o autor ou um administrador pode salvar mudanças.</div>` : ''}
  <div class="ed-wrap">
    <div class="ed-main">
      <textarea class="ed-title" id="e-title" rows="1" placeholder="Título do artigo" aria-label="Título">${esc(p.title)}</textarea>
      <div class="slug">Endereço: <span>/blog/</span><input type="text" id="e-slug" value="${esc(p.slug)}" aria-label="Endereço do artigo"><span>/</span></div>
      <div id="e-ed"></div>
      <textarea class="source hidden" id="e-src" aria-label="HTML do artigo" spellcheck="false"></textarea>
      <p class="status-line ed-count" id="e-words"></p>
    </div>
    <div class="ed-side">
      <div class="card">
        <h3>Publicação</h3>
        <div class="field"><label for="e-date">Data de publicação</label><input type="datetime-local" id="e-date" value="${toLocalInput(p.published_at)}">
          <div class="hint"><span>Vazio = agora. Data futura = agendado.</span></div></div>
        <div class="actions">
          <button class="btn" type="button" id="b-pub">${p.status === 'published' ? 'Atualizar' : 'Publicar'}</button>
          <button class="btn ghost" type="button" id="b-draft">${p.status === 'published' ? 'Voltar a rascunho' : 'Salvar rascunho'}</button>
        </div>
        <p class="status-line" id="e-saved">${isNew ? 'Ainda não salvo.' : `Salvo ${fmtDate(p.updated_at)}${p.updated_by_name ? ' por ' + esc(p.updated_by_name) : ''}.`}</p>
      </div>
      <div class="card">
        <h3>Google (SEO)</h3>
        <div class="field"><label for="e-kw">Palavra-chave principal</label><input type="text" id="e-kw" maxlength="80" value="${esc(p.seo_kw || '')}" placeholder="Ex.: landing page em Frutal"><div class="hint"><span>O que a pessoa digita no Google para achar este artigo.</span></div></div>
        <div class="field"><label for="e-st">Título no Google</label><input type="text" id="e-st" maxlength="120" value="${esc(p.seo_title)}"><div class="hint"><span>Vazio = título do artigo.</span><span id="c-st"></span></div></div>
        <div class="field"><label for="e-sd">Descrição no Google</label><textarea id="e-sd" rows="3" maxlength="300">${esc(p.seo_desc)}</textarea><div class="hint"><span>Vazio = resumo.</span><span id="c-sd"></span></div></div>
        <div class="snippet" aria-label="Como pode aparecer no Google"><div class="u" id="sn-u"></div><div class="h" id="sn-h"></div><div class="d" id="sn-d"></div></div>
        <ul class="seo-checks" id="e-seo"></ul>
      </div>
      <div class="card">
        <h3>Card e categoria</h3>
        <div class="field"><label for="e-cat">Categoria</label><input type="text" id="e-cat" list="cats" value="${esc(p.category)}" placeholder="Ex.: Landing pages"><datalist id="cats">${categories.map(c => `<option value="${esc(c.category)}">`).join('')}</datalist>
          <div class="hint"><span>Use uma das existentes sempre que der.</span></div></div>
        <div class="field"><label for="e-exc">Resumo</label><textarea id="e-exc" rows="3" maxlength="400" placeholder="Uma ou duas frases que fazem a pessoa querer ler.">${esc(p.excerpt)}</textarea><div class="hint"><span>Aparece no card e no Google.</span><span id="c-exc"></span></div></div>
        <label>Imagem de capa</label>
        <div class="cover-box" id="e-cover" tabindex="0" role="button" aria-label="Escolher imagem de capa"></div>
        <div class="field" style="margin-top:8px"><input type="text" id="e-calt" placeholder="Descrição da imagem (acessibilidade)" value="${esc(p.cover_alt)}" aria-label="Descrição da imagem de capa"></div>
        <div class="hint muted small" style="margin-top:-8px">Sem capa, o site usa a arte de fótons padrão.</div>
        <div class="field" style="margin-top:14px"><label for="e-author">Autor</label>${ME.role === 'admin'
          ? `<select id="e-author"><option value="">Fóton Publicidade (sem autor)</option>${authors.map(a => `<option value="${a.id}"${a.id === p.author_id ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select><div class="hint"><span>O artigo aparece na página deste autor.</span></div>`
          : `<input type="text" id="e-author" value="${esc(p.author_name || ME.name)}" readonly><div class="hint"><span>O artigo fica no seu nome.</span></div>`}</div>
      </div>
      <div class="card"><h3>Estrutura</h3><ol class="outline" id="e-outline"></ol></div>
      ${isNew ? '' : `<div class="card"><h3>Histórico</h3><div id="e-revs" class="small muted">Carregando...</div></div>
      <div class="card"><button class="btn danger" type="button" id="b-del" style="width:100%">Excluir artigo</button></div>`}
    </div>
  </div>
  <input type="file" accept="image/*" multiple hidden id="e-gal">`;

  if (readOnly) $$('#b-pub, #b-draft, #b-del').forEach(b => { if (b) b.disabled = true; });
  const src = $('#e-src');
  const touchDevice = matchMedia('(pointer:coarse)').matches;

  // envia e já pede a descrição (alt) de cada imagem nova
  const uploadWithAlt = async files => {
    const up = await uploadFiles(files);
    for (const m of up) if (!m.alt) { const a = await askText('Descreva a imagem em poucas palavras (Google e leitores de tela):', ''); if (a) { m.alt = a.trim(); api('/admin/media/' + m.id, {method: 'PATCH', body: {alt: m.alt}}).catch(() => {}); } }
    return up;
  };
  ED?.destroy();
  ED = FotonEditor.create({
    element: $('#e-ed'), content: p.body_html, editable: !readOnly,
    placeholder: 'Comece a escrever. Digite / para inserir subtítulo, lista, imagem, vídeo, tabela...',
    barExtra: `<button type="button" data-x="gal" class="fe-only-touch" title="Foto da galeria" aria-label="Foto da galeria">📷</button><button type="button" data-x="source" class="fe-src" title="Ver e editar o HTML">&lt;/&gt;</button>`,
    ask: askText, toast,
    upload: uploadWithAlt,
    pickImage: done => pickMedia(done),
    searchLinks,
    onUpdate: () => touch(),
  });
  const ed = ED;
  const alive = () => !ed.editor.isDestroyed; // a tela pode ter mudado antes de um timer disparar
  $('#e-ed').addEventListener('click', e => {
    const b = e.target.closest('[data-x]'); if (!b) return;
    if (b.dataset.x === 'source') toggleSource();
    if (b.dataset.x === 'gal') $('#e-gal').click();
  });
  $('#e-gal').onchange = async e => { const files = [...e.target.files]; e.target.value = ''; for (const m of await uploadWithAlt(files)) ed.insertImage(m); };

  const coverBox = $('#e-cover');
  const drawCover = () => { coverBox.innerHTML = p.cover_url ? `<img src="${esc(p.cover_url)}" alt="">` : '<span class="muted small">Toque para escolher ou enviar</span>'; };
  drawCover();

  const html = () => mode === 'visual' ? ed.getHTML() : src.value;
  const collect = status => ({
    title: $('#e-title').value, slug: $('#e-slug').value, excerpt: $('#e-exc').value, category: $('#e-cat').value,
    body_html: html(), cover_id: p.cover_id, cover_alt: $('#e-calt').value, seo_title: $('#e-st').value, seo_desc: $('#e-sd').value, seo_kw: $('#e-kw').value,
    author_id: ME.role === 'admin' ? $('#e-author').value : undefined, id: p.id, status, published_at: $('#e-date').value ? new Date($('#e-date').value).toISOString() : null, updated_at: p.updated_at,
  });
  const sync = (txt, cls = '') => { const el = $('#e-sync'); if (el) { el.textContent = txt; el.className = 'save-state ' + cls; } };
  const counters = () => {
    const c = (el, out, max) => { const n = $(el).value.length; $(out).innerHTML = `<span class="${n > max ? 'over' : ''}">${n}/${max}</span>`; };
    c('#e-exc', '#c-exc', 160); c('#e-st', '#c-st', 60); c('#e-sd', '#c-sd', 160);
    const title = $('#e-st').value || ($('#e-title').value ? $('#e-title').value + ' · Blog da Fóton' : 'Título do artigo');
    $('#sn-h').textContent = title.length > 62 ? title.slice(0, 60) + '...' : title;
    const d = $('#e-sd').value || $('#e-exc').value || 'O resumo do artigo aparece aqui.';
    $('#sn-d').textContent = d.length > 160 ? d.slice(0, 157) + '...' : d;
    $('#sn-u').textContent = location.host + ' › blog › ' + ($('#e-slug').value || '...');
    const body = html();
    const words = mode === 'visual' ? ed.words() : (body.replace(/<[^>]+>/g, ' ').match(/\S+/g) || []).length;
    $('#e-words').textContent = `${words} palavras · ${Math.max(1, Math.ceil(words / 200))} min de leitura`;
    $('#e-seo').innerHTML = seoChecks({kw: $('#e-kw').value, title: $('#e-title').value, seoTitle: $('#e-st').value, seoDesc: $('#e-sd').value, excerpt: $('#e-exc').value, slug: $('#e-slug').value, html: body, words})
      .map(x => `<li class="${x.ok}">${esc(x.text)}</li>`).join('');
    const out = mode === 'visual' ? ed.outline() : [];
    $('#e-outline').innerHTML = out.length ? out.map(o => `<li class="l${o.level}"><button type="button" data-pos="${o.pos}">${esc(o.text || '(subtítulo vazio)')}</button></li>`).join('') : '<li class="muted small">Os subtítulos (H2 e H3) aparecem aqui e viram o índice do artigo.</li>';
  };
  $('#e-outline').onclick = e => { const b = e.target.closest('[data-pos]'); if (b) ed.scrollTo(+b.dataset.pos); };
  let countT;
  const touch = () => {
    if (readOnly) return;
    dirty = true; sync('Alterações não salvas', 'warn');
    clearTimeout(countT); countT = setTimeout(() => alive() && counters(), 250);
    clearTimeout(touch.t);
    touch.t = setTimeout(() => alive() && localStorage.setItem(backupKey, JSON.stringify({...collect(p.status), saved: Date.now()})), 600);
    // rascunho: salva sozinho no servidor; artigo publicado só muda no site quando você clica em Atualizar
    clearTimeout(touch.auto);
    if (p.status !== 'published') touch.auto = setTimeout(() => autosave(), 4000);
  };
  LEAVE_GUARD = () => dirty;
  counters();

  const grow = () => { const t = $('#e-title'); if (!t) return; t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
  grow(); addEventListener('resize', grow);
  $('#e-title').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ed.focus(); } };
  $('#e-title').addEventListener('input', grow);
  $('#e-title').oninput = () => { if (!slugTouched) $('#e-slug').value = slugify($('#e-title').value); touch(); };
  $('#e-slug').oninput = () => { slugTouched = true; touch(); };
  $('#e-slug').onblur = () => { $('#e-slug').value = slugify($('#e-slug').value); counters(); };
  for (const s of ['#e-exc', '#e-cat', '#e-calt', '#e-st', '#e-sd', '#e-kw', '#e-author', '#e-date', '#e-src']) $(s).addEventListener('input', touch);

  function toggleSource(){
    const btn = $('[data-x="source"]');
    if (mode === 'visual') { src.value = ed.getHTML().replace(/<\/(p|h2|h3|ul|ol|aside|blockquote|figure|table|details|pre)>/g, '</$1>\n'); $('#e-ed').classList.add('source-on'); src.classList.remove('hidden'); mode = 'source'; }
    else { ed.setHTML(src.value); src.classList.add('hidden'); $('#e-ed').classList.remove('source-on'); mode = 'visual'; touch(); }
    btn?.classList.toggle('on', mode === 'source');
  }

  // modo foco e atalhos
  const focusMode = on => { document.body.classList.toggle('focus-mode', on); $('#b-focus')?.setAttribute('aria-pressed', on); $('#b-focus').textContent = on ? 'Sair do foco' : 'Modo foco'; };
  $('#b-focus').onclick = () => focusMode(!document.body.classList.contains('focus-mode'));
  const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
  const showKeys = () => modal(`<div class="head"><h2>Atalhos do editor</h2><button class="btn ghost sm" type="button" data-close>Fechar</button></div>
    <table class="keys"><tbody>${[
      ['/', 'Menu para inserir bloco (subtítulo, lista, imagem, vídeo, tabela, FAQ...)'], ['## + espaço', 'Subtítulo H2 (### para H3)'], ['- + espaço', 'Lista'], ['1. + espaço', 'Lista numerada'], ['> + espaço', 'Citação'], ['!! + espaço', 'Caixa de destaque'], ['```', 'Bloco de código'], ['---', 'Linha divisória'],
      [`${MOD}+B / I / U`, 'Negrito, itálico, sublinhado'], [`${MOD}+K`, 'Link (busca artigos do blog)'], [`${MOD}+Alt+2 / 3`, 'Subtítulo H2 / H3'], [`${MOD}+Alt+0`, 'Texto normal'], ['Alt+↑ / ↓', 'Mover o bloco para cima ou para baixo'], [`${MOD}+Z / ${MOD}+Shift+Z`, 'Desfazer / refazer'], ['Shift+Enter', 'Quebra de linha no mesmo parágrafo'], [`${MOD}+S`, 'Salvar'], [`${MOD}+Shift+F`, 'Modo foco'], ['Esc', 'Sair do modo foco'],
    ].map(([k, d]) => `<tr><td><kbd>${esc(k)}</kbd></td><td>${esc(d)}</td></tr>`).join('')}</tbody></table>
    <p class="small muted">Arraste e solte imagens direto no texto, ou cole um print. Colar um link do YouTube numa linha vazia vira vídeo.</p>`);
  $('#b-keys').onclick = showKeys;
  const keys = e => {
    if (!document.body.contains($('#e-ed'))) return document.removeEventListener('keydown', keys);
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); if (!readOnly) save(p.status === 'published' ? 'published' : 'draft'); }
    if (mod && e.shiftKey && e.key.toLowerCase() === 'f') { e.preventDefault(); focusMode(!document.body.classList.contains('focus-mode')); }
    if (mod && e.key === '/') { e.preventDefault(); showKeys(); }
    if (e.key === 'Escape' && document.body.classList.contains('focus-mode') && !$('.modal') && !$('.fe-pop')) focusMode(false);
  };
  document.addEventListener('keydown', keys);

  // celular: barra de formatação presa logo acima do teclado
  const vv = window.visualViewport;
  const kb = () => {
    if (!document.body.contains($('#e-ed'))) { vv?.removeEventListener('resize', kb); vv?.removeEventListener('scroll', kb); return; }
    const gap = vv ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0;
    document.documentElement.style.setProperty('--kb', gap + 'px');
    document.body.classList.toggle('kb-open', touchDevice && gap > 80 && ed.editor.isFocused);
  };
  if (vv && touchDevice) { vv.addEventListener('resize', kb); vv.addEventListener('scroll', kb); ed.editor.on('focus', kb); ed.editor.on('blur', () => setTimeout(kb, 150)); }

  coverBox.onclick = () => pickMedia(m => { p.cover_id = m.id; p.cover_url = m.url; if (!$('#e-calt').value) $('#e-calt').value = m.alt || ''; drawCover(); touch(); }, !!p.cover_id && (() => { p.cover_id = null; p.cover_url = ''; drawCover(); touch(); }));
  coverBox.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); coverBox.click(); } };

  const afterSave = r => {
    p = r.post; dirty = false; localStorage.removeItem(backupKey);
    if (isNew) { // vira artigo existente sem recarregar a tela (o cursor continua onde estava)
      isNew = false; localStorage.removeItem(backupKey); backupKey = 'foton-rascunho-' + p.id;
      history.replaceState(null, '', '#/posts/' + p.id); $('.ed-top h1').textContent = 'Editar artigo';
    }
    $('#e-saved').textContent = `Salvo ${fmtDate(p.updated_at)}.`;
    $('#st-badge').className = 'badge ' + p.state; $('#st-badge').textContent = STATE[p.state];
  };
  // salvamento automático do rascunho
  async function autosave(){
    if (!alive() || !dirty || saving || readOnly || p.status === 'published' || mode !== 'visual') return;
    if (!$('#e-title').value.trim()) return sync('Dê um título para salvar', 'warn');
    saving = true; sync('Salvando...');
    try {
      const b = {...collect('draft'), autosave: true};
      afterSave(isNew && !p.id ? await api('/admin/posts', {method: 'POST', body: b}) : await api('/admin/posts/' + p.id, {method: 'PUT', body: b}));
      sync('Rascunho salvo ' + new Date().toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'}), 'ok');
    } catch (e) { sync(navigator.onLine ? 'Não salvou: ' + e.message : 'Sem internet. O texto está guardado neste aparelho.', 'bad'); }
    finally { saving = false; if (dirty) { clearTimeout(touch.auto); touch.auto = setTimeout(autosave, 8000); } }
  }
  addEventListener('online', () => { if (dirty) autosave(); });

  async function save(status){
    if (mode !== 'visual') toggleSource();
    const btns = $$('#b-pub, #b-draft'); btns.forEach(b => b.disabled = true);
    clearTimeout(touch.auto);
    try {
      while (saving) await new Promise(r => setTimeout(r, 100));
      const wasNew = isNew && !p.id;
      const r = wasNew ? await api('/admin/posts', {method: 'POST', body: collect(status)}) : await api('/admin/posts/' + p.id, {method: 'PUT', body: collect(status)});
      toast(r.post.state === 'publicado' ? 'Publicado! Já está no site.' : r.post.state === 'agendado' ? `Agendado para ${fmtDate(r.post.published_at)}.` : 'Rascunho salvo.');
      dirty = false; localStorage.removeItem(backupKey); LEAVE_GUARD = null;
      if (wasNew) { location.hash = '#/posts/' + r.post.id; return; }
      viewEditor(r.post.id);
    } catch (e) { toast(e.message, true); btns.forEach(b => b.disabled = false); }
  }
  $('#b-pub').onclick = () => save('published');
  $('#b-draft').onclick = () => save('draft');
  $('#b-prev').onclick = async () => {
    const res = await fetch('/api/admin/preview', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(collect('draft'))});
    const doc = await res.text();
    const m = modal(`<div class="head"><h2>Prévia</h2><div class="tabs"><button type="button" data-w="100%" aria-pressed="true">Computador</button><button type="button" data-w="400px" aria-pressed="false">Celular</button></div><button class="btn ghost sm" type="button" data-close>Fechar</button></div><iframe title="Prévia do artigo"></iframe>`, 'wide');
    $('iframe', m.el).srcdoc = doc;
    $('.tabs', m.el).onclick = e => { const b = e.target.closest('button'); if (!b) return; $('iframe', m.el).style.width = b.dataset.w; $$('.tabs button', m.el).forEach(x => x.setAttribute('aria-pressed', x === b)); };
  };
  const fill = d => {
    for (const [k, sel] of [['title', '#e-title'], ['slug', '#e-slug'], ['excerpt', '#e-exc'], ['category', '#e-cat'], ['cover_alt', '#e-calt'], ['seo_title', '#e-st'], ['seo_desc', '#e-sd'], ['seo_kw', '#e-kw']]) if (k in d) $(sel).value = d[k] || '';
    if (mode !== 'visual') toggleSource();
    ed.setHTML(d.body_html || ''); grow(); touch(); counters();
  };
  if (backup) {
    $('#bk-yes')?.addEventListener('click', () => { fill(backup); $('#bk').remove(); });
    $('#bk-no')?.addEventListener('click', () => { localStorage.removeItem(backupKey); $('#bk').remove(); });
  }
  if (!isNew) {
    $('#b-del').onclick = async () => {
      if (!confirm(`Excluir "${p.title}"? Isso não pode ser desfeito.${p.state === 'publicado' ? ' O endereço vai deixar de funcionar.' : ''}`)) return;
      await api('/admin/posts/' + p.id, {method: 'DELETE'}); dirty = false; toast('Artigo excluído.'); location.hash = '#/posts';
    };
    api(`/admin/posts/${p.id}/revisions`).then(({revisions}) => {
      $('#e-revs').innerHTML = revisions.length ? revisions.slice(0, 10).map(r => `<div class="rev"><span>${fmtDate(r.saved_at)}<br><span class="muted">${esc(r.saved_by || '')}</span></span><button class="btn ghost sm" type="button" data-rev="${r.id}">Restaurar</button></div>`).join('') + '<p class="small muted">Restaurar coloca a versão no editor. Nada muda no site até você salvar.</p>' : 'Cada vez que você salvar, a versão anterior fica guardada aqui.';
      $('#e-revs').onclick = async e => {
        const b = e.target.closest('[data-rev]'); if (!b) return;
        const {revision} = await api('/admin/revisions/' + b.dataset.rev);
        const d = revision.data;
        if (ME.role === 'admin' && 'author_id' in d) $('#e-author').value = d.author_id || '';
        fill(d);
        toast('Versão carregada no editor. Salve para aplicar.');
      };
    }).catch(() => {});
  }
  if (isNew) $('#e-title').focus();
}

// ---------- imagens ----------
async function uploadFiles(files){
  const out = [];
  for (const f of files) {
    if (!/^image\//.test(f.type)) { toast(`${f.name}: só imagens.`, true); continue; }
    const fd = new FormData(); fd.append('file', f);
    toast(`Enviando ${f.name}...`);
    try { out.push((await api('/admin/media', {method: 'POST', body: fd})).media); } catch (e) { toast(`${f.name}: ${e.message}`, true); }
  }
  if (out.length) toast(out.length === 1 ? 'Imagem enviada.' : `${out.length} imagens enviadas.`);
  return out;
}
function dropZone(el, input, done){
  el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('over'); });
  el.addEventListener('dragleave', () => el.classList.remove('over'));
  el.addEventListener('drop', async e => { e.preventDefault(); el.classList.remove('over'); done(await uploadFiles([...e.dataTransfer.files])); });
  input.onchange = async () => { done(await uploadFiles([...input.files])); input.value = ''; };
}
async function pickMedia(onPick, onRemove){
  const {media} = await api('/admin/media');
  const m = modal(`<div class="head"><h2>Escolher imagem</h2>${onRemove ? '<button class="btn danger sm" type="button" id="pm-rm">Remover capa</button>' : ''}<button class="btn ghost sm" type="button" data-close>Fechar</button></div>
    <label class="drop" id="pm-drop">Arraste imagens para cá ou <u>clique para enviar</u> (JPG, PNG ou WebP, até 12 MB)<input type="file" accept="image/*" multiple hidden id="pm-file"></label>
    <div class="media-grid" id="pm-grid"></div>`);
  const draw = list => { $('#pm-grid', m.el).innerHTML = list.length ? list.map(x => `<button type="button" class="media-item" data-id="${x.id}"><img src="${esc(x.url)}" alt="" loading="lazy"><div>${esc(x.alt || x.filename)}</div></button>`).join('') : '<p class="muted">Nenhuma imagem ainda.</p>'; };
  draw(media);
  dropZone($('#pm-drop', m.el), $('#pm-file', m.el), up => { media.unshift(...up); if (up.length === 1) { m.close(); askAlt(up[0]).then(onPick); } else draw(media); });
  $('#pm-grid', m.el).onclick = e => { const b = e.target.closest('[data-id]'); if (!b) return; m.close(); onPick(media.find(x => x.id == b.dataset.id)); };
  $('#pm-rm', m.el)?.addEventListener('click', () => { m.close(); onRemove(); });
}
async function askAlt(media){
  const alt = await askText('Descreva a imagem em poucas palavras (ajuda no Google e em leitores de tela):', media.alt || '');
  if (alt) { await api('/admin/media/' + media.id, {method: 'PATCH', body: {alt}}).catch(() => {}); media.alt = alt; }
  return media;
}
async function viewMedia(){
  let {media} = await api('/admin/media');
  main().innerHTML = `<div class="topbar"><h1>Mídia</h1></div>
  <label class="drop" id="md-drop">Envie as fotos antes de escrever: depois, no editor, é só escolher na capa ou no botão Imagem. Arraste para cá ou <u>clique para enviar</u>. Elas são convertidas para WebP e reduzidas para carregar rápido no celular.<input type="file" accept="image/*" multiple hidden id="md-file"></label>
  <div class="media-grid" id="md-grid"></div>`;
  const draw = () => { $('#md-grid').innerHTML = media.length ? media.map(x => `<button type="button" class="media-item" data-id="${x.id}"><img src="${esc(x.url)}" alt="" loading="lazy"><div>${esc(x.alt || x.filename)} · ${x.width}×${x.height} · ${Math.round(x.bytes / 1024)} KB</div></button>`).join('') : '<div class="empty">Nenhuma imagem enviada.</div>'; };
  draw();
  dropZone($('#md-drop'), $('#md-file'), up => { media = [...up, ...media]; draw(); });
  $('#md-grid').onclick = e => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    const x = media.find(i => i.id == b.dataset.id);
    const m = modal(`<div class="head"><h2>Imagem</h2><button class="btn ghost sm" type="button" data-close>Fechar</button></div>
      <img src="${esc(x.url)}" alt="" style="max-width:100%;max-height:50vh;border-radius:10px;display:block;margin:0 auto 14px">
      <div class="field"><label for="mx-alt">Descrição (texto alternativo)</label><input type="text" id="mx-alt" value="${esc(x.alt)}"></div>
      <div class="field"><label>Endereço</label><input type="text" readonly value="${esc(location.origin + x.url)}" id="mx-url"></div>
      <div class="actions"><button class="btn" type="button" id="mx-save">Salvar descrição</button><button class="btn ghost" type="button" id="mx-copy">Copiar endereço</button><button class="btn danger" type="button" id="mx-del" style="margin-left:auto">Excluir</button></div>`);
    $('#mx-save', m.el).onclick = async () => { x.alt = $('#mx-alt', m.el).value; await api('/admin/media/' + x.id, {method: 'PATCH', body: {alt: x.alt}}); toast('Descrição salva.'); m.close(); draw(); };
    $('#mx-copy', m.el).onclick = () => { navigator.clipboard?.writeText($('#mx-url', m.el).value); toast('Endereço copiado.'); };
    $('#mx-del', m.el).onclick = async () => {
      if (!confirm('Excluir esta imagem?')) return;
      try { await api('/admin/media/' + x.id, {method: 'DELETE'}); media = media.filter(i => i !== x); m.close(); draw(); toast('Imagem excluída.'); } catch (err) { toast(err.message, true); }
    };
  };
}

// ---------- contatos ----------
// ---------- CRM: contatos ----------
const STAGE_KEYS = Object.keys(LEAD_STATUS);
const SOURCE = {site: 'Formulário do site', whatsapp: 'WhatsApp', instagram: 'Instagram', indicacao: 'Indicação', telefone: 'Telefone', google: 'Google', outro: 'Outro'};
const KIND = {nota: 'Anotação', ligacao: 'Ligação', whatsapp: 'WhatsApp', email: 'E-mail', reuniao: 'Reunião', etapa: 'Etapa', sistema: 'Sistema'};
const PLANS = ['Presença', 'Crescimento', 'Aceleração', 'Avulso'];
const money = c => c == null ? '' : (c / 100).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL', maximumFractionDigits: c % 100 ? 2 : 0});
const dayKey = d => new Date(d).toLocaleDateString('en-CA', {timeZone: 'America/Sao_Paulo'});
// situação do retorno: atrasado, hoje ou futuro
function dueInfo(l){
  if (!l.next_at || l.status === 'cliente' || l.status === 'perdido') return null;
  const k = dayKey(l.next_at), today = dayKey(Date.now());
  const late = new Date(l.next_at) < Date.now() && k < today;
  const cls = late ? 'late' : k === today ? 'today' : 'later';
  const short = new Date(l.next_at).toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'});
  const label = late ? 'Atrasado · ' + short : k === today ? 'Hoje · ' + new Date(l.next_at).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'}) : 'Retorno ' + short;
  return {cls, label};
}
const dueBadge = l => { const d = dueInfo(l); return d ? `<span class="due ${d.cls}">${esc(d.label)}</span>` : ''; };
const leadCard = l => `<a class="lcard" href="#/leads/${l.id}" draggable="true" data-id="${l.id}">
  <b>${esc(l.name)}</b>
  <span class="m">${esc(l.plan ? 'Plano ' + l.plan : l.subject || SOURCE[l.source] || '')}${l.value_cents != null ? ' · ' + money(l.value_cents) : ''}</span>
  ${l.next_action ? `<span class="m next">→ ${esc(l.next_action)}</span>` : ''}
  <span class="foot">${dueBadge(l)}${l.owner_name ? `<span class="m">${esc(l.owner_name.split(' ')[0])}</span>` : ''}</span></a>`;

// motivo da perda: janela com respostas prontas
const LOST = ['Achou caro', 'Parou de responder', 'Fechou com outra empresa', 'Não era o momento', 'Não era o público'];
function askLost(name, current = ''){
  return new Promise(done => {
    const m = modal(`<div class="head"><h2>Por que ${esc(name)} não fechou?</h2><button class="btn ghost sm" type="button" data-close>Cancelar</button></div>
      <form id="lr"><div class="tabs" id="lr-q">${LOST.map(t => `<button type="button">${t}</button>`).join('')}</div>
      <div class="field" style="margin-top:12px"><label for="lr-t">Motivo</label><input id="lr-t" value="${esc(current)}" required placeholder="Escolha acima ou escreva"></div>
      <button class="btn">Marcar como perdido</button></form>`);
    let ok = false;
    const obs = new MutationObserver(() => { if (!m.el.isConnected) { obs.disconnect(); if (!ok) done(''); } }); obs.observe(document.body, {childList: true});
    $('#lr-q', m.el).onclick = e => { const b = e.target.closest('button'); if (b) { $('#lr-t', m.el).value = b.textContent; $('#lr-t', m.el).focus(); } };
    $('#lr', m.el).onsubmit = e => { e.preventDefault(); const v = $('#lr-t', m.el).value.trim(); if (!v) return; ok = true; m.close(); done(v); };
  });
}

async function viewLeads(){
  let mode = localStorage.getItem('crm-mode') || (innerWidth < 760 ? 'lista' : 'quadro');
  let stage = sessionStorage.getItem('crm-stage') || 'novo', term = '', filter = '', leads = [];
  main().innerHTML = `<div class="topbar"><h1>Contatos</h1>
    <div class="tabs" id="cm"><button type="button" data-m="quadro">Quadro</button><button type="button" data-m="lista">Lista</button></div>
    <a class="btn ghost" href="/api/admin/leads.csv">Planilha (CSV)</a><button class="btn" type="button" id="l-new">+ Novo contato</button></div>
  <div class="filters"><input type="search" id="ls" placeholder="Buscar nome, e-mail, telefone ou anotação">
    <div class="tabs" id="lf"><button type="button" data-f="" aria-pressed="true">Todos</button><button type="button" data-f="hoje">Para hoje e atrasados</button><button type="button" data-f="eu">Meus</button></div></div>
  <p class="small muted notify" id="nt"></p>
  <div id="crm"></div>`;
  api('/admin/notify').then(n => {
    $('#nt').innerHTML = n.ready ? `Aviso por e-mail de contato novo: ligado para ${n.to.map(esc).join(', ')}.${ME.role === 'admin' ? ' <button type="button" class="linkbtn" id="nt-t">Enviar teste</button>' : ''}`
      : 'Aviso por e-mail de contato novo: desligado (falta configurar o envio no servidor).';
    $('#nt-t')?.addEventListener('click', async e => { e.target.disabled = true; try { const r = await api('/admin/notify/test', {method: 'POST'}); toast('Teste enviado para ' + r.to.join(', ') + '.'); } catch (err) { toast(err.message, true); } e.target.disabled = false; });
  }).catch(() => {});
  const load = async () => {
    const qs = new URLSearchParams(); if (term) qs.set('q', term); if (filter === 'hoje') qs.set('due', 'hoje'); if (filter === 'eu') qs.set('owner', 'eu');
    leads = (await api('/admin/leads?' + qs)).leads; draw();
  };
  const sum = list => { const t = list.reduce((a, l) => a + (l.value_cents || 0), 0); return t ? money(t) : ''; };
  const draw = () => {
    $$('#cm button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === mode));
    const by = Object.fromEntries(STAGE_KEYS.map(k => [k, leads.filter(l => l.status === k)]));
    if (mode === 'quadro') {
      $('#crm').innerHTML = `<div class="board">${STAGE_KEYS.map(k => `<section class="col ${k}" data-stage="${k}"><header><b>${LEAD_STATUS[k]}</b><span class="m">${by[k].length}${sum(by[k]) ? ' · ' + sum(by[k]) : ''}</span></header>
        <div class="lane">${by[k].map(leadCard).join('') || '<p class="m empty-col">Arraste um contato para cá</p>'}</div></section>`).join('')}</div>
        <p class="small muted">Arraste os cartões entre as colunas para mudar a etapa. Toque num cartão para abrir a ficha.</p>`;
    } else {
      if (!STAGE_KEYS.includes(stage)) stage = 'novo';
      $('#crm').innerHTML = `<div class="tabs stage-tabs" id="st">${STAGE_KEYS.map(k => `<button type="button" data-s="${k}" aria-pressed="${k === stage}">${LEAD_STATUS[k]} (${by[k].length})</button>`).join('')}</div>
        ${sum(by[stage]) ? `<p class="small muted">Valor nesta etapa: ${sum(by[stage])}</p>` : ''}
        <div class="list">${by[stage].map(l => `<a class="row lead-row" href="#/leads/${l.id}"><div style="min-width:0"><div class="t">${esc(l.name)}</div>
          <div class="m">${esc(l.plan ? 'Plano ' + l.plan : l.subject || SOURCE[l.source] || '')}${l.value_cents != null ? ' · ' + money(l.value_cents) : ''} · chegou ${fmtDay(l.created_at)}</div>
          ${l.next_action ? `<div class="m">→ ${esc(l.next_action)}</div>` : ''}</div><div class="r">${dueBadge(l)}</div></a>`).join('') || '<div class="empty">Nenhum contato nesta etapa.</div>'}</div>`;
      $('#st').onclick = e => { const b = e.target.closest('button'); if (!b) return; stage = b.dataset.s; sessionStorage.setItem('crm-stage', stage); draw(); };
    }
  };
  // arrastar entre colunas (computador)
  let dragId = null;
  $('#crm').addEventListener('dragstart', e => { const c = e.target.closest('.lcard'); if (!c) return; dragId = Number(c.dataset.id); e.dataTransfer.effectAllowed = 'move'; c.classList.add('dragging'); });
  $('#crm').addEventListener('dragend', () => { dragId = null; $$('.col').forEach(c => c.classList.remove('over')); $$('.lcard.dragging').forEach(c => c.classList.remove('dragging')); });
  $('#crm').addEventListener('dragover', e => { const col = e.target.closest('.col'); if (!col || dragId == null) return; e.preventDefault(); $$('.col').forEach(c => c.classList.toggle('over', c === col)); });
  $('#crm').addEventListener('drop', async e => {
    const col = e.target.closest('.col'); if (!col || dragId == null) return; e.preventDefault();
    const l = leads.find(x => x.id === dragId), to = col.dataset.stage; if (!l || l.status === to) return;
    const body = {status: to};
    if (to === 'perdido') { const r = await askLost(l.name); if (!r) return; body.lost_reason = r; body.next_at = null; body.next_action = ''; }
    if (to === 'cliente') { body.next_at = null; body.next_action = ''; }
    try { const r = await api('/admin/leads/' + l.id, {method: 'PATCH', body}); Object.assign(l, r.lead); draw(); toast(`${l.name}: ${LEAD_STATUS[to]}.`); } catch (err) { toast(err.message, true); }
  });
  $('#cm').onclick = e => { const b = e.target.closest('button'); if (!b) return; mode = b.dataset.m; localStorage.setItem('crm-mode', mode); draw(); };
  $('#lf').onclick = e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.f; $$('#lf button').forEach(x => x.setAttribute('aria-pressed', x === b)); load(); };
  let t; $('#ls').oninput = e => { clearTimeout(t); t = setTimeout(() => { term = e.target.value.trim(); load(); }, 300); };
  $('#l-new').onclick = () => newLeadForm();
  await load();
}

function newLeadForm(){
  const m = modal(`<div class="head"><h2>Novo contato</h2><button class="btn ghost sm" type="button" data-close>Fechar</button></div>
    <form id="nf">
    <div class="field"><label for="nf-n">Nome</label><input id="nf-n" required autocomplete="off"></div>
    <div class="row2"><div class="field"><label for="nf-p">WhatsApp</label><input id="nf-p" type="tel" placeholder="(34) 99999-0000"></div>
    <div class="field"><label for="nf-e">E-mail</label><input id="nf-e" type="email"></div></div>
    <div class="row2"><div class="field"><label for="nf-s">Como chegou</label><select id="nf-s">${Object.entries(SOURCE).filter(([k]) => k !== 'site').map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
    <div class="field"><label for="nf-pl">Plano de interesse</label><select id="nf-pl"><option value="">Ainda não sabe</option>${PLANS.map(p => `<option>${p}</option>`).join('')}</select></div></div>
    <div class="field"><label for="nf-v">Valor estimado (R$)</label><input id="nf-v" inputmode="decimal" placeholder="Ex.: 997"></div>
    <div class="field"><label for="nf-m">O que a pessoa precisa</label><textarea id="nf-m" rows="3"></textarea></div>
    <p class="err" id="nf-err"></p><button class="btn">Cadastrar</button></form>`);
  $('#nf-n', m.el).focus();
  $('#nf', m.el).onsubmit = async e => {
    e.preventDefault();
    try {
      const {lead} = await api('/admin/leads', {method: 'POST', body: {name: $('#nf-n', m.el).value, phone: $('#nf-p', m.el).value, email: $('#nf-e', m.el).value, source: $('#nf-s', m.el).value, plan: $('#nf-pl', m.el).value, value: $('#nf-v', m.el).value, message: $('#nf-m', m.el).value}});
      m.close(); toast('Contato cadastrado.'); location.hash = '#/leads/' + lead.id;
    } catch (err) { $('#nf-err', m.el).textContent = err.message; }
  };
}

// ficha do contato: dados, etapa, próximo passo e histórico
async function viewLead(id){
  const [{lead: l0, activities}, {users}] = await Promise.all([api('/admin/leads/' + id), api('/admin/leads/team')]);
  let l = l0;
  const draw = acts => {
    const wa = waNumber(l.phone), first = (l.name || '').split(' ')[0];
    const timeline = [...acts.map(a => ({...a, at: a.created_at})), ...(l.source === 'site' ? [{kind: 'sistema', body: `Chegou pelo formulário${l.page ? ' (' + l.page + ')' : ''}${l.subject ? ' · ' + l.subject : ''}`, at: l.created_at, msg: l.message}] : [])]
      .sort((a, b) => new Date(b.at) - new Date(a.at));
    main().innerHTML = `<div class="topbar"><a class="btn ghost sm" href="#/leads">← Contatos</a><h1>${esc(l.name)}</h1><span class="badge ${l.status}">${LEAD_STATUS[l.status]}</span></div>
    <div class="stagebar" id="sb" role="group" aria-label="Etapa">${STAGE_KEYS.map(k => `<button type="button" data-s="${k}" class="${k}" aria-pressed="${k === l.status}">${LEAD_STATUS[k]}</button>`).join('')}</div>
    ${l.status === 'perdido' && l.lost_reason ? `<p class="small muted">Motivo: ${esc(l.lost_reason)}</p>` : ''}
    <div class="lead-wrap">
      <div>
        <div class="card next-card ${dueInfo(l)?.cls || ''}"><h2>Próximo passo</h2>
          <div class="row2"><div class="field"><label for="nx-a">O que fazer</label><input id="nx-a" value="${esc(l.next_action)}" placeholder="Ex.: mandar proposta do Crescimento"></div>
          <div class="field"><label for="nx-d">Quando</label><input id="nx-d" type="datetime-local" value="${toLocalInput(l.next_at)}"></div></div>
          <div class="actions"><button class="btn sm" type="button" id="nx-save">Salvar próximo passo</button>${l.next_at || l.next_action ? '<button class="btn ghost sm" type="button" id="nx-done">Feito, limpar</button>' : ''}
          <span class="quick">${[['Amanhã', 1], ['3 dias', 3], ['1 semana', 7]].map(([t, d]) => `<button class="btn ghost sm" type="button" data-d="${d}">${t}</button>`).join('')}</span></div>
        </div>
        <div class="card"><h2>Registrar conversa</h2>
          <form id="af"><div class="tabs" id="ak">${['ligacao', 'whatsapp', 'email', 'reuniao', 'nota'].map((k, i) => `<button type="button" data-k="${k}" aria-pressed="${i === 0}">${KIND[k]}</button>`).join('')}</div>
          <div class="field" style="margin-top:10px"><textarea id="ab" rows="3" placeholder="O que foi conversado? Ex.: gostou do Crescimento, vai ver com o sócio" aria-label="O que aconteceu"></textarea></div>
          <button class="btn sm">Registrar</button></form>
        </div>
        <div class="card"><h2>Histórico</h2><ol class="timeline">${timeline.map(a => `<li class="${a.kind}"><div class="h"><b>${KIND[a.kind] || a.kind}</b><span class="m">${fmtDate(a.at)}${a.user_name ? ' · ' + esc(a.user_name) : ''}</span>${a.id && !['etapa', 'sistema'].includes(a.kind) ? `<button type="button" class="x" data-del="${a.id}" aria-label="Apagar registro">×</button>` : ''}</div><p>${esc(a.body)}</p>${a.msg ? `<div class="msg">${esc(a.msg)}</div>` : ''}</li>`).join('') || '<li class="m">Nada registrado ainda.</li>'}</ol></div>
      </div>
      <div class="card lead-detail">
        <div class="actions" style="margin-bottom:14px">${wa ? `<a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent(`Olá, ${first}! Aqui é da Fóton Publicidade.`)}">WhatsApp</a><a class="btn ghost sm" href="tel:+${wa}">Ligar</a>` : ''}${l.email ? `<a class="btn ghost sm" href="mailto:${esc(l.email)}?subject=${encodeURIComponent('Fóton Publicidade: ' + (l.subject || 'seu contato'))}">E-mail</a>` : ''}</div>
        <form id="df">
        <div class="field"><label for="d-n">Nome</label><input id="d-n" value="${esc(l.name)}"></div>
        <div class="field"><label for="d-p">WhatsApp</label><input id="d-p" type="tel" value="${esc(l.phone)}"></div>
        <div class="field"><label for="d-e">E-mail</label><input id="d-e" type="email" value="${esc(l.email)}"></div>
        <div class="row2"><div class="field"><label for="d-pl">Plano de interesse</label><select id="d-pl"><option value="">Ainda não sabe</option>${[...new Set([...PLANS, l.plan].filter(Boolean))].map(p => `<option${p === l.plan ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select></div>
        <div class="field"><label for="d-v">Valor (R$)</label><input id="d-v" inputmode="decimal" value="${l.value_cents == null ? '' : (l.value_cents / 100).toLocaleString('pt-BR')}" placeholder="Ex.: 997"></div></div>
        <div class="row2"><div class="field"><label for="d-s">Como chegou</label><select id="d-s">${Object.entries(SOURCE).map(([k, v]) => `<option value="${k}"${k === l.source ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="field"><label for="d-o">Responsável</label><select id="d-o"><option value="">Ninguém</option>${users.map(u => `<option value="${u.id}"${u.id === l.owner_id ? ' selected' : ''}>${esc(u.name)}</option>`).join('')}</select></div></div>
        <div class="field"><label for="d-nt">Anotações fixas</label><textarea id="d-nt" rows="3" placeholder="O que vale lembrar sempre: ramo, sócio, horário bom para ligar">${esc(l.notes)}</textarea></div>
        <dl class="kv"><dt>Chegou</dt><dd>${fmtDate(l.created_at)}</dd><dt>Na etapa desde</dt><dd>${fmtDay(l.stage_at)}</dd></dl>
        <div class="actions"><button class="btn sm">Salvar dados</button>${ME.role === 'admin' ? '<button class="btn danger sm" type="button" id="d-del" style="margin-left:auto">Excluir</button>' : ''}</div>
        </form>
      </div>
    </div>`;
    const patch = async (body, msg) => { try { l = (await api('/admin/leads/' + l.id, {method: 'PATCH', body})).lead; toast(msg); draw(acts); } catch (err) { toast(err.message, true); } };
    $('#sb').onclick = async e => {
      const b = e.target.closest('button'); if (!b || b.dataset.s === l.status) return;
      const body = {status: b.dataset.s};
      if (body.status === 'perdido') { const r = await askLost(l.name, l.lost_reason || ''); if (!r) return; body.lost_reason = r; }
      if (body.status === 'cliente' || body.status === 'perdido') { body.next_at = null; body.next_action = ''; }
      patch(body, 'Etapa: ' + LEAD_STATUS[body.status] + '.').then(reload);
    };
    $('#nx-save').onclick = () => patch({next_action: $('#nx-a').value, next_at: $('#nx-d').value ? new Date($('#nx-d').value).toISOString() : null}, 'Próximo passo salvo.');
    $('#nx-done')?.addEventListener('click', () => patch({next_action: '', next_at: null}, 'Próximo passo concluído.'));
    $$('.quick [data-d]').forEach(b => b.onclick = () => { const d = new Date(); d.setDate(d.getDate() + Number(b.dataset.d)); d.setHours(9, 0, 0, 0); $('#nx-d').value = toLocalInput(d); if (!$('#nx-a').value) $('#nx-a').focus(); });
    let kind = 'ligacao';
    $('#ak').onclick = e => { const b = e.target.closest('button'); if (!b) return; kind = b.dataset.k; $$('#ak button').forEach(x => x.setAttribute('aria-pressed', x === b)); };
    api('/admin/me/author').then(({profile}) => { $('#apf-f').className = ''; $('#apf-f').innerHTML = profileFields(profile); bindProfile($('#apf')); });
  $('#apf').onsubmit = async e => {
    e.preventDefault(); $('#apf-err').textContent = '';
    try { await api('/admin/me/author', {method: 'PUT', body: readProfile($('#apf'))}); toast('Perfil salvo.'); } catch (err) { $('#apf-err').textContent = err.message; }
  };
  $('#af').onsubmit = async e => {
      e.preventDefault();
      try { const r = await api(`/admin/leads/${l.id}/activities`, {method: 'POST', body: {kind, body: $('#ab').value}}); l = r.lead; acts = r.activities; toast('Registrado.'); draw(acts); }
      catch (err) { toast(err.message, true); }
    };
    $('.timeline').onclick = async e => {
      const b = e.target.closest('[data-del]'); if (!b || !confirm('Apagar este registro do histórico?')) return;
      await api(`/admin/leads/${l.id}/activities/${b.dataset.del}`, {method: 'DELETE'}); reload();
    };
    $('#df').onsubmit = e => { e.preventDefault(); patch({name: $('#d-n').value, phone: $('#d-p').value, email: $('#d-e').value, plan: $('#d-pl').value, value: $('#d-v').value, source: $('#d-s').value, owner_id: $('#d-o').value || null, notes: $('#d-nt').value}, 'Dados salvos.'); };
    $('#d-del')?.addEventListener('click', async () => {
      if (!confirm(`Excluir o contato de ${l.name} e todo o histórico? Use isso para pedidos de remoção de dados (LGPD).`)) return;
      await api('/admin/leads/' + l.id, {method: 'DELETE'}); toast('Contato excluído.'); location.hash = '#/leads';
    });
  };
  const reload = async () => { const r = await api('/admin/leads/' + l.id); l = r.lead; draw(r.activities); };
  draw(activities);
}

// ---------- usuários ----------
async function viewUsers(){
  const {users} = await api('/admin/users');
  main().innerHTML = `<div class="topbar"><h1>Usuários</h1><button class="btn" type="button" id="u-new">+ Novo usuário</button></div>
  <p class="muted">Editores criam, editam e publicam artigos e veem os contatos. Administradores também gerenciam usuários e podem excluir contatos. A conta principal é sempre administradora e não pode ser excluída nem desativada.</p>
  <div class="list" id="ul">${users.map(u => `<div class="row lead-row"><div><div class="t">${esc(u.name)} ${u.owner ? '<span class="badge publicado">Conta principal</span>' : ''} ${u.id === ME.id ? '<span class="badge">você</span>' : ''}</div><div class="m">${esc(u.email)} · ${u.role === 'admin' ? 'Administrador' : 'Editor'}${u.posts ? ` · ${u.posts} artigo(s)` : ''} · ${u.last_login_at ? 'último acesso ' + fmtDate(u.last_login_at) : 'nunca entrou'}</div></div>
    <div class="r" style="flex-direction:row">${u.active ? '' : '<span class="badge descartado">Desativado</span>'}${u.id === ME.id ? '' : `<button class="btn ghost sm" type="button" data-edit="${u.id}">Editar</button>`}${u.id === ME.id || u.owner ? '' : `<button class="btn danger sm" type="button" data-del="${u.id}">Excluir</button>`}</div></div>`).join('')}</div>`;
  const form = u => {
    const m = modal(`<div class="head"><h2>${u ? 'Editar usuário' : 'Novo usuário'}</h2><button class="btn ghost sm" type="button" data-close>Fechar</button></div>
      <form id="uf">
      <div class="field"><label for="uf-n">Nome</label><input type="text" id="uf-n" required value="${esc(u?.name || '')}"></div>
      <div class="field"><label for="uf-e">E-mail</label><input type="email" id="uf-e" required value="${esc(u?.email || '')}" ${u ? 'disabled' : ''}></div>
      <div class="field"><label for="uf-r">Nível</label><select id="uf-r" ${u?.owner ? 'disabled' : ''}><option value="editor">Editor</option><option value="admin"${u?.role === 'admin' ? ' selected' : ''}>Administrador</option></select></div>
      <div class="field"><label for="uf-p">${u ? 'Nova senha (deixe vazio para manter)' : 'Senha inicial'}</label><input type="text" id="uf-p" autocomplete="new-password" minlength="8" ${u ? '' : 'required'} placeholder="mínimo 8 caracteres"></div>
      ${u && !u.owner ? `<div class="field"><label><input type="checkbox" id="uf-a" ${u.active ? 'checked' : ''}> Acesso ativo</label></div>` : ''}
      <h3 style="margin-top:18px">Perfil de autor</h3>
      ${profileFields(u || {})}
      <p class="err" id="uf-err"></p>
      <button class="btn">Salvar</button></form>`);
    bindProfile(m.el);
    $('#uf', m.el).onsubmit = async e => {
      e.preventDefault();
      const body = {name: $('#uf-n', m.el).value, role: $('#uf-r', m.el).value, ...readProfile(m.el)};
      if ($('#uf-p', m.el).value) body.password = $('#uf-p', m.el).value;
      try {
        if (u) await api('/admin/users/' + u.id, {method: 'PATCH', body: {...body, ...($('#uf-a', m.el) ? {active: $('#uf-a', m.el).checked} : {})}});
        else await api('/admin/users', {method: 'POST', body: {...body, email: $('#uf-e', m.el).value}});
        m.close(); toast('Usuário salvo.'); viewUsers();
      } catch (err) { $('#uf-err', m.el).textContent = err.message; }
    };
  };
  $('#u-new').onclick = () => form(null);
  $('#ul').onclick = async e => {
    const b = e.target.closest('[data-edit]'); if (b) return form(users.find(u => u.id == b.dataset.edit));
    const d = e.target.closest('[data-del]'); if (!d) return;
    const u = users.find(x => x.id == d.dataset.del);
    if (!confirm(`Excluir o usuário ${u.name} (${u.email})? Ele perde o acesso na hora e isso não pode ser desfeito. Os artigos e contatos continuam no painel.`)) return;
    try { await api('/admin/users/' + u.id, {method: 'DELETE'}); toast('Usuário excluído.'); viewUsers(); } catch (err) { toast(err.message, true); }
  };
}

// ---------- minha conta ----------
function viewAccount(){
  main().innerHTML = `<div class="topbar"><h1>Minha conta</h1></div>
  ${/\.provisorio$/.test(ME.email) ? '<div class="card" style="max-width:460px;margin-bottom:16px;border-color:#5a4520">Este é um login provisório. Troque o e-mail e a senha abaixo pelos seus.</div>' : ''}
  <div class="card" style="max-width:460px;margin-bottom:16px"><form id="af"><h2>Nome e e-mail de login</h2>
    <div class="field"><label for="af-n">Nome</label><input type="text" id="af-n" required value="${esc(ME.name)}"></div>
    <div class="field"><label for="af-e">E-mail de login</label><input type="email" id="af-e" required value="${esc(ME.email)}" ${ME.owner ? 'readonly title="O e-mail da conta principal é fixo."' : ''}></div>
    <div class="field"><label for="af-c">Senha atual (para confirmar)</label><input type="password" id="af-c" autocomplete="current-password" required></div>
    <p class="err" id="af-err"></p><button class="btn">Salvar</button></form></div>
  <div class="card" style="max-width:460px;margin-bottom:16px"><form id="apf"><h2>Meu perfil de autor</h2><p class="muted small">Aparece no fim dos seus artigos e na sua página no blog.</p><div id="apf-f" class="muted">Carregando...</div><p class="err" id="apf-err"></p><button class="btn">Salvar perfil</button></form></div>
  <div class="card" style="max-width:460px">
  <form id="pf"><h2>Trocar senha</h2>
    <div class="field"><label for="pf-c">Senha atual</label><input type="password" id="pf-c" autocomplete="current-password" required></div>
    <div class="field"><label for="pf-n">Nova senha</label><input type="password" id="pf-n" autocomplete="new-password" minlength="8" required><div class="hint"><span>Mínimo 8 caracteres. Uma frase curta é fácil de lembrar e difícil de adivinhar.</span></div></div>
    <p class="err" id="pf-err"></p><button class="btn">Salvar nova senha</button></form></div>`;
  api('/admin/me/author').then(({profile}) => { $('#apf-f').className = ''; $('#apf-f').innerHTML = profileFields(profile); bindProfile($('#apf')); });
  $('#apf').onsubmit = async e => {
    e.preventDefault(); $('#apf-err').textContent = '';
    try { await api('/admin/me/author', {method: 'PUT', body: readProfile($('#apf'))}); toast('Perfil salvo.'); } catch (err) { $('#apf-err').textContent = err.message; }
  };
  $('#af').onsubmit = async e => {
    e.preventDefault();
    try { ME = (await api('/admin/me/profile', {method: 'POST', body: {name: $('#af-n').value, email: $('#af-e').value, current: $('#af-c').value}})).user; toast('Dados salvos. Use o novo e-mail no próximo login.'); shell('#/conta'); viewAccount(); }
    catch (err) { $('#af-err').textContent = err.message; }
  };
  $('#pf').onsubmit = async e => {
    e.preventDefault();
    try { await api('/admin/me/password', {method: 'POST', body: {current: $('#pf-c').value, next: $('#pf-n').value}}); toast('Senha trocada. As outras sessões foram encerradas.'); e.target.reset(); $('#pf-err').textContent = ''; }
    catch (err) { $('#pf-err').textContent = err.message; }
  };
}

// ---------- perfil de autor (usado em Usuários e em Minha conta) ----------
function profileFields(u){
  return `<div class="field"><label>Foto</label><div class="pf-photo"><span class="pf-av" data-photo>${u.photo_url ? `<img src="${esc(u.photo_url)}" alt="">` : esc((u.name || '?')[0])}</span>
      <div class="actions"><button class="btn ghost sm" type="button" data-pick>Escolher foto</button><button class="btn ghost sm" type="button" data-unpick${u.photo_id ? '' : ' hidden'}>Remover</button></div></div>
      <input type="hidden" name="photo_id" value="${u.photo_id || ''}"></div>
    <div class="field"><label>Cargo</label><input type="text" name="job_title" maxlength="80" value="${esc(u.job_title || '')}" placeholder="Ex.: Especialista em tráfego pago"></div>
    <div class="field"><label>Bio</label><textarea name="bio" rows="4" maxlength="600" placeholder="2 ou 3 frases sobre a experiência da pessoa. Aparece no fim de cada artigo e na página do autor.">${esc(u.bio || '')}</textarea></div>
    <div class="field"><label>LinkedIn</label><input type="text" name="linkedin" value="${esc(u.linkedin || '')}" placeholder="https://www.linkedin.com/in/..."></div>
    <div class="field"><label>Instagram</label><input type="text" name="instagram" value="${esc(u.instagram || '')}" placeholder="https://instagram.com/..."></div>
    <div class="field"><label>Endereço da página de autor</label><div class="slug" style="margin:0"><span>/blog/autor/</span><input type="text" name="author_slug" value="${esc(u.author_slug || '')}"><span>/</span></div>
      <div class="hint"><span>${u.posts ? `<a href="/blog/autor/${esc(u.author_slug)}/" target="_blank" rel="noopener">Ver página ↗</a> · ${u.posts} artigo(s)` : 'A página aparece no site quando houver um artigo publicado.'}</span></div></div>`;
}
function bindProfile(root){
  const av = $('[data-photo]', root), hid = $('[name=photo_id]', root), un = $('[data-unpick]', root);
  $('[data-pick]', root).onclick = () => pickMedia(m => { hid.value = m.id; av.innerHTML = `<img src="${esc(m.url)}" alt="">`; un.hidden = false; });
  un.onclick = () => { hid.value = ''; av.textContent = '?'; un.hidden = true; };
}
const readProfile = root => Object.fromEntries(['photo_id', 'job_title', 'bio', 'linkedin', 'instagram', 'author_slug'].map(k => [k, $(`[name=${k}]`, root).value]));

// ---------- configurações ----------
async function viewSettings(){
  const {settings: st} = await api('/admin/settings');
  main().innerHTML = `<div class="topbar"><h1>Configurações</h1></div>
  <form class="card" id="sf" style="max-width:640px">
    <h2>Google Analytics 4</h2>
    <div class="field"><label for="s-ga">ID de medição</label><input type="text" id="s-ga" value="${esc(st.ga4_id || '')}" placeholder="G-XXXXXXXXXX">
      <div class="hint"><span>No Analytics: Administrador › Fluxos de dados › seu site › ID da métrica. Os visitantes veem um aviso de cookies e só são medidos se aceitarem (LGPD).</span></div></div>
    <h2 style="margin-top:22px">Google Search Console</h2>
    <div class="field"><label for="s-gsc">Código de verificação</label><input type="text" id="s-gsc" value="${esc(st.gsc_verification || '')}" placeholder='Cole a tag &lt;meta name="google-site-verification" ...&gt; ou só o código'>
      <div class="hint"><span>No Search Console: Adicionar propriedade › Prefixo do URL › Tag HTML. Depois de salvar aqui, clique em Verificar lá. O mapa do site para enviar é ${esc(location.origin)}/sitemap.xml</span></div></div>
    <p class="err" id="s-err"></p>
    <button class="btn">Salvar</button>
  </form>`;
  $('#sf').onsubmit = async e => {
    e.preventDefault(); $('#s-err').textContent = '';
    try { await api('/admin/settings', {method: 'PUT', body: {ga4_id: $('#s-ga').value.trim(), gsc_verification: $('#s-gsc').value.trim()}}); toast('Configurações salvas. Já valem no site.'); }
    catch (err) { $('#s-err').textContent = err.message; }
  };
}

route();
})();
