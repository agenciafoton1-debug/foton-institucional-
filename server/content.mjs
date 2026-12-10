// Conteúdo público: monta o site em memória com os artigos publicados no banco
// e refaz sozinho quando um artigo muda ou quando chega a hora de um agendado.
import sanitizeHtml from 'sanitize-html';
import {q} from './db.mjs';
import {R, loadFiles, buildSite} from '../tools/pages.mjs';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const TZ = 'America/Sao_Paulo';
// data no fuso de Brasília: {iso: '2026-12-09', label: '9 dez 2026'}
export function brDate(d){
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(new Date(d)).map(x => [x.type, x.value]));
  return {iso: `${parts.year}-${parts.month}-${parts.day}`, label: `${+parts.day} ${MESES[+parts.month - 1]} ${parts.year}`};
}

export function config(){
  const {CFG} = loadFiles();
  const c = {...CFG};
  if (process.env.SITE_URL) c.site = process.env.SITE_URL.replace(/\/$/, '');
  return c;
}

export const mediaUrl = (id, filename) => `/media/${id}/${encodeURIComponent(filename || 'imagem')}`;

// linha do banco -> objeto de artigo no formato que js/render.js entende
export function toPost(row){
  const pub = brDate(row.published_at || row.created_at), upd = brDate(row.updated_at);
  return {
    s: row.slug, t: row.title, c: row.category || 'Geral', d: pub.label, e: row.excerpt, html: row.body_html, b: [],
    img: row.cover_id ? mediaUrl(row.cover_id, row.cover_filename) : '', imgAlt: row.cover_alt || '',
    seoTitle: row.seo_title || '', seoDesc: row.seo_desc || '', autor: row.author || '',
    upd: upd.iso > pub.iso ? upd.iso : '', updLabel: upd.label,
  };
}
const SELECT = `select p.*, m.filename cover_filename from posts p left join media m on m.id = p.cover_id`;

// HTML que pode entrar no corpo de um artigo
export const cleanHtml = html => sanitizeHtml(html || '', {
  allowedTags: ['p', 'br', 'h2', 'h3', 'h4', 'b', 'strong', 'i', 'em', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'aside', 'figure', 'figcaption', 'img', 'hr', 'code', 'pre', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
  allowedAttributes: {a: ['href', 'target', 'rel'], img: ['src', 'alt', 'width', 'height', 'loading'], aside: ['class'], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan']},
  allowedClasses: {aside: ['tip']},
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: {img: ['http', 'https']},
  allowProtocolRelative: false,
  transformTags: {
    // link para fora do site abre em outra aba
    a: (tag, attribs) => { const own = (process.env.SITE_URL || '').replace(/\/$/, ''), h = attribs.href || ''; return {tagName: 'a', attribs: /^https?:/.test(h) && !(own && h.startsWith(own)) ? {...attribs, target: '_blank', rel: 'noopener'} : attribs}; },
    img: (tag, attribs) => ({tagName: 'img', attribs: {...attribs, loading: 'lazy'}}),
    div: 'p', h1: 'h2',
  },
  exclusiveFilter: f => ['p', 'h2', 'h3'].includes(f.tag) && !f.text.trim() && !f.mediaChildren?.length,
}).trim();

let cache = null, nextDue = Infinity, building = null;

export async function rebuild(){
  const CFG = config();
  const {rows} = await q(`${SELECT} where p.status = 'published' and p.published_at <= now() order by p.published_at desc, p.id desc`);
  const POSTS = R.prep(rows.map(toPost));
  const files = buildSite({CFG, POSTS, rss: true});
  // js/posts.js servido do banco: o blog (busca, filtros) e a home continuam usando window.POSTS
  files.set('js/posts.js', `/* Gerado pelo servidor a partir do banco. */\nwindow.POSTS = ${JSON.stringify(POSTS.map(({i, m, iso, ...p}) => p)).replace(/</g, '\\u003c')};\n`);
  const due = await q(`select min(published_at) t from posts where status = 'published' and published_at > now()`);
  nextDue = due.rows[0].t ? +due.rows[0].t : Infinity;
  const redirects = new Map((await q(`select r.old_slug, p.slug from slug_redirects r join posts p on p.id = r.post_id where p.status = 'published' and p.published_at <= now()`)).rows.map(r => [r.old_slug, r.slug]));
  cache = {files, CFG, POSTS, redirects, at: Date.now()};
  return cache;
}

// devolve o site atual; refaz se algum agendado já deveria ter saído
export async function site(){
  if (!cache || Date.now() >= nextDue) building ||= rebuild().finally(() => { building = null; });
  if (building) await building;
  return cache;
}
export function invalidate(){ cache = null; }

// prévia de um artigo (inclusive rascunho), sem indexação
export async function previewHtml(id){
  const row = (await q(`${SELECT} where p.id = $1`, [id])).rows[0];
  if (!row) return null;
  const s = await site();
  const p = R.prep([toPost(row)])[0];
  const files = buildSite({CFG: s.CFG, POSTS: s.POSTS});
  return files.articlePage(p, {noindex: true, related: [p, ...s.POSTS.filter(x => x.s !== p.s)]});
}
