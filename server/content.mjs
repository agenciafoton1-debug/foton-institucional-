// Conteúdo público: monta o site em memória com os artigos publicados no banco
// e refaz sozinho quando um artigo muda ou quando chega a hora de um agendado.
import sanitizeHtml from 'sanitize-html';
import {q} from './db.mjs';
import {R, loadFiles, buildSite} from '../tools/pages.mjs';
import {publishedGlossary} from './glossary.mjs';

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

// perfil público de autor (linha de users)
export function toAuthor(u){
  if (!u || !u.author_slug) return null;
  return {id: u.id, slug: u.author_slug, name: u.name, job: u.job_title || '', bio: u.bio || '', photo: u.photo_id ? mediaUrl(u.photo_id, u.photo_filename) : '', linkedin: u.linkedin || '', instagram: u.instagram || ''};
}
const AUTHORS_SQL = `select u.*, m.filename photo_filename from users u left join media m on m.id = u.photo_id where u.author_slug is not null`;

// linha do banco -> objeto de artigo no formato que js/render.js entende
export function toPost(row, authors){
  const pub = brDate(row.published_at || row.created_at), upd = brDate(row.updated_at);
  return {
    s: row.slug, t: row.title, c: row.category || 'Geral', d: pub.label, e: row.excerpt, html: row.body_html, b: [],
    img: row.cover_id ? mediaUrl(row.cover_id, row.cover_filename) : '', imgAlt: row.cover_alt || '',
    seoTitle: row.seo_title || '', seoDesc: row.seo_desc || '', autor: row.author || '',
    author: authors && row.author_id ? authors.get(row.author_id) || null : null,
    coverId: row.cover_id || null, iso_full: row.published_at ? new Date(row.published_at).toISOString() : '', upd_full: row.updated_at ? new Date(row.updated_at).toISOString() : '',
    upd: upd.iso > pub.iso ? upd.iso : '', updLabel: upd.label,
  };
}
const SELECT = `select p.*, m.filename cover_filename from posts p left join media m on m.id = p.cover_id`;

// HTML que pode entrar no corpo de um artigo
export const cleanHtml = html => sanitizeHtml(html || '', {
  allowedTags: ['p', 'br', 'h2', 'h3', 'h4', 'b', 'strong', 'i', 'em', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'aside', 'figure', 'figcaption', 'img', 'hr', 'code', 'pre', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'details', 'summary', 'iframe'],
  allowedAttributes: {a: ['href', 'target', 'rel'], iframe: ['src', 'title', 'loading', 'allow', 'allowfullscreen'], figure: ['class'], img: ['src', 'alt', 'width', 'height', 'loading'], aside: ['class'], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan']},
  allowedClasses: {aside: ['tip'], figure: ['video']},
  // vídeo só do YouTube (versão sem cookies)
  allowedIframeHostnames: ['www.youtube-nocookie.com', 'www.youtube.com'],
  allowedSchemesByTag: {img: ['http', 'https'], iframe: ['https']},
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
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

// configurações do painel (Analytics, Search Console)
export async function settings(){
  return Object.fromEntries((await q('select key, value from settings')).rows.map(r => [r.key, r.value]));
}
export async function loadAuthors(){
  return new Map((await q(AUTHORS_SQL)).rows.map(u => [u.id, toAuthor(u)]));
}

export async function rebuild(){
  const CFG = config();
  const st = await settings();
  CFG.ga4 = st.ga4_id || ''; CFG.gsc = st.gsc_verification || '';
  const authors = await loadAuthors();
  const {rows} = await q(`${SELECT} where p.status = 'published' and p.published_at <= now() order by p.published_at desc, p.id desc`);
  const POSTS = R.prep(rows.map(r => toPost(r, authors)));
  // mais lidos nos últimos 30 dias (refaz de hora em hora)
  const pop = (await q(`select p.slug, sum(v.views)::int n from post_views v join posts p on p.id = v.post_id where v.day > current_date - 30 and p.status = 'published' and p.published_at <= now() group by p.slug order by n desc limit 5`)).rows;
  const POPULAR = pop.map(r => POSTS.find(p => p.s === r.slug)).filter(Boolean);
  const GL = await publishedGlossary(authors);
  const files = buildSite({CFG, POSTS, rss: true, coverShare: true, AUTHORS: [...authors.values()].filter(Boolean), POPULAR, TERMS: GL.TERMS});
  // js/posts.js servido do banco: o blog (busca, filtros) e a home continuam usando window.POSTS
  files.set('js/posts.js', `/* Gerado pelo servidor a partir do banco. */\nwindow.POSTS = ${JSON.stringify(POSTS.map(({i, m, iso, ...p}) => p)).replace(/</g, '\\u003c')};\n`);
  const due = await q(`select min(published_at) t from posts where status = 'published' and published_at > now()`);
  nextDue = Math.min(due.rows[0].t ? +due.rows[0].t : Infinity, Date.now() + 3600_000);
  const redirects = new Map((await q(`select r.old_slug, p.slug from slug_redirects r join posts p on p.id = r.post_id where p.status = 'published' and p.published_at <= now()`)).rows.map(r => [r.old_slug, r.slug]));
  const ids = new Map(rows.map(r => [r.slug, r.id]));
  cache = {files, CFG, POSTS, POPULAR, redirects, glossaryRedirects: GL.redirects, TERMS: GL.TERMS, ids, authors, at: Date.now()};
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
  const p = R.prep([toPost(row, await loadAuthors())])[0];
  const files = buildSite({CFG: s.CFG, POSTS: s.POSTS});
  return files.articlePage(p, {noindex: true, related: [p, ...s.POSTS.filter(x => x.s !== p.s)]});
}

// conta uma visita (um por pedido de página de artigo; robôs ficam de fora)
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|linkedin|embedly|monitor|curl|wget|headless|lighthouse/i;
export function countView(req, postId){
  if (!postId || BOT.test(req.get('user-agent') || '') || req.get('purpose') === 'prefetch' || req.get('sec-purpose')) return;
  q(`insert into post_views (post_id, day, views) values ($1, (now() at time zone 'America/Sao_Paulo')::date, 1)
     on conflict (post_id, day) do update set views = post_views.views + 1`, [postId]).catch(() => {});
}
