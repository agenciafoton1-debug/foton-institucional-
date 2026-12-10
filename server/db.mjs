// Conexão com o Postgres, criação das tabelas e carga inicial (artigos de js/posts.js e primeiro admin).
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import {ROOT, R, loadFiles} from '../tools/pages.mjs';

const url = process.env.DATABASE_URL;
if (!url) { console.error('Falta a variável DATABASE_URL (endereço do Postgres).'); process.exit(1); }
// no Render, a conexão interna não usa SSL; a externa exige
const ssl = /sslmode=require|render\.com/.test(url) && !/sslmode=disable/.test(url) ? {rejectUnauthorized: false} : undefined;
export const pool = new pg.Pool({connectionString: url, ssl, max: 8});
export const q = (text, params) => pool.query(text, params);
export const one = async (text, params) => (await pool.query(text, params)).rows[0];

export async function migrate(){
  await q(fs.readFileSync(path.join(ROOT, 'server/schema.sql'), 'utf8'));
}

// primeiro acesso: cria o admin a partir de ADMIN_EMAIL / ADMIN_PASSWORD (só se ainda não houver usuários)
export async function seedAdmin(){
  const {n} = await one('select count(*)::int n from users');
  if (n) return;
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const pass = process.env.ADMIN_PASSWORD || '';
  if (!email || pass.length < 10) { console.warn('Nenhum usuário no painel. Defina ADMIN_EMAIL e ADMIN_PASSWORD (10+ caracteres) e reinicie.'); return; }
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
