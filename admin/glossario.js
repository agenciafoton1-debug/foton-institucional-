/* Painel: aba Glossário (lista e editor de termos). Plano em docs/09-GLOSSARIO.md.
   Registrado como extensão do admin.js (window.FOTON_ADMIN_EXT), que fornece api, toast, main etc. */
(() => {
'use strict';
const STATE = {publicado: 'Publicado', rascunho: 'Rascunho'};

const css = document.createElement('style');
css.textContent = `
.gl-checks{max-height:220px;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:6px 10px;background:#0a0e22}
.gl-checks label{display:flex;gap:8px;align-items:flex-start;font-weight:400;font-size:14px;padding:5px 0;margin:0;cursor:pointer}
.gl-checks input{width:auto;margin-top:3px}
.gl-checks .muted{font-size:12px}
.gl-def-in{font-size:16px;line-height:1.5}
.gl-row{grid-template-columns:1fr auto}
.gl-row .d{font-size:13px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:62ch}
@media(max-width:760px){.row.gl-row{grid-template-columns:1fr}.gl-row .d{white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.row.gl-row .r{grid-column:1;flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:flex-start;text-align:left}}
`;
document.head.append(css);

async function viewList(x){
  const {terms} = await x.api('/admin/glossario');
  let tab = sessionStorage.getItem('gl-tab') || 'todos', term = '';
  x.main().innerHTML = `<div class="topbar"><h1>Glossário</h1><a class="btn ghost" href="/glossario/" target="_blank" rel="noopener">Ver no site ↗</a><a class="btn" href="#/glossario/new">+ Novo termo</a></div>
  <p class="muted small" style="margin:-10px 0 18px">Cada termo publicado ganha uma página em /glossario/, entra no sitemap e aparece na caixa "Termos deste artigo" dos artigos que citam o nome ou um sinônimo.</p>
  <div class="filters"><div class="tabs" id="gt">${['todos', 'publicado', 'rascunho'].map(t => `<button type="button" data-t="${t}" aria-pressed="${t === tab}">${t === 'todos' ? 'Todos' : STATE[t] + 's'} (${t === 'todos' ? terms.length : terms.filter(p => p.state === t).length})</button>`).join('')}</div>
  <input type="search" id="gs" placeholder="Buscar termo, sinônimo ou assunto"></div>
  <div class="list" id="gl"></div>`;
  const draw = () => {
    const n = x.slugify(term);
    const list = terms.filter(t => (tab === 'todos' || t.state === tab) && (!n || x.slugify([t.term, t.full_name, t.category, ...t.aliases].join(' ')).includes(n)));
    x.$('#gl').innerHTML = list.length ? list.map(t => `<a class="row gl-row" href="#/glossario/${t.id}">
      <div style="min-width:0"><div class="t">${x.esc(t.term)}${t.full_name ? ` <span class="muted" style="font-weight:400">· ${x.esc(t.full_name)}</span>` : ''}</div><div class="d">${x.esc(t.short_def)}</div><div class="m">${x.esc(t.category || 'Sem assunto')} · /glossario/${x.esc(t.slug)}/</div></div>
      <div class="r"><span class="badge ${t.state}">${STATE[t.state]}</span><span class="m">editado ${x.fmtDay(t.updated_at)}</span><button class="btn danger sm" type="button" data-gdel="${t.id}" aria-label="Excluir ${x.esc(t.term)}">Excluir</button></div></a>`).join('')
      : '<div class="empty">Nenhum termo aqui.</div>';
  };
  x.$('#gt').onclick = e => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; sessionStorage.setItem('gl-tab', tab); x.$$('#gt button').forEach(y => y.setAttribute('aria-pressed', y === b)); draw(); };
  x.$('#gs').oninput = e => { term = e.target.value; draw(); };
  x.$('#gl').addEventListener('click', async e => {
    const b = e.target.closest('[data-gdel]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const t = terms.find(y => y.id == b.dataset.gdel);
    if (!confirm(`Excluir "${t.term}"? Isso não pode ser desfeito.${t.state === 'publicado' ? ' A página do termo vai deixar de existir.' : ''}`)) return;
    try { await x.api('/admin/glossario/' + t.id, {method: 'DELETE'}); terms.splice(terms.indexOf(t), 1); x.toast('Termo excluído.'); draw(); } catch (err) { x.toast(err.message, true); }
  });
  draw();
}

async function viewEditor(x, id){
  const isNew = id === 'new';
  const admin = x.me().role === 'admin';
  const [opts, data, {authors}] = await Promise.all([x.api('/admin/glossario/options'), isNew ? {term: null} : x.api('/admin/glossario/' + id), admin ? x.api('/admin/authors') : {authors: []}]);
  let t = data.term || {term: '', slug: '', full_name: '', short_def: '', body_html: '', aliases: [], category: '', related_terms: [], related_posts: [], author_id: x.me().id, author_name: x.me().name, seo_title: '', seo_desc: '', status: 'draft', state: 'rascunho'};
  let slugTouched = !isNew, dirty = false;
  const esc = x.esc, $ = x.$;
  const checks = (name, items, chosen) => items.length ? items.map(i => `<label><input type="checkbox" name="${name}" value="${esc(i.slug)}"${chosen.includes(i.slug) ? ' checked' : ''}><span>${esc(i.term || i.title)}${i.status !== 'published' ? ' <span class="muted">(rascunho)</span>' : ''}</span></label>`).join('') : '<p class="muted small">Nada para escolher ainda.</p>';

  x.main().innerHTML = `<div class="topbar"><h1>${isNew ? 'Novo termo' : 'Editar termo'}</h1>
    <span class="badge ${t.state}">${STATE[t.state]}</span>
    ${!isNew && t.state === 'publicado' ? `<a class="btn ghost" href="/glossario/${esc(t.slug)}/" target="_blank" rel="noopener">Ver no site ↗</a>` : ''}
    <a class="btn ghost" href="#/glossario">Voltar à lista</a>
  </div>
  <div class="ed-wrap">
    <div>
      <textarea class="ed-title" id="g-term" rows="1" placeholder="Termo (ex.: CPC)" aria-label="Termo">${esc(t.term)}</textarea>
      <div class="slug">Endereço: <span>/glossario/</span><input type="text" id="g-slug" value="${esc(t.slug)}" aria-label="Endereço do termo"><span>/</span></div>
      <div class="field"><label for="g-full">Nome por extenso (opcional)</label><input type="text" id="g-full" maxlength="120" value="${esc(t.full_name)}" placeholder="Ex.: custo por clique"></div>
      <div class="field"><label for="g-def">Definição curta</label><textarea id="g-def" class="gl-def-in" rows="3" maxlength="400" placeholder="Uma ou duas frases simples. Aparece no topo da página, na lista e no Google.">${esc(t.short_def)}</textarea><div class="hint"><span>Explique como para um dono de negócio, sem jargão.</span><span id="c-def"></span></div></div>
      <label>Explicação</label>
      <div class="toolbar" id="g-tb" role="toolbar" aria-label="Formatação">
        <button type="button" data-cmd="p" title="Parágrafo">¶</button>
        <button type="button" data-cmd="h2" title="Subtítulo">H2</button>
        <span class="sep"></span>
        <button type="button" data-cmd="bold" title="Negrito"><b>B</b></button>
        <button type="button" data-cmd="italic" title="Itálico"><i>I</i></button>
        <button type="button" data-cmd="link" title="Link">Link</button>
        <span class="sep"></span>
        <button type="button" data-cmd="ul" title="Lista">• Lista</button>
        <button type="button" data-cmd="ol" title="Lista numerada">1. Lista</button>
        <button type="button" data-cmd="tip" title="Caixa de destaque">★ Destaque</button>
        <span class="sep"></span>
        <button type="button" data-cmd="undo" title="Desfazer">↶</button>
        <button type="button" data-cmd="redo" title="Refazer">↷</button>
      </div>
      <div class="editor" id="g-body" contenteditable="true" style="min-height:320px" data-ph="Explique o termo com um exemplo prático. Para linkar outro termo, use /glossario/nome-do-termo/." aria-label="Explicação do termo"></div>
      <p class="status-line" id="g-words"></p>
    </div>
    <div class="ed-side">
      <div class="card">
        <h3>Publicação</h3>
        <div class="actions">
          <button class="btn" type="button" id="g-pub">${t.status === 'published' ? 'Atualizar' : 'Publicar'}</button>
          <button class="btn ghost" type="button" id="g-draft">${t.status === 'published' ? 'Voltar a rascunho' : 'Salvar rascunho'}</button>
        </div>
        <p class="status-line">${isNew ? 'Ainda não salvo.' : `Salvo ${x.fmtDate(t.updated_at)}${t.updated_by_name ? ' por ' + esc(t.updated_by_name) : ''}.`}</p>
      </div>
      <div class="card">
        <h3>Organização</h3>
        <div class="field"><label for="g-cat">Assunto</label><select id="g-cat"><option value="">Escolha</option>${opts.topics.map(c => `<option${c === t.category ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select><div class="hint"><span>Define o filtro e o convite para o serviço no fim da página.</span></div></div>
        <div class="field"><label for="g-alias">Sinônimos</label><input type="text" id="g-alias" value="${esc(t.aliases.join(', '))}" placeholder="custo por clique, CPC médio"><div class="hint"><span>Separe por vírgula. Usados na busca e para achar o termo nos artigos.</span></div></div>
        <div class="field"><label for="g-author">Autor</label>${admin
          ? `<select id="g-author"><option value="">Fóton Publicidade (sem autor)</option>${authors.map(a => `<option value="${a.id}"${a.id === t.author_id ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select>`
          : `<input type="text" id="g-author" value="${esc(t.author_name || x.me().name)}" readonly>`}<div class="hint"><span>Mesmo autor dos artigos, com link para a página dele.</span></div></div>
      </div>
      <div class="card">
        <h3>Termos relacionados</h3>
        <input type="search" id="g-tf" placeholder="Filtrar" style="margin-bottom:8px">
        <div class="gl-checks" id="g-terms">${checks('rt', opts.terms.filter(i => i.slug !== t.slug), t.related_terms)}</div>
      </div>
      <div class="card">
        <h3>Artigos relacionados</h3>
        <div class="gl-checks" id="g-posts">${checks('rp', opts.posts, t.related_posts)}</div>
        <div class="hint muted small" style="margin-top:6px">Sem escolha, o site mostra os artigos que citam o termo.</div>
      </div>
      <div class="card">
        <h3>Google (SEO)</h3>
        <div class="field"><label for="g-st">Título no Google</label><input type="text" id="g-st" maxlength="120" value="${esc(t.seo_title)}"><div class="hint"><span>Vazio = "O que é ...? · Glossário da Fóton".</span><span id="c-st"></span></div></div>
        <div class="field"><label for="g-sd">Descrição no Google</label><textarea id="g-sd" rows="3" maxlength="300">${esc(t.seo_desc)}</textarea><div class="hint"><span>Vazio = definição curta.</span><span id="c-sd"></span></div></div>
        <div class="snippet" aria-label="Como pode aparecer no Google"><div class="u" id="gsn-u"></div><div class="h" id="gsn-h"></div><div class="d" id="gsn-d"></div></div>
      </div>
      ${isNew ? '' : '<div class="card"><button class="btn danger" type="button" id="g-del" style="width:100%">Excluir termo</button></div>'}
    </div>
  </div>`;

  const body = $('#g-body');
  body.innerHTML = t.body_html;
  const picked = name => x.$$(`input[name="${name}"]:checked`).map(i => i.value);
  const collect = status => ({
    term: $('#g-term').value, slug: $('#g-slug').value, full_name: $('#g-full').value, short_def: $('#g-def').value, body_html: body.innerHTML,
    aliases: $('#g-alias').value, category: $('#g-cat').value, related_terms: picked('rt'), related_posts: picked('rp'),
    author_id: admin ? $('#g-author').value : undefined, seo_title: $('#g-st').value, seo_desc: $('#g-sd').value, status, updated_at: t.updated_at,
  });
  const counters = () => {
    const c = (el, out, max) => { const n = $(el).value.length; $(out).innerHTML = `<span class="${n > max ? 'over' : ''}">${n}/${max}</span>`; };
    c('#g-def', '#c-def', 160); c('#g-st', '#c-st', 60); c('#g-sd', '#c-sd', 160);
    const name = $('#g-term').value || 'termo';
    const title = $('#g-st').value || `O que é ${name}? · Glossário da Fóton`;
    $('#gsn-h').textContent = title.length > 62 ? title.slice(0, 60) + '...' : title;
    const d = $('#g-sd').value || $('#g-def').value || 'A definição curta aparece aqui.';
    $('#gsn-d').textContent = d.length > 160 ? d.slice(0, 157) + '...' : d;
    $('#gsn-u').textContent = location.host + ' › glossario › ' + ($('#g-slug').value || '...');
    const words = (body.innerHTML.replace(/<[^>]+>/g, ' ').match(/\S+/g) || []).length;
    $('#g-words').textContent = `${words} palavras na explicação`;
  };
  const touch = () => { dirty = true; counters(); };
  x.guard(() => dirty);
  counters();

  const grow = () => { const e = $('#g-term'); e.style.height = 'auto'; e.style.height = e.scrollHeight + 'px'; };
  grow();
  $('#g-term').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#g-full').focus(); } };
  $('#g-term').oninput = () => { grow(); if (!slugTouched) $('#g-slug').value = x.slugify($('#g-term').value); touch(); };
  $('#g-slug').oninput = () => { slugTouched = true; touch(); };
  $('#g-slug').onblur = () => { $('#g-slug').value = x.slugify($('#g-slug').value); counters(); };
  for (const s of ['#g-full', '#g-def', '#g-alias', '#g-cat', '#g-author', '#g-st', '#g-sd']) $(s).addEventListener('input', touch);
  for (const s of ['#g-terms', '#g-posts']) $(s).addEventListener('change', touch);
  $('#g-tf').oninput = e => { const n = x.slugify(e.target.value); x.$$('#g-terms label').forEach(l => l.hidden = n && !x.slugify(l.textContent).includes(n)); };
  body.addEventListener('input', touch);
  // colar sempre como texto simples, em parágrafos
  body.addEventListener('paste', e => {
    e.preventDefault();
    const txt = e.clipboardData.getData('text/plain');
    document.execCommand('insertHTML', false, txt.split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join(''));
  });
  document.execCommand('defaultParagraphSeparator', false, 'p');

  const block = () => { const s = getSelection(); let n = s.rangeCount ? s.anchorNode : null; if (n?.nodeType === 3) n = n.parentNode; while (n && n !== body && !/^(P|H2|ASIDE|LI)$/.test(n.tagName)) n = n.parentNode; return n && n !== body ? n : null; };
  function cmd(c){
    body.focus();
    const ex = (a, b) => document.execCommand(a, false, b);
    switch (c) {
      case 'p': ex('formatBlock', '<p>'); break;
      case 'h2': ex('formatBlock', block()?.tagName === 'H2' ? '<p>' : '<h2>'); break;
      case 'bold': ex('bold'); break;
      case 'italic': ex('italic'); break;
      case 'ul': ex('insertUnorderedList'); break;
      case 'ol': ex('insertOrderedList'); break;
      case 'undo': ex('undo'); break;
      case 'redo': ex('redo'); break;
      case 'tip': {
        const b = block();
        if (!b) { ex('insertHTML', '<aside class="tip">Destaque</aside><p><br></p>'); break; }
        const n = document.createElement(b.tagName === 'ASIDE' ? 'p' : 'aside');
        if (n.tagName === 'ASIDE') n.className = 'tip';
        n.innerHTML = b.innerHTML; b.replaceWith(n); break;
      }
      case 'link': {
        const sel = getSelection(), a = sel.anchorNode?.parentElement?.closest('a');
        const url = prompt('Endereço do link (/glossario/outro-termo/, /blog/artigo/ ou https://...). Vazio remove o link.', a?.getAttribute('href') || '/glossario/');
        if (url === null) break;
        if (!url.trim() || url === '/glossario/') { ex('unlink'); break; }
        if (/^\s*javascript:/i.test(url)) break;
        if (sel.isCollapsed && !a) ex('insertHTML', `<a href="${esc(url)}">${esc(url)}</a>`); else ex('createLink', url);
        break;
      }
    }
    touch();
  }
  $('#g-tb').addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
  $('#g-tb').onclick = e => { const b = e.target.closest('button'); if (b) cmd(b.dataset.cmd); };

  async function save(status){
    const btns = x.$$('#g-pub, #g-draft'); btns.forEach(b => b.disabled = true);
    try {
      const r = isNew && !t.id ? await x.api('/admin/glossario', {method: 'POST', body: collect(status)}) : await x.api('/admin/glossario/' + t.id, {method: 'PUT', body: collect(status)});
      t = r.term; dirty = false; x.guard(null);
      x.toast(t.state === 'publicado' ? 'Publicado! Já está no glossário.' : 'Rascunho salvo.');
      if (isNew) { location.hash = '#/glossario/' + t.id; return; }
      viewEditor(x, t.id);
    } catch (e) { x.toast(e.message, true); btns.forEach(b => b.disabled = false); }
  }
  $('#g-pub').onclick = () => save('published');
  $('#g-draft').onclick = () => save('draft');
  body.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(t.status === 'published' ? 'published' : 'draft'); } });
  if (!isNew) $('#g-del').onclick = async () => {
    if (!confirm(`Excluir "${t.term}"? Isso não pode ser desfeito.`)) return;
    try { await x.api('/admin/glossario/' + t.id, {method: 'DELETE'}); dirty = false; x.guard(null); x.toast('Termo excluído.'); location.hash = '#/glossario'; } catch (e) { x.toast(e.message, true); }
  };
}

(window.FOTON_ADMIN_EXT ||= []).push({
  nav: [['#/glossario', 'Glossário']],
  routes: [[/^#\/glossario$/, viewList], [/^#\/glossario\/(new|\d+)$/, viewEditor]],
});
})();
