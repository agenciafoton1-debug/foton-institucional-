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
  if (res.status === 401 && !path.startsWith('/auth')) { ME = null; location.hash = '#/login'; throw new Error(data.error || 'Faça login.'); }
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
const LEAD_STATUS = {novo: 'Novo', em_contato: 'Em contato', cliente: 'Virou cliente', descartado: 'Descartado'};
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

// ---------- roteamento ----------
const routes = [
  [/^#\/login$/, viewLogin, true],
  [/^#\/?$/, viewDashboard],
  [/^#\/posts$/, viewPosts],
  [/^#\/posts\/(new|\d+)$/, viewEditor],
  [/^#\/media$/, viewMedia],
  [/^#\/leads(?:\/(\d+))?$/, viewLeads],
  [/^#\/users$/, viewUsers],
  [/^#\/conta$/, viewAccount],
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
  const nav = [['#/', 'Início'], ['#/posts', 'Artigos'], ['#/media', 'Imagens'], ['#/leads', 'Contatos'], ...(ME.role === 'admin' ? [['#/users', 'Usuários']] : []), ['#/conta', 'Minha conta']];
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
      location.hash = '#/';
    } catch (err) { $('#lerr').textContent = err.message; b.disabled = false; }
  };
}

// ---------- início ----------
async function viewDashboard(){
  const s = await api('/admin/stats');
  newLeads = s.leads.novos;
  main().innerHTML = `<div class="topbar"><h1>Olá, ${esc(ME.name.split(' ')[0])}</h1><a class="btn" href="#/posts/new">+ Novo artigo</a></div>
  <div class="grid4">
    <a class="card stat" href="#/posts" style="text-decoration:none;color:inherit"><b>${s.posts.publicados}</b><span>artigos publicados</span></a>
    <a class="card stat" href="#/posts" style="text-decoration:none;color:inherit"><b>${s.posts.agendados + s.posts.rascunhos}</b><span>${s.posts.agendados} agendados · ${s.posts.rascunhos} rascunhos</span></a>
    <a class="card stat" href="#/leads" style="text-decoration:none;color:inherit"><b>${s.leads.novos}</b><span>contatos novos para responder</span></a>
    <a class="card stat" href="#/leads" style="text-decoration:none;color:inherit"><b>${s.leads.mes}</b><span>contatos nos últimos 30 dias</span></a>
  </div>
  <div class="card"><h2>Últimos contatos</h2>
    ${s.recent.length ? `<div class="list">${s.recent.map(l => `<a class="row lead-row" href="#/leads/${l.id}"><div><div class="t">${esc(l.name)}</div><div class="m">${esc(l.subject || 'Sem assunto')} · ${fmtDate(l.created_at)}</div></div><div class="r"><span class="badge ${l.status}">${LEAD_STATUS[l.status]}</span></div></a>`).join('')}</div>` : '<p class="muted">Nenhum contato ainda. Eles aparecem aqui quando alguém preencher o formulário do site.</p>'}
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
      <div class="r"><span class="badge ${p.state}">${STATE[p.state]}</span><span class="m">${p.state === 'rascunho' ? 'editado ' + fmtDay(p.updated_at) : fmtDay(p.published_at)}</span></div></a>`).join('')
      : '<div class="empty">Nenhum artigo aqui.</div>';
  };
  $('#tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; sessionStorage.setItem('posts-tab', tab); $$('#tabs button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); };
  $('#ps').oninput = e => { term = e.target.value; draw(); };
  draw();
}

// limpeza do que é colado de Word/Google Docs/sites: mantém só a estrutura
const ALLOWED = {P:1, H2:1, H3:1, B:1, STRONG:1, I:1, EM:1, U:1, A:1, UL:1, OL:1, LI:1, BLOCKQUOTE:1, BR:1, IMG:1, FIGURE:1, FIGCAPTION:1, ASIDE:1, HR:1, TABLE:1, THEAD:1, TBODY:1, TR:1, TH:1, TD:1};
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

async function viewEditor(id){
  const isNew = id === 'new';
  const [{categories}, data] = await Promise.all([api('/admin/categories'), isNew ? {post: null} : api('/admin/posts/' + id)]);
  let p = data.post || {title: '', slug: '', excerpt: '', category: '', body_html: '', cover_id: null, cover_url: '', cover_alt: '', seo_title: '', seo_desc: '', author: '', status: 'draft', published_at: null, state: 'rascunho'};
  let slugTouched = !isNew, dirty = false, mode = 'visual';
  const backupKey = 'foton-rascunho-' + id;
  const backup = JSON.parse(localStorage.getItem(backupKey) || 'null');

  main().innerHTML = `<div class="topbar"><h1>${isNew ? 'Novo artigo' : 'Editar artigo'}</h1>
    <span class="badge ${p.state}" id="st-badge">${STATE[p.state]}</span>
    <button class="btn ghost" type="button" id="b-prev">Prévia</button>
    ${!isNew && p.state === 'publicado' ? `<a class="btn ghost" href="/blog/${esc(p.slug)}/" target="_blank" rel="noopener">Ver no site ↗</a>` : ''}
  </div>
  ${backup && backup.saved > new Date(p.updated_at || 0).getTime() ? `<div class="card" id="bk" style="margin-bottom:16px;border-color:#5a4520">Há uma cópia não salva deste artigo de ${fmtDate(backup.saved)} neste navegador. <button class="btn sm" type="button" id="bk-yes">Recuperar</button> <button class="btn sm ghost" type="button" id="bk-no">Descartar</button></div>` : ''}
  <div class="ed-wrap">
    <div>
      <textarea class="ed-title" id="e-title" rows="1" placeholder="Título do artigo" aria-label="Título">${esc(p.title)}</textarea>
      <div class="slug">Endereço: <span>/blog/</span><input type="text" id="e-slug" value="${esc(p.slug)}" aria-label="Endereço do artigo"><span>/</span></div>
      <div class="toolbar" id="tb" role="toolbar" aria-label="Formatação">
        <button type="button" data-cmd="p" title="Parágrafo">¶</button>
        <button type="button" data-cmd="h2" title="Subtítulo (aparece no índice do artigo)">H2</button>
        <button type="button" data-cmd="h3" title="Subtítulo menor">H3</button>
        <span class="sep"></span>
        <button type="button" data-cmd="bold" title="Negrito (Ctrl+B)"><b>B</b></button>
        <button type="button" data-cmd="italic" title="Itálico (Ctrl+I)"><i>I</i></button>
        <button type="button" data-cmd="link" title="Link (Ctrl+K)">Link</button>
        <span class="sep"></span>
        <button type="button" data-cmd="ul" title="Lista">• Lista</button>
        <button type="button" data-cmd="ol" title="Lista numerada">1. Lista</button>
        <button type="button" data-cmd="quote" title="Citação">“ ”</button>
        <button type="button" data-cmd="tip" title="Caixa de destaque">★ Destaque</button>
        <button type="button" data-cmd="img" title="Inserir imagem">Imagem</button>
        <button type="button" data-cmd="hr" title="Linha divisória">―</button>
        <span class="sep"></span>
        <button type="button" data-cmd="undo" title="Desfazer">↶</button>
        <button type="button" data-cmd="redo" title="Refazer">↷</button>
        <button type="button" data-cmd="clear" title="Limpar formatação">Tx</button>
        <button type="button" data-cmd="source" title="Ver e editar o HTML" style="margin-left:auto">&lt;/&gt; HTML</button>
      </div>
      <div class="editor" id="e-body" contenteditable="true" data-ph="Comece a escrever. Use H2 para os subtítulos: eles viram o índice do artigo." aria-label="Texto do artigo"></div>
      <textarea class="source hidden" id="e-src" aria-label="HTML do artigo" spellcheck="false"></textarea>
      <p class="status-line" id="e-words"></p>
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
        <h3>Card e categoria</h3>
        <div class="field"><label for="e-cat">Categoria</label><input type="text" id="e-cat" list="cats" value="${esc(p.category)}" placeholder="Ex.: Landing pages"><datalist id="cats">${categories.map(c => `<option value="${esc(c.category)}">`).join('')}</datalist>
          <div class="hint"><span>Use uma das existentes sempre que der.</span></div></div>
        <div class="field"><label for="e-exc">Resumo</label><textarea id="e-exc" rows="3" maxlength="400" placeholder="Uma ou duas frases que fazem a pessoa querer ler.">${esc(p.excerpt)}</textarea><div class="hint"><span>Aparece no card e no Google.</span><span id="c-exc"></span></div></div>
        <label>Imagem de capa</label>
        <div class="cover-box" id="e-cover" tabindex="0" role="button" aria-label="Escolher imagem de capa"></div>
        <div class="field" style="margin-top:8px"><input type="text" id="e-calt" placeholder="Descrição da imagem (acessibilidade)" value="${esc(p.cover_alt)}" aria-label="Descrição da imagem de capa"></div>
        <div class="hint muted small" style="margin-top:-8px">Sem capa, o site usa a arte de fótons padrão.</div>
        <div class="field" style="margin-top:14px"><label for="e-author">Autor</label><input type="text" id="e-author" value="${esc(p.author)}" placeholder="Fóton Publicidade"></div>
      </div>
      <div class="card">
        <h3>Google (SEO)</h3>
        <div class="field"><label for="e-st">Título no Google</label><input type="text" id="e-st" maxlength="120" value="${esc(p.seo_title)}"><div class="hint"><span>Vazio = título do artigo.</span><span id="c-st"></span></div></div>
        <div class="field"><label for="e-sd">Descrição no Google</label><textarea id="e-sd" rows="3" maxlength="300">${esc(p.seo_desc)}</textarea><div class="hint"><span>Vazio = resumo.</span><span id="c-sd"></span></div></div>
        <div class="snippet" aria-label="Como pode aparecer no Google"><div class="u" id="sn-u"></div><div class="h" id="sn-h"></div><div class="d" id="sn-d"></div></div>
      </div>
      ${isNew ? '' : `<div class="card"><h3>Histórico</h3><div id="e-revs" class="small muted">Carregando...</div></div>
      <div class="card"><button class="btn danger" type="button" id="b-del" style="width:100%">Excluir artigo</button></div>`}
    </div>
  </div>`;

  const body = $('#e-body'), src = $('#e-src');
  body.innerHTML = p.body_html;
  const coverBox = $('#e-cover');
  const drawCover = () => { coverBox.innerHTML = p.cover_url ? `<img src="${esc(p.cover_url)}" alt="">` : '<span class="muted small">Clique para escolher ou enviar</span>'; };
  drawCover();

  const html = () => mode === 'visual' ? body.innerHTML : src.value;
  const collect = status => ({
    title: $('#e-title').value, slug: $('#e-slug').value, excerpt: $('#e-exc').value, category: $('#e-cat').value,
    body_html: html(), cover_id: p.cover_id, cover_alt: $('#e-calt').value, seo_title: $('#e-st').value, seo_desc: $('#e-sd').value,
    author: $('#e-author').value, status, published_at: $('#e-date').value ? new Date($('#e-date').value).toISOString() : null, updated_at: p.updated_at,
  });
  const counters = () => {
    const c = (el, out, max) => { const n = $(el).value.length; $(out).innerHTML = `<span class="${n > max ? 'over' : ''}">${n}/${max}</span>`; };
    c('#e-exc', '#c-exc', 160); c('#e-st', '#c-st', 60); c('#e-sd', '#c-sd', 160);
    const title = $('#e-st').value || ($('#e-title').value ? $('#e-title').value + ' · Blog da Fóton' : 'Título do artigo');
    $('#sn-h').textContent = title.length > 62 ? title.slice(0, 60) + '...' : title;
    const d = $('#e-sd').value || $('#e-exc').value || 'O resumo do artigo aparece aqui.';
    $('#sn-d').textContent = d.length > 160 ? d.slice(0, 157) + '...' : d;
    $('#sn-u').textContent = location.host + ' › blog › ' + ($('#e-slug').value || '...');
    const words = (html().replace(/<[^>]+>/g, ' ').match(/\S+/g) || []).length;
    $('#e-words').textContent = `${words} palavras · cerca de ${Math.max(2, Math.round(words / 200))} min de leitura`;
  };
  const touch = () => {
    dirty = true; counters();
    clearTimeout(touch.t);
    touch.t = setTimeout(() => localStorage.setItem(backupKey, JSON.stringify({...collect(p.status), saved: Date.now()})), 800);
  };
  LEAVE_GUARD = () => dirty;
  counters();

  const grow = () => { const t = $('#e-title'); t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
  grow(); addEventListener('resize', grow);
  $('#e-title').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); body.focus(); } };
  $('#e-title').addEventListener('input', grow);
  $('#e-title').oninput = () => { if (!slugTouched) $('#e-slug').value = slugify($('#e-title').value); touch(); };
  $('#e-slug').oninput = () => { slugTouched = true; touch(); };
  $('#e-slug').onblur = () => { $('#e-slug').value = slugify($('#e-slug').value); counters(); };
  for (const s of ['#e-exc', '#e-cat', '#e-calt', '#e-st', '#e-sd', '#e-author', '#e-date', '#e-src']) $(s).addEventListener('input', touch);
  body.addEventListener('input', touch);
  body.addEventListener('paste', e => {
    const h = e.clipboardData.getData('text/html'), t = e.clipboardData.getData('text/plain');
    e.preventDefault();
    if (h) document.execCommand('insertHTML', false, cleanPaste(h));
    else document.execCommand('insertHTML', false, t.split(/\n{2,}/).map(x => `<p>${esc(x).replace(/\n/g, '<br>')}</p>`).join(''));
  });
  body.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); cmd('link'); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(p.status === 'published' ? 'published' : 'draft'); }
  });
  document.execCommand('defaultParagraphSeparator', false, 'p');

  // bloco onde está o cursor
  const currentBlock = () => {
    const s = getSelection(); if (!s.rangeCount) return null;
    let n = s.anchorNode; if (n?.nodeType === 3) n = n.parentNode;
    while (n && n !== body && !/^(P|H2|H3|ASIDE|BLOCKQUOTE|LI|FIGURE)$/.test(n.tagName)) n = n.parentNode;
    return n && n !== body ? n : null;
  };
  let savedRange = null;
  body.addEventListener('blur', () => { const s = getSelection(); if (s.rangeCount && body.contains(s.anchorNode)) savedRange = s.getRangeAt(0).cloneRange(); });
  const restore = () => { body.focus(); if (savedRange) { const s = getSelection(); s.removeAllRanges(); s.addRange(savedRange); } };

  function cmd(c){
    if (c === 'source') return toggleSource();
    if (mode !== 'visual') return toast('Volte para o modo visual para usar os botões.', true);
    restore();
    const ex = (a, b) => document.execCommand(a, false, b);
    switch (c) {
      case 'p': ex('formatBlock', '<p>'); break;
      case 'h2': case 'h3': { const b = currentBlock(); ex('formatBlock', b?.tagName === c.toUpperCase() ? '<p>' : `<${c}>`); break; }
      case 'bold': ex('bold'); break;
      case 'italic': ex('italic'); break;
      case 'ul': ex('insertUnorderedList'); break;
      case 'ol': ex('insertOrderedList'); break;
      case 'quote': { const b = currentBlock(); ex('formatBlock', b?.tagName === 'BLOCKQUOTE' ? '<p>' : '<blockquote>'); break; }
      case 'tip': {
        const b = currentBlock();
        if (!b) { ex('insertHTML', '<aside class="tip">Destaque</aside><p><br></p>'); break; }
        const n = document.createElement(b.tagName === 'ASIDE' ? 'p' : 'aside');
        if (n.tagName === 'ASIDE') n.className = 'tip';
        n.innerHTML = b.innerHTML; b.replaceWith(n);
        break;
      }
      case 'hr': ex('insertHTML', '<hr><p><br></p>'); break;
      case 'undo': ex('undo'); break;
      case 'redo': ex('redo'); break;
      case 'clear': ex('removeFormat'); ex('unlink'); break;
      case 'link': {
        const sel = getSelection(), a = sel.anchorNode?.parentElement?.closest('a');
        const url = prompt('Endereço do link (https://... ou /blog/outro-artigo/). Vazio remove o link.', a?.getAttribute('href') || 'https://');
        if (url === null) break;
        if (!url.trim() || url === 'https://') { ex('unlink'); break; }
        if (/^\s*javascript:/i.test(url)) break;
        if (sel.isCollapsed && !a) ex('insertHTML', `<a href="${esc(url)}">${esc(url)}</a>`); else ex('createLink', url);
        break;
      }
      case 'img': {
        const r = savedRange;
        pickMedia(m => {
          body.focus(); if (r) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
          const cap = prompt('Legenda da imagem (opcional):', '') || '';
          ex('insertHTML', `<figure><img src="${esc(m.url)}" alt="${esc(m.alt || '')}" width="${m.width}" height="${m.height}">${cap ? `<figcaption>${esc(cap)}</figcaption>` : ''}</figure><p><br></p>`);
          touch();
        });
        return;
      }
    }
    touch();
  }
  $('#tb').addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
  $('#tb').onclick = e => { const b = e.target.closest('button'); if (b) cmd(b.dataset.cmd); };
  function toggleSource(){
    if (mode === 'visual') { src.value = body.innerHTML.replace(/<\/(p|h2|h3|ul|ol|aside|blockquote|figure)>/g, '</$1>\n'); body.classList.add('hidden'); src.classList.remove('hidden'); mode = 'source'; }
    else { body.innerHTML = cleanPaste(src.value).replace(/<aside>/g, '<aside class="tip">'); src.classList.add('hidden'); body.classList.remove('hidden'); mode = 'visual'; }
    $('[data-cmd="source"]').classList.toggle('on', mode === 'source');
  }

  coverBox.onclick = () => pickMedia(m => { p.cover_id = m.id; p.cover_url = m.url; if (!$('#e-calt').value) $('#e-calt').value = m.alt || ''; drawCover(); touch(); }, !!p.cover_id && (() => { p.cover_id = null; p.cover_url = ''; drawCover(); touch(); }));
  coverBox.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); coverBox.click(); } };

  async function save(status){
    const btns = $$('#b-pub, #b-draft'); btns.forEach(b => b.disabled = true);
    try {
      const body = collect(status);
      const r = isNew && !p.id ? await api('/admin/posts', {method: 'POST', body}) : await api('/admin/posts/' + p.id, {method: 'PUT', body});
      p = r.post; dirty = false; localStorage.removeItem(backupKey);
      toast(p.state === 'publicado' ? 'Publicado! Já está no site.' : p.state === 'agendado' ? `Agendado para ${fmtDate(p.published_at)}.` : 'Rascunho salvo.');
      if (isNew) { LEAVE_GUARD = null; location.hash = '#/posts/' + p.id; return; }
      viewEditor(p.id);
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
  if (backup) {
    $('#bk-yes')?.addEventListener('click', () => {
      for (const [k, sel] of [['title', '#e-title'], ['slug', '#e-slug'], ['excerpt', '#e-exc'], ['category', '#e-cat'], ['cover_alt', '#e-calt'], ['seo_title', '#e-st'], ['seo_desc', '#e-sd'], ['author', '#e-author']]) $(sel).value = backup[k] || '';
      body.innerHTML = backup.body_html || ''; $('#bk').remove(); dirty = true; counters();
    });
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
        $('#e-title').value = d.title; $('#e-slug').value = d.slug; $('#e-exc').value = d.excerpt; $('#e-cat').value = d.category;
        $('#e-st').value = d.seo_title; $('#e-sd').value = d.seo_desc; $('#e-author').value = d.author || ''; $('#e-calt').value = d.cover_alt || '';
        if (mode !== 'visual') toggleSource();
        body.innerHTML = d.body_html; touch();
        toast('Versão carregada no editor. Salve para aplicar.');
      };
    }).catch(() => {});
  }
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
  const alt = prompt('Descreva a imagem em poucas palavras (ajuda no Google e em leitores de tela):', media.alt || '');
  if (alt) { await api('/admin/media/' + media.id, {method: 'PATCH', body: {alt}}).catch(() => {}); media.alt = alt; }
  return media;
}
async function viewMedia(){
  let {media} = await api('/admin/media');
  main().innerHTML = `<div class="topbar"><h1>Imagens</h1></div>
  <label class="drop" id="md-drop">Arraste imagens para cá ou <u>clique para enviar</u>. Elas são convertidas para WebP e reduzidas para carregar rápido no celular.<input type="file" accept="image/*" multiple hidden id="md-file"></label>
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
async function viewLeads(openId){
  let status = '', term = '', leads = [], sel = openId ? Number(openId) : null;
  main().innerHTML = `<div class="topbar"><h1>Contatos</h1><a class="btn ghost" href="/api/admin/leads.csv">Baixar planilha (CSV)</a></div>
  <div class="filters"><div class="tabs" id="lt">${[['', 'Todos'], ...Object.entries(LEAD_STATUS)].map(([k, t]) => `<button type="button" data-s="${k}" aria-pressed="${k === status}">${t}</button>`).join('')}</div>
  <input type="search" id="ls" placeholder="Buscar nome, e-mail, telefone ou mensagem"></div>
  <div class="lead-wrap"><div class="list" id="ll"></div><div id="ld"></div></div>`;
  const load = async () => {
    const qs = new URLSearchParams(); if (status) qs.set('status', status); if (term) qs.set('q', term);
    leads = (await api('/admin/leads?' + qs)).leads;
    draw();
  };
  const draw = () => {
    $('#ll').innerHTML = leads.length ? leads.map(l => `<a class="row lead-row${l.id === sel ? ' sel' : ''}" href="#/leads/${l.id}" data-id="${l.id}"><div style="min-width:0"><div class="t">${esc(l.name)}</div><div class="m">${esc(l.subject || 'Sem assunto')} · ${fmtDate(l.created_at)}</div><div class="m" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(l.message)}</div></div><div class="r"><span class="badge ${l.status}">${LEAD_STATUS[l.status]}</span></div></a>`).join('')
      : '<div class="empty">Nenhum contato encontrado.</div>';
    detail();
  };
  const detail = () => {
    const l = leads.find(x => x.id === sel);
    if (!l) { $('#ld').innerHTML = leads.length ? '<div class="card muted lead-detail">Escolha um contato para ver os detalhes.</div>' : ''; return; }
    const wa = waNumber(l.phone);
    $('#ld').innerHTML = `<div class="card lead-detail">
      <h2>${esc(l.name)}</h2>
      <dl class="kv"><dt>E-mail</dt><dd><a href="mailto:${esc(l.email)}">${esc(l.email)}</a></dd><dt>WhatsApp</dt><dd>${esc(l.phone || '-')}</dd><dt>Assunto</dt><dd>${esc(l.subject || '-')}</dd><dt>Recebido</dt><dd>${fmtDate(l.created_at)}</dd><dt>Página</dt><dd>${esc(l.page || '-')}</dd></dl>
      <div class="msg">${esc(l.message)}</div>
      <div class="actions" style="margin-bottom:14px">${wa ? `<a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/${wa}?text=${encodeURIComponent(`Olá, ${l.name.split(' ')[0]}! Aqui é da Fóton Publicidade, recebemos sua mensagem pelo site.`)}">Responder no WhatsApp</a>` : ''}<a class="btn ghost sm" href="mailto:${esc(l.email)}?subject=${encodeURIComponent('Fóton Publicidade: ' + (l.subject || 'seu contato'))}">Responder por e-mail</a></div>
      <div class="field"><label for="ld-st">Situação</label><select id="ld-st">${Object.entries(LEAD_STATUS).map(([k, t]) => `<option value="${k}"${k === l.status ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label for="ld-n">Anotações internas</label><textarea id="ld-n" rows="4" placeholder="Ex.: liguei dia 12, pediu proposta do Crescimento">${esc(l.notes)}</textarea></div>
      <div class="actions"><button class="btn" type="button" id="ld-save">Salvar</button>${ME.role === 'admin' ? '<button class="btn danger" type="button" id="ld-del" style="margin-left:auto">Excluir</button>' : ''}</div>
    </div>`;
    $('#ld-save').onclick = async () => {
      const r = await api('/admin/leads/' + l.id, {method: 'PATCH', body: {status: $('#ld-st').value, notes: $('#ld-n').value}});
      Object.assign(l, r.lead); toast('Contato atualizado.'); draw();
    };
    $('#ld-del')?.addEventListener('click', async () => {
      if (!confirm(`Excluir o contato de ${l.name}? Use isso para pedidos de remoção de dados (LGPD).`)) return;
      await api('/admin/leads/' + l.id, {method: 'DELETE'}); leads = leads.filter(x => x !== l); sel = null; toast('Contato excluído.'); draw();
    });
  };
  $('#lt').onclick = e => { const b = e.target.closest('button'); if (!b) return; status = b.dataset.s; $$('#lt button').forEach(x => x.setAttribute('aria-pressed', x === b)); load(); };
  let t; $('#ls').oninput = e => { clearTimeout(t); t = setTimeout(() => { term = e.target.value.trim(); load(); }, 300); };
  $('#ll').addEventListener('click', e => { const a = e.target.closest('[data-id]'); if (!a) return; e.preventDefault(); sel = Number(a.dataset.id); history.replaceState(null, '', '#/leads/' + sel); draw(); if (innerWidth < 1100) $('#ld').scrollIntoView({behavior: 'smooth'}); });
  await load();
}

// ---------- usuários ----------
async function viewUsers(){
  const {users} = await api('/admin/users');
  main().innerHTML = `<div class="topbar"><h1>Usuários</h1><button class="btn" type="button" id="u-new">+ Novo usuário</button></div>
  <p class="muted">Editores criam, editam e publicam artigos e veem os contatos. Administradores também gerenciam usuários e podem excluir contatos.</p>
  <div class="list" id="ul">${users.map(u => `<div class="row lead-row"><div><div class="t">${esc(u.name)} ${u.id === ME.id ? '<span class="badge">você</span>' : ''}</div><div class="m">${esc(u.email)} · ${u.role === 'admin' ? 'Administrador' : 'Editor'} · ${u.last_login_at ? 'último acesso ' + fmtDate(u.last_login_at) : 'nunca entrou'}</div></div>
    <div class="r" style="flex-direction:row">${u.active ? '' : '<span class="badge descartado">Desativado</span>'}${u.id === ME.id ? '' : `<button class="btn ghost sm" type="button" data-edit="${u.id}">Editar</button>`}</div></div>`).join('')}</div>`;
  const form = u => {
    const m = modal(`<div class="head"><h2>${u ? 'Editar usuário' : 'Novo usuário'}</h2><button class="btn ghost sm" type="button" data-close>Fechar</button></div>
      <form id="uf">
      <div class="field"><label for="uf-n">Nome</label><input type="text" id="uf-n" required value="${esc(u?.name || '')}"></div>
      <div class="field"><label for="uf-e">E-mail</label><input type="email" id="uf-e" required value="${esc(u?.email || '')}" ${u ? 'disabled' : ''}></div>
      <div class="field"><label for="uf-r">Nível</label><select id="uf-r"><option value="editor">Editor</option><option value="admin"${u?.role === 'admin' ? ' selected' : ''}>Administrador</option></select></div>
      <div class="field"><label for="uf-p">${u ? 'Nova senha (deixe vazio para manter)' : 'Senha inicial'}</label><input type="text" id="uf-p" autocomplete="new-password" minlength="10" ${u ? '' : 'required'} placeholder="mínimo 10 caracteres"></div>
      ${u ? `<div class="field"><label><input type="checkbox" id="uf-a" ${u.active ? 'checked' : ''}> Acesso ativo</label></div>` : ''}
      <p class="err" id="uf-err"></p>
      <button class="btn">Salvar</button></form>`);
    $('#uf', m.el).onsubmit = async e => {
      e.preventDefault();
      const body = {name: $('#uf-n', m.el).value, role: $('#uf-r', m.el).value};
      if ($('#uf-p', m.el).value) body.password = $('#uf-p', m.el).value;
      try {
        if (u) await api('/admin/users/' + u.id, {method: 'PATCH', body: {...body, active: $('#uf-a', m.el).checked}});
        else await api('/admin/users', {method: 'POST', body: {...body, email: $('#uf-e', m.el).value}});
        m.close(); toast('Usuário salvo.'); viewUsers();
      } catch (err) { $('#uf-err', m.el).textContent = err.message; }
    };
  };
  $('#u-new').onclick = () => form(null);
  $('#ul').onclick = e => { const b = e.target.closest('[data-edit]'); if (b) form(users.find(u => u.id == b.dataset.edit)); };
}

// ---------- minha conta ----------
function viewAccount(){
  main().innerHTML = `<div class="topbar"><h1>Minha conta</h1></div>
  ${/\.provisorio$/.test(ME.email) ? '<div class="card" style="max-width:460px;margin-bottom:16px;border-color:#5a4520">Este é um login provisório. Troque o e-mail e a senha abaixo pelos seus.</div>' : ''}
  <div class="card" style="max-width:460px;margin-bottom:16px"><form id="af"><h2>Nome e e-mail de login</h2>
    <div class="field"><label for="af-n">Nome</label><input type="text" id="af-n" required value="${esc(ME.name)}"></div>
    <div class="field"><label for="af-e">E-mail de login</label><input type="email" id="af-e" required value="${esc(ME.email)}"></div>
    <div class="field"><label for="af-c">Senha atual (para confirmar)</label><input type="password" id="af-c" autocomplete="current-password" required></div>
    <p class="err" id="af-err"></p><button class="btn">Salvar</button></form></div>
  <div class="card" style="max-width:460px">
  <form id="pf"><h2>Trocar senha</h2>
    <div class="field"><label for="pf-c">Senha atual</label><input type="password" id="pf-c" autocomplete="current-password" required></div>
    <div class="field"><label for="pf-n">Nova senha</label><input type="password" id="pf-n" autocomplete="new-password" minlength="10" required><div class="hint"><span>Mínimo 10 caracteres. Uma frase curta é fácil de lembrar e difícil de adivinhar.</span></div></div>
    <p class="err" id="pf-err"></p><button class="btn">Salvar nova senha</button></form></div>`;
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

route();
})();
