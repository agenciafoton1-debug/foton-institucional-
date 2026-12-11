// Glossário no banco: tabela, carga inicial (js/glossario.js) e API do painel (/api/admin/glossario).
// As páginas públicas são geradas por tools/glossary.mjs. Plano em docs/09-GLOSSARIO.md.
import express from 'express';
import {q, one, pool} from './db.mjs';
import {requireUser} from './auth.mjs';
import {cleanHtml, invalidate, brDate} from './content.mjs';
import {R, loadFiles} from '../tools/pages.mjs';
import {prepTerms, TOPICS} from '../tools/glossary.mjs';

export async function migrateGlossary(){
  await q(`
    create table if not exists glossary_terms (
      id            serial primary key,
      slug          text not null unique,
      term          text not null,
      full_name     text not null default '',
      short_def     text not null default '',
      body_html     text not null default '',
      aliases       text[] not null default '{}',
      category      text not null default '',
      related_terms text[] not null default '{}',
      related_posts text[] not null default '{}',
      author        text not null default '',
      seo_title     text not null default '',
      seo_desc      text not null default '',
      status        text not null default 'draft' check (status in ('draft', 'published')),
      published_at  timestamptz,
      created_by    int references users(id) on delete set null,
      updated_by    int references users(id) on delete set null,
      created_at    timestamptz not null default now(),
      updated_at    timestamptz not null default now()
    );
    create index if not exists glossary_terms_status on glossary_terms(status);
    -- autor = usuário do painel (mesmo modelo dos artigos: página em /blog/autor/<slug>/)
    alter table glossary_terms add column if not exists author_id int references users(id) on delete set null;
    -- endereço antigo -> termo (quando o slug muda, o link velho continua funcionando)
    create table if not exists glossary_redirects (
      old_slug text primary key,
      term_id  int not null references glossary_terms(id) on delete cascade
    );`);
}

// primeira carga: os termos de js/glossario.js entram publicados
export async function seedGlossary(){
  const {n} = await one('select count(*)::int n from glossary_terms');
  if (n) return;
  const list = prepTerms(loadFiles().RAW_GLOSSARY);
  for (const t of list)
    await q(`insert into glossary_terms (slug, term, full_name, short_def, body_html, aliases, category, related_terms, related_posts, status, published_at)
             values ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'published', now())`, [t.s, t.t, t.n, t.d, t.html.trim(), t.a, t.c, t.r, t.p]);
  if (list.length) console.log(`${list.length} termos do glossário importados de js/glossario.js`);
}

// linha do banco -> termo no formato de tools/glossary.mjs
const toTerm = (r, authors) => {
  const au = authors && r.author_id ? authors.get(r.author_id) : null;
  const pub = brDate(r.published_at || r.created_at), upd = brDate(r.updated_at);
  return {s: r.slug, t: r.term, n: r.full_name, d: r.short_def, c: r.category, a: r.aliases, r: r.related_terms, p: r.related_posts, html: r.body_html,
    autor: au ? au.name : r.author, author: au ? {id: au.id, name: au.name, slug: au.slug} : null, seoTitle: r.seo_title, seoDesc: r.seo_desc, iso: pub.iso, upd: upd.iso > pub.iso ? upd.iso : '', updLabel: upd.iso > pub.iso ? upd.label : pub.label};
};
// termos publicados e endereços antigos, para content.mjs montar o site
export async function publishedGlossary(authors){
  const {rows} = await q(`select * from glossary_terms where status = 'published' and published_at <= now()`);
  const redirects = new Map((await q(`select r.old_slug, t.slug from glossary_redirects r join glossary_terms t on t.id = r.term_id where t.status = 'published'`)).rows.map(r => [r.old_slug, r.slug]));
  return {TERMS: prepTerms(rows.map(r => toTerm(r, authors))), redirects};
}

// ---------- API do painel ----------
export const glossaryApi = express.Router();
glossaryApi.use(requireUser);
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const list = (v, n, each) => (Array.isArray(v) ? v : String(v || '').split(',')).map(x => clip(x, each)).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).slice(0, n);
const log = (req, action, target = '') => q('insert into audit_log (user_id, action, target) values ($1, $2, $3)', [req.user.id, action, String(target)]).catch(() => {});
const SEL = `select g.*, u.name updated_by_name, a.name author_name from glossary_terms g left join users u on u.id = g.updated_by left join users a on a.id = g.author_id`;
const out = r => ({...r, state: r.status === 'published' ? 'publicado' : 'rascunho'});
const COLS = ['slug', 'term', 'full_name', 'short_def', 'body_html', 'aliases', 'category', 'related_terms', 'related_posts', 'author', 'author_id', 'seo_title', 'seo_desc', 'status', 'published_at'];

function readTerm(b, old = {}, user){
  const term = clip(b.term, 80);
  const slug = R.slugify(clip(b.slug, 100) || old.slug || term).slice(0, 80);
  const status = b.status === 'published' ? 'published' : 'draft';
  return {
    term, slug, status, published_at: status === 'published' ? (old.status === 'published' && old.published_at ? old.published_at : new Date()) : old.published_at || null,
    full_name: clip(b.full_name, 120), short_def: clip(b.short_def, 400), body_html: cleanHtml(b.body_html),
    aliases: list(b.aliases, 15, 60), category: clip(b.category, 60),
    related_terms: list(b.related_terms, 12, 80).filter(s => s !== slug), related_posts: list(b.related_posts, 6, 120),
    author: '',
    // admin escolhe o autor; editor assina o que cria
    author_id: user && user.role === 'admin' ? (b.author_id === '' || b.author_id === null ? null : Number(b.author_id) || old.author_id || null) : old.author_id || (user ? user.id : null),
    seo_title: clip(b.seo_title, 120), seo_desc: clip(b.seo_desc, 300),
  };
}
function validate(t){
  if (!t.term) return 'Escreva o termo.';
  if (!t.slug) return 'O endereço (slug) ficou vazio.';
  if (t.status === 'published') {
    if (t.short_def.length < 40) return 'Para publicar, escreva a definição curta (uma ou duas frases).';
    if (R.strip(t.body_html).trim().length < 120) return 'A explicação está curta demais para publicar.';
  }
  return '';
}

glossaryApi.get('/', wrap(async (req, res) => {
  const {rows} = await q(`${SEL} order by lower(g.term)`);
  res.json({terms: rows.map(r => { const o = out(r); delete o.body_html; return o; }), topics: TOPICS});
}));
// opções para os campos de relacionados
glossaryApi.get('/options', wrap(async (req, res) => {
  const terms = (await q('select slug, term, status from glossary_terms order by lower(term)')).rows;
  const posts = (await q(`select slug, title, status from posts order by coalesce(published_at, updated_at) desc`)).rows;
  res.json({terms, posts, topics: TOPICS});
}));
glossaryApi.get('/:id', wrap(async (req, res) => {
  const r = await one(`${SEL} where g.id = $1`, [Number(req.params.id) || 0]);
  r ? res.json({term: out(r)}) : res.status(404).json({error: 'Termo não encontrado.'});
}));

glossaryApi.post('/', wrap(async (req, res) => {
  const t = readTerm(req.body, {}, req.user);
  const err = validate(t); if (err) return res.status(400).json({error: err});
  if (await one('select 1 from glossary_terms where slug = $1', [t.slug])) return res.status(409).json({error: `Já existe um termo com o endereço /glossario/${t.slug}/.`});
  const r = await one(`insert into glossary_terms (${COLS.join(', ')}, created_by, updated_by) values (${COLS.map((c, i) => '$' + (i + 1)).join(', ')}, $${COLS.length + 1}, $${COLS.length + 1}) returning id`, [...COLS.map(c => t[c]), req.user.id]);
  await log(req, 'glossary.create', t.slug); invalidate();
  res.status(201).json({term: out(await one(`${SEL} where g.id = $1`, [r.id]))});
}));

glossaryApi.put('/:id', wrap(async (req, res) => {
  const id = Number(req.params.id) || 0;
  const client = await pool.connect();
  try {
    await client.query('begin');
    const old = (await client.query('select * from glossary_terms where id = $1 for update', [id])).rows[0];
    if (!old) { await client.query('rollback'); return res.status(404).json({error: 'Termo não encontrado.'}); }
    if (req.body.updated_at && +new Date(req.body.updated_at) !== +old.updated_at) { await client.query('rollback'); return res.status(409).json({error: 'Alguém salvou este termo enquanto você editava. Recarregue a página para ver a versão nova.', conflict: true}); }
    const t = readTerm(req.body, old, req.user);
    const err = validate(t); if (err) { await client.query('rollback'); return res.status(400).json({error: err}); }
    if (t.slug !== old.slug) {
      if ((await client.query('select 1 from glossary_terms where slug = $1 and id <> $2', [t.slug, id])).rowCount) { await client.query('rollback'); return res.status(409).json({error: `Já existe um termo com o endereço /glossario/${t.slug}/.`}); }
      if (old.status === 'published') await client.query('insert into glossary_redirects (old_slug, term_id) values ($1, $2) on conflict (old_slug) do update set term_id = excluded.term_id', [old.slug, id]);
      await client.query('delete from glossary_redirects where old_slug = $1', [t.slug]);
      // os outros termos que apontavam para o endereço antigo passam a apontar para o novo
      await client.query('update glossary_terms set related_terms = array_replace(related_terms, $1, $2) where $1 = any(related_terms)', [old.slug, t.slug]);
    }
    await client.query(`update glossary_terms set ${COLS.map((c, i) => `${c} = $${i + 1}`).join(', ')}, updated_by = $${COLS.length + 1}, updated_at = now() where id = $${COLS.length + 2}`, [...COLS.map(c => t[c]), req.user.id, id]);
    await client.query('commit');
  } catch (e) { await client.query('rollback').catch(() => {}); throw e; } finally { client.release(); }
  await log(req, 'glossary.update', id); invalidate();
  res.json({term: out(await one(`${SEL} where g.id = $1`, [id]))});
}));

glossaryApi.delete('/:id', wrap(async (req, res) => {
  const r = await one('delete from glossary_terms where id = $1 returning slug', [Number(req.params.id) || 0]);
  if (r) await q('update glossary_terms set related_terms = array_remove(related_terms, $1)', [r.slug]);
  await log(req, 'glossary.delete', r?.slug); invalidate();
  res.json({ok: true});
}));
