// Conteúdo público: monta o site em memória (sem blog: nenhum artigo vira página pública).
// Os artigos do banco só são lidos para a prévia do painel.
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

let cache = null, building = null;

export async function rebuild(){
  const CFG = config();
  const {rows} = await q(`${SELECT} where p.status = 'published' and p.published_at <= now() order by p.published_at desc, p.id desc`);
  const POSTS = R.prep(rows.map(toPost));
  const files = buildSite({CFG});
  cache = {files, CFG, POSTS, at: Date.now()};
  return cache;
}

// devolve o site atual
export async function site(){
  if (!cache) building ||= rebuild().finally(() => { building = null; });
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
