// Conexão com o Postgres, criação das tabelas e carga inicial (primeiro admin).
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import {ROOT} from '../tools/pages.mjs';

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

// Mudança de banco: com MIGRATE_FROM_URL apontando para o banco antigo, copia tudo para o novo
// (só se o novo ainda não tiver usuários). Depois de conferir, apague MIGRATE_FROM_URL.
const TABLES = ['users', 'media', 'posts', 'post_revisions', 'slug_redirects', 'leads', 'audit_log'];
export async function copyFromOld(){
  const from = process.env.MIGRATE_FROM_URL;
  if (!from) return;
  const {n} = await one('select count(*)::int n from users');
  if (n) { console.log('MIGRATE_FROM_URL definido, mas o banco novo já tem dados: nada copiado. Pode apagar a variável.'); return; }
  const old = new pg.Client({connectionString: clean(from), ssl: sslFor(from)});
  await old.connect();
  const c = await pool.connect();
  try {
    await c.query('begin');
    for (const t of TABLES) {
      const exists = (await old.query('select to_regclass($1) r', ['public.' + t])).rows[0].r;
      if (!exists) continue;
      const cols = (await c.query(`select column_name from information_schema.columns where table_schema = 'public' and table_name = $1 order by ordinal_position`, [t])).rows.map(r => r.column_name);
      const oldCols = new Set((await old.query(`select column_name from information_schema.columns where table_schema = 'public' and table_name = $1`, [t])).rows.map(r => r.column_name));
      const use = cols.filter(x => oldCols.has(x));
      const {rows} = await old.query(`select ${use.map(x => `"${x}"`).join(', ')} from ${t} order by 1`);
      for (const r of rows) await c.query(`insert into ${t} (${use.map(x => `"${x}"`).join(', ')}) values (${use.map((x, i) => '$' + (i + 1)).join(', ')})`, use.map(x => r[x]));
      if (use.includes('id')) await c.query(`select setval(pg_get_serial_sequence('${t}', 'id'), greatest((select coalesce(max(id), 0) from ${t}), 1))`);
      console.log(`migração: ${t} ${rows.length} linha(s)`);
    }
    await c.query('commit');
    console.log('Migração concluída. Confira o site e apague MIGRATE_FROM_URL no Render.');
  } catch (e) { await c.query('rollback'); console.error('Migração falhou, nada foi gravado:', e.message); throw e; }
  finally { c.release(); await old.end(); }
}
