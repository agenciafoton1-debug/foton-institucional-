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
      location.hash = '#/';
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

async function viewEditor(id){
  const isNew = id === 'new';
  const [{categories}, data, {authors}] = await Promise.all([api('/admin/categories'), isNew ? {post: null} : api('/admin/posts/' + id), api('/admin/authors')]);
  let p = data.post || {title: '', slug: '', excerpt: '', category: '', body_html: '', cover_id: null, cover_url: '', cover_alt: '', seo_title: '', seo_desc: '', author: '', author_id: ME.id, status: 'draft', published_at: null, state: 'rascunho'};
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
        <button type="button" data-cmd="faq" title="Pergunta frequente (vira dado estruturado FAQ para o Google)">? Pergunta</button>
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
        <div class="field" style="margin-top:14px"><label for="e-author">Autor</label>${ME.role === 'admin'
          ? `<select id="e-author"><option value="">Fóton Publicidade (sem autor)</option>${authors.map(a => `<option value="${a.id}"${a.id === p.author_id ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select><div class="hint"><span>O artigo aparece na página deste autor.</span></div>`
          : `<input type="text" id="e-author" value="${esc(p.author_name || ME.name)}" readonly><div class="hint"><span>O artigo fica no seu nome.</span></div>`}</div>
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

  if (!isNew && ME.role !== 'admin' && p.author_id && p.author_id !== ME.id) {
    main().insertAdjacentHTML('afterbegin', `<div class="card" style="margin-bottom:16px;border-color:#5a4520">Este artigo é de ${esc(p.author_name || 'outro autor')}. Você pode ler, mas só o autor ou um administrador pode salvar mudanças.</div>`);
    $$('#b-pub, #b-draft, #b-del').forEach(b => { if (b) b.disabled = true; });
  }
  const body = $('#e-body'), src = $('#e-src');
  body.innerHTML = p.body_html;
  const coverBox = $('#e-cover');
  const drawCover = () => { coverBox.innerHTML = p.cover_url ? `<img src="${esc(p.cover_url)}" alt="">` : '<span class="muted small">Clique para escolher ou enviar</span>'; };
  drawCover();

  const html = () => mode === 'visual' ? body.innerHTML : src.value;
  const collect = status => ({
    title: $('#e-title').value, slug: $('#e-slug').value, excerpt: $('#e-exc').value, category: $('#e-cat').value,
    body_html: html(), cover_id: p.cover_id, cover_alt: $('#e-calt').value, seo_title: $('#e-st').value, seo_desc: $('#e-sd').value,
    author_id: ME.role === 'admin' ? $('#e-author').value : undefined, id: p.id, status, published_at: $('#e-date').value ? new Date($('#e-date').value).toISOString() : null, updated_at: p.updated_at,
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
    $('#e-words').textContent = `${words} palavras · cerca de ${Math.max(1, Math.ceil(words / 200))} min de leitura`;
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
      case 'faq': {
        const qq = prompt('Pergunta (ex.: Quanto custa uma landing page?):', ''); if (!qq) break;
        const aa = prompt('Resposta curta e direta:', ''); if (!aa) break;
        ex('insertHTML', `<details><summary>${esc(qq)}</summary><p>${esc(aa)}</p></details><p><br></p>`);
        break;
      }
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
      for (const [k, sel] of [['title', '#e-title'], ['slug', '#e-slug'], ['excerpt', '#e-exc'], ['category', '#e-cat'], ['cover_alt', '#e-calt'], ['seo_title', '#e-st'], ['seo_desc', '#e-sd']]) $(sel).value = backup[k] || '';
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
        $('#e-st').value = d.seo_title; $('#e-sd').value = d.seo_desc; if (ME.role === 'admin' && 'author_id' in d) $('#e-author').value = d.author_id || ''; $('#e-calt').value = d.cover_alt || '';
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
  <div id="crm"></div>`;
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
