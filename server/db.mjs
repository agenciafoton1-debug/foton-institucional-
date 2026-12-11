// Conexão com o Postgres, criação das tabelas e carga inicial (artigos de js/posts.js e primeiro admin).
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import {ROOT, R, loadFiles} from '../tools/pages.mjs';

const url = process.env.DATABASE_URL;
if (!url) { console.error('Falta a variável DATABASE_URL (endereço do Postgres).'); process.exit(1); }
// no Render, a conexão interna não usa SSL; a externa e a Supabase exigem
const sslFor = u => /sslmode=require|render\.com|supabase\.(co|com)/.test(u) && !/sslmode=disable/.test(u) ? {rejectUnauthorized: false} : undefined;
// o pg trata sslmode da URL por conta própria; tiramos para valer a opção acima
const clean = u => u.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, '');
export const pool = new pg.Pool({connectionString: clean(url), ssl: sslFor(url), max: 5});
export const q = (text, params) => pool.query(text, params);
export const one = async (text, params) => (await pool.query(text, params)).rows[0];

export async function migrate(){
  await q(fs.readFileSync(path.join(ROOT, 'server/schema.sql'), 'utf8'));
  // a conta principal é sempre administradora e ativa
  await q(`update users set role = 'admin', active = true where lower(email) = lower($1)`, [process.env.OWNER_EMAIL || 'gamerpro0277@gmail.com']);
  // todo usuário ganha um endereço de autor (/blog/autor/<nome>/)
  const {rows} = await q('select id, name from users where author_slug is null');
  for (const u of rows) {
    const base = String(u.name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 56) || 'autor';
    let slug = base, n = 1;
    while ((await q('select 1 from users where author_slug = $1', [slug])).rowCount) slug = `${base}-${++n}`;
    await q('update users set author_slug = $1 where id = $2', [slug, u.id]);
  }
}

// primeiro acesso: cria o admin a partir de ADMIN_EMAIL / ADMIN_PASSWORD (só se ainda não houver usuários)
export async function seedAdmin(){
  const {n} = await one('select count(*)::int n from users');
  if (n) return;
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const pass = process.env.ADMIN_PASSWORD || '';
  if (!email || pass.length < 8) { console.warn('Nenhum usuário no painel. Defina ADMIN_EMAIL e ADMIN_PASSWORD (8+ caracteres) e reinicie.'); return; }
  await q('insert into users (email, name, role, password_hash) values ($1, $2, $3, $4)', [email, process.env.ADMIN_NAME || 'Administrador', 'admin', await bcrypt.hash(pass, 12)]);
  console.log(`Admin criado: ${email}`);
}

// primeira carga: os artigos que já estão em js/posts.js entram no banco com o mesmo endereço e data
export async function seedPosts(){
  const {n} = await one('select count(*)::int n from posts');
  if (n) return;
  const {RAW_POSTS} = loadFiles();
  const list = R.prep(RAW_POSTS);
  for (const p of list) {
    const html = p.b.map(R.block).join('\n').replace(/<h2 id="[^"]*">/g, '<h2>');
    await q(`insert into posts (slug, title, excerpt, category, body_html, status, published_at, created_at, updated_at)
             values ($1, $2, $3, $4, $5, 'published', $6, $6, $6)`,
      [p.s, p.t, p.e, p.c, html, (p.iso || '2026-01-01') + 'T12:00:00-03:00']);
  }
  console.log(`${list.length} artigos importados de js/posts.js`);
}

// Mudança de banco: com MIGRATE_FROM_URL apontando para o banco antigo, copia tudo para o novo
// (só se o novo ainda não tiver usuários). Depois de conferir, apague MIGRATE_FROM_URL.
const TABLES = ['users', 'media', 'posts', 'post_revisions', 'slug_redirects', 'leads', 'lead_activities', 'audit_log', 'post_views', 'settings', 'glossary_terms', 'glossary_redirects'];
export async function copyFromOld(){
  const from = process.env.MIGRATE_FROM_URL;
  if (!from) return;
  const {n} = await one('select count(*)::int n from users');
  if (n) { console.log('MIGRATE_FROM_URL definido, mas o banco novo já tem dados: nada copiado. Pode apagar a variável.'); return; }
  const old = new pg.Client({connectionString: clean(from), ssl: sslFor(from)});
  await old.connect();
  const c = await pool.connect();
  const photos = [];
  try {
    await c.query('begin');
    for (const t of TABLES) {
      const exists = (await old.query('select to_regclass($1) r', ['public.' + t])).rows[0].r;
      if (!exists) continue;
      const cols = (await c.query(`select column_name from information_schema.columns where table_schema = 'public' and table_name = $1 order by ordinal_position`, [t])).rows.map(r => r.column_name);
      const oldCols = new Set((await old.query(`select column_name from information_schema.columns where table_schema = 'public' and table_name = $1`, [t])).rows.map(r => r.column_name));
      const use = cols.filter(x => oldCols.has(x));
      // users.photo_id aponta para media, que vem depois: grava vazio e preenche no fim
      const photo = t === 'users' && use.includes('photo_id');
      const {rows} = await old.query(`select ${use.map(x => `"${x}"`).join(', ')} from ${t} order by 1`);
      for (const r of rows) await c.query(`insert into ${t} (${use.map(x => `"${x}"`).join(', ')}) values (${use.map((x, i) => '$' + (i + 1)).join(', ')})`, use.map(x => t === 'leads' && x === 'status' && r[x] === 'descartado' ? 'perdido' : photo && x === 'photo_id' ? null : r[x])); // etapa antiga do CRM
      if (photo) photos.push(...rows.filter(r => r.photo_id).map(r => [r.id, r.photo_id]));
      if (use.includes('id')) await c.query(`select setval(pg_get_serial_sequence('${t}', 'id'), greatest((select coalesce(max(id), 0) from ${t}), 1))`);
      console.log(`migração: ${t} ${rows.length} linha(s)`);
    }
    for (const [id, ph] of photos) await c.query('update users set photo_id = $1 where id = $2', [ph, id]);
    await c.query('commit');
    console.log('Migração concluída. Confira o site e apague MIGRATE_FROM_URL no Render.');
  } catch (e) { await c.query('rollback'); console.error('Migração falhou, nada foi gravado:', e.message); throw e; }
  finally { c.release(); await old.end(); }
}
