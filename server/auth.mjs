// Login do painel: senha com bcrypt, sessão em cookie HttpOnly guardada no banco (só o hash do token).
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import {q, one} from './db.mjs';

const COOKIE = 'foton_sess';
const DAYS = 14;
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const prod = process.env.NODE_ENV === 'production';
const DUMMY = bcrypt.hashSync('senha-que-nao-existe', 12);

export function readCookie(req, name){
  const m = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : '';
}
function setCookie(res, value, maxAge){
  res.append('Set-Cookie', `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${prod ? '; Secure' : ''}`);
}

// limite simples de tentativas, em memória (um servidor só)
const hits = new Map();
export function rateLimit(key, max, windowMs){
  const now = Date.now(), h = hits.get(key);
  if (!h || now > h.reset) { hits.set(key, {n: 1, reset: now + windowMs}); return true; }
  h.n++;
  return h.n <= max;
}
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (now > h.reset) hits.delete(k); }, 60_000).unref();

export async function login(req, res){
  const email = String(req.body?.email || '').trim().toLowerCase(), pass = String(req.body?.password || '');
  if (!rateLimit('login:' + req.ip, 10, 15 * 60_000) || !rateLimit('login:' + email, 10, 15 * 60_000))
    return res.status(429).json({error: 'Muitas tentativas. Espere 15 minutos e tente de novo.'});
  const u = await one('select * from users where email = $1 and active', [email]);
  // compara mesmo sem usuário, para não revelar quais e-mails existem
  const ok = await bcrypt.compare(pass, u?.password_hash || DUMMY);
  if (!u || !ok) return res.status(401).json({error: 'E-mail ou senha incorretos.'});
  const token = crypto.randomBytes(32).toString('base64url');
  await q(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + interval '${DAYS} days')`, [sha(token), u.id]);
  await q('update users set last_login_at = now() where id = $1', [u.id]);
  await q('delete from sessions where expires_at < now()');
  setCookie(res, token, DAYS * 86400);
  res.json({user: publicUser(u)});
}

export async function logout(req, res){
  const t = readCookie(req, COOKIE);
  if (t) await q('delete from sessions where token_hash = $1', [sha(t)]);
  setCookie(res, '', 0);
  res.json({ok: true});
}

// conta principal: sempre administradora, não pode ser excluída, desativada nem rebaixada
export const OWNER_EMAIL = (process.env.OWNER_EMAIL || 'gamerpro0277@gmail.com').trim().toLowerCase();
export const isOwner = u => !!u && String(u.email).toLowerCase() === OWNER_EMAIL;
export const publicUser = u => ({id: u.id, email: u.email, name: u.name, role: u.role, owner: isOwner(u)});

// carrega o usuário da sessão em req.user
export async function session(req, res, next){
  const t = readCookie(req, COOKIE);
  if (t) {
    const u = await one(`select u.* from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now() and u.active`, [sha(t)]);
    if (u) req.user = u;
  }
  next();
}
export const requireUser = (req, res, next) => req.user ? next() : res.status(401).json({error: 'Faça login.'});
export const requireAdmin = (req, res, next) => req.user?.role === 'admin' ? next() : res.status(403).json({error: 'Só administradores podem fazer isso.'});

export async function changePassword(req, res){
  const {current, next: nova} = req.body || {};
  if (!(await bcrypt.compare(String(current || ''), req.user.password_hash))) return res.status(400).json({error: 'Senha atual incorreta.'});
  if (String(nova || '').length < 8) return res.status(400).json({error: 'A nova senha precisa de pelo menos 8 caracteres.'});
  await q('update users set password_hash = $1 where id = $2', [await bcrypt.hash(nova, 12), req.user.id]);
  // encerra as outras sessões
  await q('delete from sessions where user_id = $1 and token_hash <> $2', [req.user.id, sha(readCookie(req, COOKIE))]);
  res.json({ok: true});
}

export const hashPassword = p => bcrypt.hash(p, 12);
export const killSessions = id => q('delete from sessions where user_id = $1', [id]);
