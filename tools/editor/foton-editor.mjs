/* Editor de artigos do painel da Fóton (TipTap / ProseMirror).
   Fonte: tools/editor/foton-editor.mjs -> gera admin/vendor/foton-editor.js com `npm run build:editor`.
   O painel é JS puro: este arquivo expõe window.FotonEditor.create(opções).
   O HTML que sai é o mesmo que o site já entende (p, h2, h3, listas, aside.tip, details/summary,
   figure/figcaption, table, pre/code, figure.video com iframe do YouTube). */
import {Editor, Node, Extension, mergeAttributes, InputRule} from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import {Placeholder, CharacterCount} from '@tiptap/extensions';
import {TableKit} from '@tiptap/extension-table';
import BubbleMenu from '@tiptap/extension-bubble-menu';
import Suggestion from '@tiptap/suggestion';
import {PluginKey, TextSelection, NodeSelection} from '@tiptap/pm/state';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const MOD = isMac ? '⌘' : 'Ctrl';

// ---------- blocos próprios ----------

// caixa de destaque: <aside class="tip">texto</aside>
const Callout = Node.create({
  name: 'callout', group: 'block', content: 'inline*', defining: true,
  parseHTML: () => [{tag: 'aside'}],
  renderHTML: () => ['aside', {class: 'tip'}, 0],
  addCommands() {
    return {toggleCallout: () => ({commands}) => commands.toggleNode(this.name, 'paragraph')};
  },
  addInputRules() {
    return [new InputRule({find: /^!!\s$/, handler: ({state, range, chain}) => { chain().deleteRange(range).setNode(this.name).run(); }})];
  },
});

// pergunta frequente: <details><summary>P</summary><p>R</p></details> (vira FAQPage no Google)
const FaqQuestion = Node.create({
  name: 'faqQuestion', content: 'inline*', defining: true, isolating: true,
  parseHTML: () => [{tag: 'summary'}],
  renderHTML: () => ['summary', 0],
  addNodeView: () => () => { const dom = h('<div class="fe-faq-q" data-label="Pergunta"></div>'); return {dom, contentDOM: dom}; },
});
const Faq = Node.create({
  name: 'faq', group: 'block', content: 'faqQuestion block+', defining: true, isolating: true,
  parseHTML: () => [{tag: 'details'}],
  renderHTML: () => ['details', 0],
  addNodeView: () => () => { const dom = h('<div class="fe-faq"></div>'); return {dom, contentDOM: dom}; },
  addCommands() {
    return {insertFaq: () => ({chain}) => chain().insertContent({type: 'faq', content: [{type: 'faqQuestion'}, {type: 'paragraph'}]}).run()};
  },
});

// imagem com legenda: <figure><img ...><figcaption>legenda</figcaption></figure>
const Figure = Node.create({
  name: 'figure', group: 'block', content: 'inline*', draggable: true, isolating: true,
  addAttributes: () => ({src: {default: ''}, alt: {default: ''}, width: {default: null}, height: {default: null}}),
  parseHTML: () => [
    {tag: 'figure', getAttrs: el => { const img = el.querySelector('img'); if (!img || el.classList.contains('video')) return false; return {src: img.getAttribute('src'), alt: img.getAttribute('alt') || '', width: img.getAttribute('width'), height: img.getAttribute('height')}; }, contentElement: el => el.querySelector('figcaption') || document.createElement('figcaption')},
    {tag: 'img[src]', getAttrs: el => ({src: el.getAttribute('src'), alt: el.getAttribute('alt') || '', width: el.getAttribute('width'), height: el.getAttribute('height')}), getContent: (_, schema) => schema.nodes.figure.create().content},
  ],
  renderHTML: ({node, HTMLAttributes: a}) => {
    const img = ['img', {src: a.src, alt: a.alt || '', ...(a.width ? {width: a.width} : {}), ...(a.height ? {height: a.height} : {}), loading: 'lazy'}];
    return node.content.size ? ['figure', img, ['figcaption', 0]] : ['figure', img];
  },
  addNodeView() {
    return ({node, getPos, editor}) => {
      const dom = h(`<figure class="fe-fig"><div class="fe-fig-img"><img alt=""><button type="button" class="fe-alt" contenteditable="false"></button></div><figcaption data-ph="Legenda (opcional)"></figcaption></figure>`);
      const img = dom.querySelector('img'), alt = dom.querySelector('.fe-alt'), cap = dom.querySelector('figcaption');
      let cur = node;
      const draw = n => { img.src = n.attrs.src; img.alt = n.attrs.alt || ''; alt.textContent = n.attrs.alt ? 'ALT ✓' : 'Sem descrição'; alt.classList.toggle('bad', !n.attrs.alt); alt.title = n.attrs.alt ? 'Descrição: ' + n.attrs.alt : 'Falta descrever a imagem (Google e leitores de tela)'; cap.classList.toggle('empty', !n.content.size); };
      draw(node);
      alt.addEventListener('mousedown', e => e.preventDefault());
      alt.addEventListener('click', () => {
        const v = editor.storage.foton.ask('Descreva a imagem em poucas palavras (Google e leitores de tela):', cur.attrs.alt || '');
        Promise.resolve(v).then(val => { if (val === null || val === undefined) return; const pos = getPos(); editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, {...cur.attrs, alt: val.trim()})); });
      });
      return {dom, contentDOM: cap, update: n => { if (n.type !== cur.type) return false; cur = n; draw(n); return true; }, stopEvent: e => e.target === alt};
    };
  },
});

// vídeo do YouTube: <figure class="video"><iframe src="https://www.youtube-nocookie.com/embed/ID"></iframe></figure>
export const youtubeId = url => { const m = String(url).match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/); return m ? m[1] : null; };
const Video = Node.create({
  name: 'video', group: 'block', atom: true, draggable: true,
  addAttributes: () => ({id: {default: ''}, title: {default: 'Vídeo do YouTube'}}),
  parseHTML: () => [
    {tag: 'figure.video', getAttrs: el => { const f = el.querySelector('iframe'); const id = f && youtubeId(f.getAttribute('src')); return id ? {id, title: f.getAttribute('title') || 'Vídeo do YouTube'} : false; }},
    {tag: 'iframe[src]', getAttrs: el => { const id = youtubeId(el.getAttribute('src')); return id ? {id} : false; }},
  ],
  renderHTML: ({node}) => ['figure', {class: 'video'}, ['iframe', {src: `https://www.youtube-nocookie.com/embed/${node.attrs.id}`, title: node.attrs.title, loading: 'lazy', allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture', allowfullscreen: 'true'}]],
  addNodeView: () => ({node}) => {
    const dom = h(`<div class="fe-video" contenteditable="false"><img alt="" src="https://i.ytimg.com/vi/${esc(node.attrs.id)}/hqdefault.jpg"><span class="fe-play">▶</span><span class="fe-video-l">Vídeo do YouTube</span></div>`);
    return {dom};
  },
});

// Enter no fim da legenda, da pergunta ou do destaque: sai do bloco
const SmartEnter = Extension.create({
  name: 'smartEnter', priority: 1000,
  addKeyboardShortcuts() {
    return {
      Enter: ({editor}) => {
        const {state} = editor, {$from, empty} = state.selection;
        if (!empty) return false;
        const node = $from.parent, name = node.type.name;
        if (name === 'faqQuestion') {
          const after = $from.after(); // início da resposta
          return editor.chain().setTextSelection(after + 1).run();
        }
        if (name === 'figure' || (name === 'callout' && $from.parentOffset === node.content.size)) {
          const pos = $from.after();
          return editor.chain().insertContentAt(pos, {type: 'paragraph'}).setTextSelection(pos + 1).run();
        }
        return false;
      },
      Backspace: ({editor}) => {
        const {$from, empty} = editor.state.selection;
        if (!empty || $from.parentOffset !== 0) return false;
        if ($from.parent.type.name === 'callout') return editor.commands.setNode('paragraph');
        return false;
      },
      'Mod-Alt-0': ({editor}) => editor.commands.setParagraph(),
      'Mod-Alt-2': ({editor}) => editor.commands.toggleHeading({level: 2}),
      'Mod-Alt-3': ({editor}) => editor.commands.toggleHeading({level: 3}),
      'Mod-k': ({editor}) => { editor.storage.foton.linkUI(); return true; },
      'Alt-ArrowUp': ({editor}) => moveBlock(editor, -1),
      'Alt-ArrowDown': ({editor}) => moveBlock(editor, 1),
    };
  },
});
// sobe/desce o bloco de primeiro nível onde está o cursor
function moveBlock(editor, dir){
  const {state} = editor, {$from} = state.selection;
  if ($from.depth < 1) return false;
  const start = $from.before(1), node = state.doc.child($from.index(0)), end = start + node.nodeSize;
  const idx = $from.index(0);
  if (dir < 0 && idx === 0) return true;
  if (dir > 0 && idx >= state.doc.childCount - 1) return true;
  const offset = state.selection.from - start;
  const tr = state.tr.delete(start, end);
  const target = dir < 0 ? start - state.doc.child(idx - 1).nodeSize : start + state.doc.child(idx + 1).nodeSize;
  tr.insert(target, node);
  tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(target + offset, tr.doc.content.size))));
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}

// ---------- lista de blocos (barra, comando "/" e botão +) ----------
const ICON = {
  p: '¶', h2: 'H2', h3: 'H3', ul: '•', ol: '1.', quote: '“', tip: '★', faq: '?', img: '▣', video: '▶', table: '▦', code: '{}', hr: '―',
};
function blocks(ui){
  return [
    {id: 'p', label: 'Texto', hint: 'Parágrafo comum', keys: 'texto paragrafo', run: c => c.setParagraph()},
    {id: 'h2', label: 'Subtítulo', hint: 'H2: entra no índice do artigo', keys: 'titulo subtitulo h2 secao', run: c => c.setHeading({level: 2})},
    {id: 'h3', label: 'Subtítulo menor', hint: 'H3: dentro de uma seção', keys: 'titulo subtitulo h3', run: c => c.setHeading({level: 3})},
    {id: 'ul', label: 'Lista', hint: 'Lista com marcadores', keys: 'lista marcadores bullet', run: c => c.toggleBulletList()},
    {id: 'ol', label: 'Lista numerada', hint: 'Passo a passo', keys: 'lista numerada passos', run: c => c.toggleOrderedList()},
    {id: 'quote', label: 'Citação', hint: 'Frase de alguém ou trecho', keys: 'citacao aspas quote', run: c => c.toggleBlockquote()},
    {id: 'tip', label: 'Destaque', hint: 'Caixa de dica ou alerta', keys: 'destaque dica caixa callout aviso', run: c => c.toggleCallout()},
    {id: 'faq', label: 'Pergunta frequente', hint: 'Vira FAQ no Google', keys: 'faq pergunta resposta', run: c => c.insertFaq()},
    {id: 'img', label: 'Imagem', hint: 'Da biblioteca ou do computador', keys: 'imagem foto figura', run: c => { c.run(); ui.image(); return null; }},
    {id: 'video', label: 'Vídeo do YouTube', hint: 'Cole o link do vídeo', keys: 'video youtube embed', run: c => { c.run(); ui.video(); return null; }},
    {id: 'table', label: 'Tabela', hint: 'Comparativos e preços', keys: 'tabela comparativo', run: c => c.insertTable({rows: 3, cols: 3, withHeaderRow: true})},
    {id: 'code', label: 'Código', hint: 'Trecho de código ou HTML', keys: 'codigo code html', run: c => c.toggleCodeBlock()},
    {id: 'hr', label: 'Linha divisória', hint: 'Separa partes do texto', keys: 'linha divisoria separador', run: c => c.setHorizontalRule()},
  ];
}
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// menu do "/" (usa o Suggestion do TipTap)
function SlashCommand(ui){
  return Extension.create({
    name: 'slash',
    addProseMirrorPlugins() {
      const editor = this.editor;
      return [Suggestion({
        editor, char: '/', pluginKey: new PluginKey('slash'), startOfLine: false, allowSpaces: false,
        allow: ({state, range}) => { const $p = state.doc.resolve(range.from); return $p.parent.type.name === 'paragraph' && !$p.parent.textContent.slice(0, $p.parentOffset).replace(/\/\S*$/, '').trim(); },
        items: ({query}) => { const q = norm(query); return blocks(ui).filter(b => !q || norm(b.label + ' ' + b.keys).includes(q)); },
        command: ({editor, range, props}) => { const c = editor.chain().focus().deleteRange(range); const r = props.run(c); if (r) r.run(); },
        render: () => {
          let el, items = [], sel = 0, cmd;
          const draw = () => {
            el.innerHTML = items.length ? items.map((b, i) => `<button type="button" role="option" aria-selected="${i === sel}" data-i="${i}"><span class="fe-ic">${ICON[b.id]}</span><span><b>${esc(b.label)}</b><small>${esc(b.hint)}</small></span></button>`).join('') : '<p class="fe-empty">Nada com esse nome</p>';
            el.querySelector('[aria-selected="true"]')?.scrollIntoView({block: 'nearest'});
          };
          const place = rect => { if (!rect) return; const r = rect(); if (!r) return; const top = r.bottom + 6, below = innerHeight - top > 300; el.style.left = Math.min(r.left, innerWidth - 300) + 'px'; el.style.top = (below ? top : Math.max(8, r.top - 6 - el.offsetHeight)) + 'px'; };
          return {
            onStart: p => { items = p.items; cmd = p.command; sel = 0; el = h('<div class="fe-menu fe-slash" role="listbox" aria-label="Inserir bloco"></div>'); document.body.appendChild(el); el.addEventListener('mousedown', e => e.preventDefault()); el.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) cmd(items[+b.dataset.i]); }); draw(); place(p.clientRect); },
            onUpdate: p => { items = p.items; cmd = p.command; sel = 0; draw(); place(p.clientRect); },
            onKeyDown: ({event}) => {
              if (event.key === 'ArrowDown') { sel = (sel + 1) % Math.max(1, items.length); draw(); return true; }
              if (event.key === 'ArrowUp') { sel = (sel - 1 + items.length) % Math.max(1, items.length); draw(); return true; }
              if (event.key === 'Enter' || event.key === 'Tab') { if (items[sel]) { cmd(items[sel]); return true; } return false; }
              if (event.key === 'Escape') { el.remove(); return true; }
              return false;
            },
            onExit: () => el?.remove(),
          };
        },
      })];
    },
  });
}

// HTML mais limpo: item de lista e célula com um parágrafo só ficam sem o <p> (igual aos artigos antigos)
const tidy = html => html
  .replace(/<(li|td|th)([^>]*)><p>((?:(?!<\/?p[\s>]).)*?)<\/p><\/\1>/g, '<$1$2>$3</$1>')
  .replace(/<(td|th)([^>]*)><p><\/p><\/\1>/g, '<$1$2></$1>')
  .replace(/<table style="[^"]*">/g, '<table>').replace(/<colgroup>.*?<\/colgroup>/g, '')
  .replace(/(<p><\/p>)+$/, '');

// ---------- create ----------
export function create(o){
  const root = o.element;
  root.classList.add('fe');
  root.innerHTML = `
    <div class="fe-bar" role="toolbar" aria-label="Formatação"></div>
    <div class="fe-doc"></div>
    <div class="fe-bubble" role="toolbar" aria-label="Formatar seleção"></div>
    <div class="fe-tbl" role="toolbar" aria-label="Tabela"></div>
    <div class="fe-handle" title="Arraste para mover. Clique para opções."><button type="button" class="fe-plus" aria-label="Inserir bloco aqui" title="Inserir bloco">+</button><span class="fe-grip" draggable="true" aria-hidden="true">⋮⋮</span></div>`;
  const bar = root.querySelector('.fe-bar'), bubble = root.querySelector('.fe-bubble'), tbl = root.querySelector('.fe-tbl'), handle = root.querySelector('.fe-handle');
  bubble.remove(); tbl.remove(); // o TipTap coloca os menus na tela só quando precisa
  const ask = o.ask || ((q, v) => prompt(q, v));
  let hovered = null; // bloco sob o "⋮⋮"

  const ui = {
    image: () => o.pickImage?.(m => insertImage(m)),
    video: async () => {
      const url = await ask('Cole o link do vídeo do YouTube:', '');
      if (url == null || !url.trim()) return;
      const id = youtubeId(url);
      if (!id) return o.toast?.('Esse link não parece ser de um vídeo do YouTube.', true);
      editor.chain().focus().insertContent({type: 'video', attrs: {id}}).run();
    },
  };
  const insertImage = (m, pos) => {
    const node = {type: 'figure', attrs: {src: m.url, alt: m.alt || '', width: m.width || null, height: m.height || null}};
    const c = editor.chain().focus();
    (pos != null ? c.insertContentAt(pos, node) : c.insertContent(node)).run();
  };

  const editor = new Editor({
    element: root.querySelector('.fe-doc'),
    content: o.content || '',
    editable: o.editable !== false,
    extensions: [
      StarterKit.configure({
        heading: {levels: [2, 3]},
        link: {openOnClick: false, autolink: true, linkOnPaste: true, defaultProtocol: 'https', protocols: ['mailto', 'tel'], HTMLAttributes: {rel: null, target: null, class: null}, isAllowedUri: (url, ctx) => !/^\s*(javascript|data|vbscript):/i.test(url) && ctx.defaultValidate(url)},
        code: {}, codeBlock: {HTMLAttributes: {}},
        dropcursor: {color: '#7542f3', width: 3},
      }),
      Placeholder.configure({
        includeChildren: true,
        placeholder: ({node, editor: ed}) => {
          if (node.type.name === 'heading') return node.attrs.level === 2 ? 'Subtítulo' : 'Subtítulo menor';
          if (node.type.name === 'faqQuestion') return 'Escreva a pergunta';
          if (node.type.name === 'callout') return 'Escreva o destaque';
          if (node.type.name === 'figure') return 'Legenda (opcional)';
          return ed.isEmpty ? (o.placeholder || 'Comece a escrever...') : 'Digite / para inserir um bloco';
        },
      }),
      CharacterCount,
      TableKit.configure({table: {resizable: false, HTMLAttributes: {}}}),
      Callout, FaqQuestion, Faq, Figure, Video, SmartEnter, SlashCommand(ui),
      Extension.create({name: 'foton', addStorage: () => ({ask, linkUI: () => linkUI()})}),
      BubbleMenu.configure({
        pluginKey: 'textBubble', element: bubble, updateDelay: 100, appendTo: () => document.body,
        shouldShow: ({editor: ed, state, from, to}) => {
          if (from === to || state.selection instanceof NodeSelection) return false;
          if (ed.isActive('codeBlock')) return false;
          return state.doc.textBetween(from, to).trim().length > 0;
        },
        options: {placement: matchMedia('(pointer:coarse)').matches ? 'bottom' : 'top', strategy: 'fixed', offset: 8, flip: true, shift: {padding: 8}},
      }),
      BubbleMenu.configure({
        pluginKey: 'tableBubble', element: tbl, updateDelay: 100, appendTo: () => document.body,
        shouldShow: ({editor: ed, state}) => ed.isActive('table') && state.selection.empty,
        getReferencedVirtualElement: () => { const sel = editor.view.domAtPos(editor.state.selection.from).node; const t = (sel.nodeType === 1 ? sel : sel.parentElement)?.closest('table'); return t ? {getBoundingClientRect: () => t.getBoundingClientRect(), getClientRects: () => [t.getBoundingClientRect()]} : null; },
        options: {placement: 'top-start', strategy: 'fixed', offset: 6, flip: true, shift: {padding: 8}},
      }),
    ],
    editorProps: {
      attributes: {class: 'fe-content', 'aria-label': o.label || 'Texto do artigo', 'aria-multiline': 'true', role: 'textbox', spellcheck: 'true', lang: 'pt-BR'},
      // limpeza do que vem de Word/Google Docs: o próprio esquema já descarta estilos; aqui só tiramos lixo comum
      transformPastedHTML: html => html.replace(/<(meta|style|script|link|title)[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<(meta|link)[^>]*>/gi, '').replace(/<h1(\s|>)/gi, '<h2$1').replace(/<\/h1>/gi, '</h2>').replace(/<h[4-6](\s|>)/gi, '<h3$1').replace(/<\/h[4-6]>/gi, '</h3>').replace(/<b style="font-weight:normal;"[^>]*>/gi, '<span>'),
      handlePaste: (view, e) => {
        const files = [...(e.clipboardData?.files || [])].filter(f => /^image\//.test(f.type));
        if (files.length && o.upload) { e.preventDefault(); o.upload(files).then(list => list.forEach(m => insertImage(m))); return true; }
        const text = e.clipboardData?.getData('text/plain')?.trim();
        const id = text && /^\S+$/.test(text) && youtubeId(text);
        if (id && view.state.selection.$from.parent.textContent === '') { e.preventDefault(); editor.chain().focus().insertContent({type: 'video', attrs: {id}}).run(); return true; }
        return false;
      },
      handleDrop: (view, e, slice, moved) => {
        if (moved) return false;
        const files = [...(e.dataTransfer?.files || [])].filter(f => /^image\//.test(f.type));
        if (!files.length || !o.upload) return false;
        e.preventDefault();
        const at = view.posAtCoords({left: e.clientX, top: e.clientY});
        o.upload(files).then(list => list.forEach(m => insertImage(m, at ? at.pos : null)));
        return true;
      },
    },
    onUpdate: () => o.onUpdate?.(api),
    onSelectionUpdate: () => drawBar(),
    onTransaction: () => drawBar(),
  });

  // ---------- barra fixa ----------
  const BAR = [
    ['undo', '↶', 'Desfazer', `${MOD}+Z`], ['redo', '↷', 'Refazer', `${MOD}+Shift+Z`], '|',
    ['block', 'Texto ▾', 'Tipo de bloco'], '|',
    ['bold', '<b>B</b>', 'Negrito', `${MOD}+B`], ['italic', '<i>I</i>', 'Itálico', `${MOD}+I`], ['underline', '<u>U</u>', 'Sublinhado', `${MOD}+U`], ['strike', '<s>S</s>', 'Riscado', `${MOD}+Shift+S`], ['link', '🔗', 'Link', `${MOD}+K`], '|',
    ['ul', '•', 'Lista', `${MOD}+Shift+8`], ['ol', '1.', 'Lista numerada', `${MOD}+Shift+7`], ['quote', '“', 'Citação', `${MOD}+Shift+B`], ['tip', '★', 'Destaque'], ['faq', '?', 'Pergunta frequente (FAQ no Google)'], '|',
    ['img', '▣', 'Imagem'], ['video', '▶', 'Vídeo do YouTube'], ['table', '▦', 'Tabela'], ['code', '{}', 'Código'], ['hr', '―', 'Linha divisória'], '|',
    ['clear', 'Tx', 'Limpar formatação'],
  ];
  bar.innerHTML = BAR.map(b => b === '|' ? '<span class="fe-sep"></span>' : `<button type="button" data-c="${b[0]}" title="${esc(b[2])}${b[3] ? ' (' + b[3] + ')' : ''}" aria-label="${esc(b[2])}">${b[1]}</button>`).join('') + (o.barExtra || '');
  const blockLabel = () => editor.isActive('heading', {level: 2}) ? 'Subtítulo' : editor.isActive('heading', {level: 3}) ? 'Subtítulo menor' : editor.isActive('callout') ? 'Destaque' : editor.isActive('codeBlock') ? 'Código' : editor.isActive('blockquote') ? 'Citação' : 'Texto';
  const ACTIVE = {bold: 'bold', italic: 'italic', underline: 'underline', strike: 'strike', link: 'link', ul: 'bulletList', ol: 'orderedList', quote: 'blockquote', tip: 'callout', code: 'codeBlock', faq: 'faq', table: 'table'};
  function drawBar(){
    if (!editor || editor.isDestroyed) return;
    for (const b of bar.querySelectorAll('[data-c]')) {
      const c = b.dataset.c;
      if (ACTIVE[c]) b.classList.toggle('on', editor.isActive(ACTIVE[c]));
      if (c === 'undo') b.disabled = !editor.can().undo();
      if (c === 'redo') b.disabled = !editor.can().redo();
      if (c === 'block') b.textContent = blockLabel() + ' ▾';
    }
    for (const b of bubble.querySelectorAll('[data-c]')) if (ACTIVE[b.dataset.c] || b.dataset.c === 'h2' || b.dataset.c === 'h3') b.classList.toggle('on', b.dataset.c === 'h2' ? editor.isActive('heading', {level: 2}) : b.dataset.c === 'h3' ? editor.isActive('heading', {level: 3}) : editor.isActive(ACTIVE[b.dataset.c]));
  }

  function run(c, anchor){
    const ch = () => editor.chain().focus();
    switch (c) {
      case 'undo': return ch().undo().run();
      case 'redo': return ch().redo().run();
      case 'bold': return ch().toggleBold().run();
      case 'italic': return ch().toggleItalic().run();
      case 'underline': return ch().toggleUnderline().run();
      case 'strike': return ch().toggleStrike().run();
      case 'inlinecode': return ch().toggleCode().run();
      case 'h2': return ch().toggleHeading({level: 2}).run();
      case 'h3': return ch().toggleHeading({level: 3}).run();
      case 'clear': return ch().unsetAllMarks().clearNodes().run();
      case 'link': return linkUI();
      case 'block': return blockMenu(anchor);
      default: { const b = blocks(ui).find(x => x.id === c); if (b) { const r = b.run(ch()); if (r) r.run(); } }
    }
  }
  bar.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
  bar.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) run(b.dataset.c, b); });

  // ---------- menus flutuantes ----------
  bubble.innerHTML = [['bold', '<b>B</b>', 'Negrito'], ['italic', '<i>I</i>', 'Itálico'], ['underline', '<u>U</u>', 'Sublinhado'], ['strike', '<s>S</s>', 'Riscado'], ['inlinecode', '&lt;/&gt;', 'Código'], ['link', '🔗 Link', 'Link'], '|', ['h2', 'H2', 'Subtítulo'], ['h3', 'H3', 'Subtítulo menor'], '|', ['clear', 'Tx', 'Limpar formatação']]
    .map(b => b === '|' ? '<span class="fe-sep"></span>' : `<button type="button" data-c="${b[0]}" title="${b[2]}" aria-label="${b[2]}">${b[1]}</button>`).join('');
  bubble.addEventListener('mousedown', e => e.preventDefault());
  bubble.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) run(b.dataset.c); });

  tbl.innerHTML = [['addRowAfter', '+ Linha'], ['addColumnAfter', '+ Coluna'], ['deleteRow', '− Linha'], ['deleteColumn', '− Coluna'], ['toggleHeaderRow', 'Cabeçalho'], ['deleteTable', 'Excluir tabela']]
    .map(([c, l]) => `<button type="button" data-t="${c}">${l}</button>`).join('');
  tbl.addEventListener('mousedown', e => e.preventDefault());
  tbl.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) editor.chain().focus()[b.dataset.t]().run(); });

  let pop = null;
  const closePop = () => { pop?.remove(); pop = null; removeEventListener('mousedown', outside, true); };
  const outside = e => { if (pop && !pop.contains(e.target)) closePop(); };
  function popover(html, anchorRect){
    closePop();
    pop = h(`<div class="fe-menu fe-pop">${html}</div>`);
    document.body.appendChild(pop);
    const r = anchorRect, w = pop.offsetWidth;
    pop.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
    pop.style.top = (r.bottom + 6 + pop.offsetHeight > innerHeight ? Math.max(8, r.top - pop.offsetHeight - 6) : r.bottom + 6) + 'px';
    setTimeout(() => addEventListener('mousedown', outside, true));
    pop.addEventListener('keydown', e => { if (e.key === 'Escape') { closePop(); editor.commands.focus(); } });
    return pop;
  }
  const selRect = () => { const {from, to} = editor.state.selection; const a = editor.view.coordsAtPos(from), b = editor.view.coordsAtPos(to); return {left: a.left, top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom)}; };

  function blockMenu(anchor){
    const list = blocks(ui);
    const p = popover(list.map((b, i) => `<button type="button" data-i="${i}"><span class="fe-ic">${ICON[b.id]}</span><span><b>${esc(b.label)}</b><small>${esc(b.hint)}</small></span></button>`).join(''), (anchor || bar).getBoundingClientRect());
    p.classList.add('fe-slash');
    p.addEventListener('mousedown', e => e.preventDefault());
    p.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; closePop(); const r = list[+b.dataset.i].run(editor.chain().focus()); if (r) r.run(); });
  }

  // link: campo com busca nos artigos e termos do próprio blog
  function linkUI(){
    const {state} = editor;
    if (state.selection.empty && !editor.isActive('link')) { o.toast?.('Selecione o texto que vai virar link.'); return; }
    if (editor.isActive('link')) editor.chain().extendMarkRange('link').run();
    const cur = editor.getAttributes('link').href || '';
    const p = popover(`<form class="fe-link"><input type="text" placeholder="Cole um link ou busque um artigo do blog" value="${esc(cur)}" aria-label="Endereço do link"><div class="fe-link-row"><button type="submit" class="fe-ok">Aplicar</button>${cur ? '<button type="button" class="fe-rm">Remover link</button>' : ''}</div><div class="fe-sugg" role="listbox"></div></form>`, selRect());
    const input = p.querySelector('input'), sugg = p.querySelector('.fe-sugg');
    const apply = url => {
      url = url.trim(); closePop();
      if (!url) return editor.chain().focus().unsetLink().run();
      if (!/^(https?:|mailto:|tel:|\/|#)/i.test(url)) url = /^[\w.-]+\.[a-z]{2,}/i.test(url) ? 'https://' + url : url;
      if (/^\s*(javascript|data|vbscript):/i.test(url)) return;
      editor.chain().focus().extendMarkRange('link').setLink({href: url}).run();
    };
    let found = [], sel = -1;
    const search = async () => {
      const q = input.value.trim();
      if (!o.searchLinks || !q || /^(https?:|\/|mailto:|tel:)/i.test(q)) { sugg.innerHTML = ''; found = []; return; }
      found = (await o.searchLinks(q)).slice(0, 6); sel = -1;
      sugg.innerHTML = found.map((f, i) => `<button type="button" data-i="${i}"><b>${esc(f.title)}</b><small>${esc(f.url)}</small></button>`).join('') || '<p class="fe-empty">Nenhum artigo com esse nome. Cole o link completo.</p>';
    };
    input.addEventListener('input', search);
    input.addEventListener('keydown', e => {
      if (!found.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length; sugg.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-selected', i === sel)); }
      if (e.key === 'Enter' && sel >= 0) { e.preventDefault(); apply(found[sel].url); }
    });
    sugg.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) apply(found[+b.dataset.i].url); });
    p.querySelector('form').addEventListener('submit', e => { e.preventDefault(); apply(input.value); });
    p.querySelector('.fe-rm')?.addEventListener('click', () => { closePop(); editor.chain().focus().extendMarkRange('link').unsetLink().run(); });
    input.focus(); input.select();
  }

  // botão "+" e "⋮⋮" ao lado do bloco (só com mouse; no celular some)
  const docEl = root.querySelector('.fe-doc');
  const placeHandle = e => {
    if (!editor.isEditable) return;
    const r = editor.view.dom.getBoundingClientRect();
    const at = editor.view.posAtCoords({left: Math.max(r.left + 30, Math.min(e.clientX, r.right - 10)), top: e.clientY});
    if (!at) return;
    const $p = editor.state.doc.resolve(at.inside >= 0 ? at.inside : at.pos);
    const pos = $p.depth >= 1 ? $p.before(1) : at.inside;
    if (pos < 0) return;
    const node = editor.state.doc.nodeAt(pos); if (!node) return;
    const dom = editor.view.nodeDOM(pos); if (!dom || dom.nodeType !== 1) return;
    hovered = {node, pos, dom};
    const br = dom.getBoundingClientRect(), rr = root.getBoundingClientRect();
    const lh = parseFloat(getComputedStyle(dom).lineHeight) || 24;
    handle.style.top = (br.top - rr.top + Math.min(br.height, lh) / 2 - 14) + 'px';
    handle.classList.add('show');
  };
  docEl.addEventListener('mousemove', placeHandle);
  root.addEventListener('mouseleave', () => handle.classList.remove('show'));
  const grip = handle.querySelector('.fe-grip');
  grip.addEventListener('dragstart', e => {
    if (!hovered) return;
    const {view} = editor;
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, hovered.pos)));
    const slice = view.state.selection.content();
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', '');
    e.dataTransfer.setDragImage(hovered.dom, 0, 0);
    view.dragging = {slice, move: true};
  });
  grip.addEventListener('click', () => { if (hovered) editor.chain().focus().setNodeSelection(hovered.pos).run(); });
  handle.querySelector('.fe-plus').addEventListener('mousedown', e => e.preventDefault());
  handle.querySelector('.fe-plus').addEventListener('click', e => {
    if (!hovered) return;
    const end = hovered.pos + hovered.node.nodeSize;
    if (hovered.node.type.name === 'paragraph' && !hovered.node.textContent) editor.chain().focus().setTextSelection(hovered.pos + 1).insertContent('/').run();
    else editor.chain().focus().insertContentAt(end, {type: 'paragraph', content: [{type: 'text', text: '/'}]}).setTextSelection(end + 2).run();
  });

  // ---------- API usada pelo painel ----------
  const api = {
    editor,
    getHTML: () => editor.isEmpty ? '' : tidy(editor.getHTML()),
    setHTML: html => editor.commands.setContent(html || '', {emitUpdate: false}),
    getText: () => editor.getText({blockSeparator: '\n\n'}),
    words: () => editor.storage.characterCount.words(),
    focus: () => editor.commands.focus(),
    insertImage, run,
    outline: () => { const out = []; editor.state.doc.descendants((n, pos) => { if (n.type.name === 'heading') out.push({level: n.attrs.level, text: n.textContent, pos}); return n.type.name !== 'heading'; }); return out; },
    scrollTo: pos => { editor.chain().focus().setTextSelection(pos + 1).scrollIntoView().run(); },
    destroy: () => { closePop(); editor.destroy(); document.querySelectorAll('.fe-slash').forEach(e => e.remove()); },
  };
  drawBar();
  root.feApi = api;
  return api;
}

window.FotonEditor = {create, youtubeId, version: '1.0'};
