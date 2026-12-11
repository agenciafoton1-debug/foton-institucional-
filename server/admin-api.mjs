// API do painel: artigos, imagens, usuários e resumo. Tudo exige login.
import express from 'express';
import multer from 'multer';
import sharp from 'sharp';
import bcrypt from 'bcryptjs';
import {q, one, pool} from './db.mjs';
import {requireUser, requireAdmin, publicUser, hashPassword, killSessions, changePassword, isOwner} from './auth.mjs';
import {cleanHtml, invalidate, mediaUrl, previewHtml, site, toPost, loadAuthors} from './content.mjs';
import {sendMail, recipients, provider, mailReady} from './mail.mjs';
import {leadEmail, listLeads, updateLead, deleteLead, exportLeads, getLeadFull, createLeadManual, addLeadActivity, deleteActivity, crmSummary} from './leads.mjs';
import {R, buildSite} from '../tools/pages.mjs';

export const api = express.Router();
api.use(requireUser);
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const log = (req, action, target = '') => q('insert into audit_log (user_id, action, target) values ($1, $2, $3)', [req.user.id, action, String(target)]).catch(() => {});
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ---------- perfil de autor ----------
const urlOk = u => !u || /^https:\/\/[^\s"<>]+$/.test(u);
async function uniqueSlug(base, id){
  let slug = R.slugify(base || 'autor').slice(0, 60) || 'autor', n = 1;
  while (await one('select 1 from users where author_slug = $1 and id <> $2', [slug, id || 0])) slug = `${R.slugify(base).slice(0, 56)}-${++n}`;
  return slug;
}
// grava foto, cargo, bio e redes de um usuário (vale para Minha conta e para Usuários)
async function saveProfile(id, b){
  const f = {job_title: clip(b.job_title, 80), bio: clip(b.bio, 600), linkedin: clip(b.linkedin, 200), instagram: clip(b.instagram, 200)};
  if (!urlOk(f.linkedin) || !urlOk(f.instagram)) return 'Use o endereço completo das redes, começando com https://';
  const photo = b.photo_id ? Number(b.photo_id) || null : null;
  const u = await one('select name, author_slug from users where id = $1', [id]);
  const slug = await uniqueSlug(clip(b.author_slug, 60) || u.author_slug || u.name, id);
  await q('update users set job_title = $1, bio = $2, linkedin = $3, instagram = $4, photo_id = $5, author_slug = $6 where id = $7', [f.job_title, f.bio, f.linkedin, f.instagram, photo, slug, id]);
  invalidate();
  return '';
}
const PROFILE_SEL = `select u.id, u.email, u.name, u.role, u.active, u.created_at, u.last_login_at, u.author_slug, u.job_title, u.bio, u.photo_id, u.linkedin, u.instagram, m.filename photo_filename,
  (select count(*)::int from posts p where p.author_id = u.id and p.status = 'published') posts from users u left join media m on m.id = u.photo_id`;
const profileOut = u => ({...u, owner: isOwner(u), photo_url: u.photo_id ? mediaUrl(u.photo_id, u.photo_filename) : ''});

// ---------- conta ----------
api.get('/me', (req, res) => res.json({user: publicUser(req.user)}));
api.get('/me/author', wrap(async (req, res) => res.json({profile: profileOut(await one(`${PROFILE_SEL} where u.id = $1`, [req.user.id]))})));
api.put('/me/author', wrap(async (req, res) => {
  const err = await saveProfile(req.user.id, req.body || {}); if (err) return res.status(400).json({error: err});
  res.json({profile: profileOut(await one(`${PROFILE_SEL} where u.id = $1`, [req.user.id]))});
}));
// lista de autores para o editor de artigos
api.get('/authors', wrap(async (req, res) => {
  res.json({authors: (await q('select id, name, author_slug from users where active order by name')).rows});
}));
api.post('/me/password', wrap(changePassword));
// trocar o próprio nome e e-mail de login (pede a senha atual)
api.post('/me/profile', wrap(async (req, res) => {
  const name = clip(req.body.name, 80), email = clip(req.body.email, 200).toLowerCase();
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(400).json({error: 'Preencha nome e um e-mail válido.'});
  if (!(await bcrypt.compare(String(req.body.current || ''), req.user.password_hash))) return res.status(400).json({error: 'Senha atual incorreta.'});
  if (isOwner(req.user) && email !== req.user.email.toLowerCase()) return res.status(400).json({error: 'O e-mail da conta principal é fixo e não pode ser trocado.'});
  if (await one('select 1 from users where email = $1 and id <> $2', [email, req.user.id])) return res.status(409).json({error: 'Esse e-mail já é de outro usuário.'});
  const u = await one('update users set name = $1, email = $2 where id = $3 returning *', [name, email, req.user.id]);
  await log(req, 'user.profile', email); invalidate();
  res.json({user: publicUser(u)});
}));

// ---------- resumo ----------
api.get('/stats', wrap(async (req, res) => {
  const p = await one(`select count(*) filter (where status = 'published' and published_at <= now())::int publicados,
    count(*) filter (where status = 'published' and published_at > now())::int agendados,
    count(*) filter (where status = 'draft')::int rascunhos from posts`);
  const l = await one(`select count(*) filter (where status = 'novo')::int novos, count(*) filter (where created_at > now() - interval '30 days')::int mes, count(*)::int total from leads`);
  const recent = (await q(`select id, name, subject, source, created_at, status from leads order by created_at desc limit 5`)).rows;
  res.json({posts: p, leads: l, recent, crm: await crmSummary()});
}));

// ---------- artigos ----------
const postOut = r => ({
  id: r.id, slug: r.slug, title: r.title, excerpt: r.excerpt, category: r.category, body_html: r.body_html,
  cover_id: r.cover_id, cover_url: r.cover_id ? mediaUrl(r.cover_id, r.cover_filename) : '', cover_alt: r.cover_alt,
  seo_title: r.seo_title, seo_desc: r.seo_desc, seo_kw: r.seo_kw || '', author: r.author, author_id: r.author_id, author_name: r.author_name || '', status: r.status, published_at: r.published_at,
  created_at: r.created_at, updated_at: r.updated_at, updated_by_name: r.updated_by_name,
  state: r.status === 'draft' ? 'rascunho' : new Date(r.published_at) > new Date() ? 'agendado' : 'publicado',
});
const SEL = `select p.*, m.filename cover_filename, u.name updated_by_name, a.name author_name from posts p left join media m on m.id = p.cover_id left join users u on u.id = p.updated_by left join users a on a.id = p.author_id`;
// o artigo fica vinculado ao autor: editor só mexe nos próprios; admin mexe em todos
const canEdit = (user, post) => user.role === 'admin' || post.author_id === user.id || (!post.author_id && post.created_by === user.id);

api.get('/posts', wrap(async (req, res) => {
  const {rows} = await q(`${SEL} order by coalesce(p.published_at, p.updated_at) desc, p.id desc`);
  res.json({posts: rows.map(r => { const o = postOut(r); delete o.body_html; return o; })});
}));
api.get('/posts/:id', wrap(async (req, res) => {
  const r = await one(`${SEL} where p.id = $1`, [req.params.id]);
  r ? res.json({post: postOut(r)}) : res.status(404).json({error: 'Artigo não encontrado.'});
}));
api.get('/categories', wrap(async (req, res) => {
  res.json({categories: (await q(`select category, count(*)::int n from posts where category <> '' group by category order by n desc, category`)).rows});
}));

function readPost(b, old = {}, user){
  const title = clip(b.title ?? old.title, 200);
  const slug = R.slugify(clip(b.slug, 120) || old.slug || title).slice(0, 100);
  const status = b.status === 'published' ? 'published' : 'draft';
  let published_at = b.published_at ? new Date(b.published_at) : null;
  if (published_at && isNaN(published_at)) published_at = null;
  if (status === 'published' && !published_at) published_at = old.status === 'published' && old.published_at ? old.published_at : new Date();
  return {
    title, slug, status, published_at,
    excerpt: clip(b.excerpt, 400), category: clip(b.category, 60), body_html: cleanHtml(b.body_html),
    cover_id: b.cover_id ? Number(b.cover_id) || null : null, cover_alt: clip(b.cover_alt, 200),
    seo_title: clip(b.seo_title, 120), seo_desc: clip(b.seo_desc, 300), seo_kw: clip(b.seo_kw, 80), author: '',
    // autor: o admin escolhe; o editor fica sempre como autor do que escreve
    author_id: user && user.role === 'admin' ? (b.author_id === '' || b.author_id === null ? null : Number(b.author_id) || old.author_id || user.id) : old.author_id || (user ? user.id : null),
  };
}
function validate(p){
  if (!p.title) return 'Dê um título ao artigo.';
  if (!p.slug) return 'O endereço (slug) ficou vazio.';
  if (p.status === 'published') {
    if (!p.excerpt) return 'Para publicar, escreva o resumo (aparece no card e no Google).';
    if (!p.category) return 'Para publicar, escolha uma categoria.';
    if (R.strip(p.body_html).trim().length < 80) return 'O texto está curto demais para publicar.';
  }
  return '';
}
const COLS = ['slug', 'title', 'excerpt', 'category', 'body_html', 'cover_id', 'cover_alt', 'seo_title', 'seo_desc', 'seo_kw', 'author', 'author_id', 'status', 'published_at'];

api.post('/posts', wrap(async (req, res) => {
  const p = readPost(req.body, {}, req.user);
  const err = validate(p); if (err) return res.status(400).json({error: err});
  if (await one('select 1 from posts where slug = $1', [p.slug])) return res.status(409).json({error: `Já existe um artigo com o endereço /blog/${p.slug}/.`});
  const r = await one(`insert into posts (${COLS.join(', ')}, created_by, updated_by) values (${COLS.map((c, i) => '$' + (i + 1)).join(', ')}, $${COLS.length + 1}, $${COLS.length + 1}) returning id`, [...COLS.map(c => p[c]), req.user.id]);
  await log(req, 'post.create', r.id); invalidate();
  res.status(201).json({post: postOut(await one(`${SEL} where p.id = $1`, [r.id]))});
}));

api.put('/posts/:id', wrap(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const old = (await client.query('select * from posts where id = $1 for update', [req.params.id])).rows[0];
    if (!old) { await client.query('rollback'); return res.status(404).json({error: 'Artigo não encontrado.'}); }
    if (!canEdit(req.user, old)) { await client.query('rollback'); return res.status(403).json({error: 'Este artigo é de outro autor. Só ele ou um administrador pode editar.'}); }
    // trava simples contra duas pessoas editando ao mesmo tempo
    if (req.body.updated_at && +new Date(req.body.updated_at) !== +old.updated_at) { await client.query('rollback'); return res.status(409).json({error: 'Alguém salvou este artigo enquanto você editava. Recarregue a página para ver a versão nova. O seu texto continua guardado neste navegador para recuperar.', conflict: true}); }
    const p = readPost(req.body, old, req.user);
    const err = validate(p); if (err) { await client.query('rollback'); return res.status(400).json({error: err}); }
    if (p.slug !== old.slug) {
      if ((await client.query('select 1 from posts where slug = $1 and id <> $2', [p.slug, old.id])).rowCount) { await client.query('rollback'); return res.status(409).json({error: `Já existe um artigo com o endereço /blog/${p.slug}/.`}); }
      // o endereço antigo continua levando para o artigo
      if (old.status === 'published') await client.query('insert into slug_redirects (old_slug, post_id) values ($1, $2) on conflict (old_slug) do update set post_id = excluded.post_id', [old.slug, old.id]);
      await client.query('delete from slug_redirects where old_slug = $1', [p.slug]);
    }
    // salvamento automático do editor não enche o histórico: guarda versão no máximo a cada 10 min
    const lastRev = req.body.autosave ? (await client.query("select 1 from post_revisions where post_id = $1 and saved_at > now() - interval '10 minutes' limit 1", [old.id])).rowCount : 0;
    if (!lastRev) await client.query('insert into post_revisions (post_id, data, saved_by) values ($1, $2, $3)', [old.id, Object.fromEntries(COLS.map(c => [c, old[c]])), req.user.id]);
    await client.query(`update posts set ${COLS.map((c, i) => `${c} = $${i + 1}`).join(', ')}, updated_by = $${COLS.length + 1}, updated_at = now() where id = $${COLS.length + 2}`, [...COLS.map(c => p[c]), req.user.id, old.id]);
    // guarda no máximo 30 versões por artigo
    await client.query('delete from post_revisions where post_id = $1 and id not in (select id from post_revisions where post_id = $1 order by saved_at desc limit 30)', [old.id]);
    await client.query('commit');
  } catch (e) { await client.query('rollback').catch(() => {}); throw e; } finally { client.release(); }
  await log(req, 'post.update', req.params.id); invalidate();
  res.json({post: postOut(await one(`${SEL} where p.id = $1`, [req.params.id]))});
}));

api.delete('/posts/:id', wrap(async (req, res) => {
  const old = await one('select * from posts where id = $1', [req.params.id]);
  if (old && !canEdit(req.user, old)) return res.status(403).json({error: 'Este artigo é de outro autor. Só ele ou um administrador pode excluir.'});
  const r = await one('delete from posts where id = $1 returning slug', [req.params.id]);
  await log(req, 'post.delete', r?.slug); invalidate();
  res.json({ok: true});
}));

api.get('/posts/:id/revisions', wrap(async (req, res) => {
  const {rows} = await q(`select r.id, r.saved_at, u.name saved_by, r.data->>'title' title, r.data->>'status' status from post_revisions r left join users u on u.id = r.saved_by where r.post_id = $1 order by r.saved_at desc`, [req.params.id]);
  res.json({revisions: rows});
}));
api.get('/revisions/:id', wrap(async (req, res) => {
  const r = await one('select * from post_revisions where id = $1', [req.params.id]);
  r ? res.json({revision: r}) : res.status(404).json({error: 'Versão não encontrada.'});
}));

// prévia de um texto ainda não salvo (o editor manda o conteúdo atual)
api.post('/preview', wrap(async (req, res) => {
  const p = readPost({...req.body, status: 'draft'}, req.body.id ? (await one('select * from posts where id = $1', [req.body.id])) || {} : {}, req.user);
  const s = await site();
  const cover = p.cover_id ? await one('select filename from media where id = $1', [p.cover_id]) : null;
  const post = R.prep([toPost({...p, slug: p.slug || 'previa', title: p.title || 'Sem título', published_at: p.published_at || new Date(), updated_at: new Date(), cover_filename: cover?.filename}, await loadAuthors())])[0];
  const html = buildSite({CFG: s.CFG, POSTS: s.POSTS}).articlePage(post, {noindex: true, related: [post, ...s.POSTS.filter(x => x.s !== post.s)]});
  res.set('Cache-Control', 'no-store').type('html').send(html.replace(/<base href="[^"]*">/, `<base href="${req.protocol}://${req.get('host')}/">`));
}));
api.get('/posts/:id/preview', wrap(async (req, res) => {
  const html = await previewHtml(req.params.id);
  html ? res.set('Cache-Control', 'no-store').type('html').send(html.replace(/<base href="[^"]*">/, `<base href="${req.protocol}://${req.get('host')}/">`)) : res.status(404).send('Artigo não encontrado.');
}));

// ---------- imagens ----------
const upload = multer({storage: multer.memoryStorage(), limits: {fileSize: 12 * 1024 * 1024, files: 1}});
api.get('/media', wrap(async (req, res) => {
  const {rows} = await q('select id, filename, mime, width, height, bytes, alt, created_at from media order by created_at desc limit 300');
  res.json({media: rows.map(m => ({...m, url: mediaUrl(m.id, m.filename)}))});
}));
api.post('/media', upload.single('file'), wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({error: 'Escolha uma imagem.'});
  if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(req.file.mimetype)) return res.status(400).json({error: 'Envie JPG, PNG, WebP, GIF ou AVIF.'});
  let img;
  try {
    // tudo vira WebP com no máximo 1920 px de largura: leve no celular, sem perder qualidade visível
    const {data, info} = await sharp(req.file.buffer, {animated: false}).rotate().resize({width: 1920, withoutEnlargement: true}).webp({quality: 82}).toBuffer({resolveWithObject: true});
    img = {data, width: info.width, height: info.height};
  } catch { return res.status(400).json({error: 'Não consegui ler essa imagem. Tente outro arquivo.'}); }
  const base = R.slugify(req.file.originalname.replace(/\.[^.]+$/, '')).slice(0, 60) || 'imagem';
  const r = await one('insert into media (filename, mime, width, height, bytes, data, alt, created_by) values ($1, $2, $3, $4, $5, $6, $7, $8) returning id, filename, width, height, bytes, alt, created_at',
    [base + '.webp', 'image/webp', img.width, img.height, img.data.length, img.data, clip(req.body.alt, 200), req.user.id]);
  await log(req, 'media.upload', r.id);
  res.status(201).json({media: {...r, url: mediaUrl(r.id, r.filename)}});
}));
api.patch('/media/:id', wrap(async (req, res) => {
  await q('update media set alt = $1 where id = $2', [clip(req.body.alt, 200), req.params.id]);
  invalidate(); res.json({ok: true});
}));
api.delete('/media/:id', wrap(async (req, res) => {
  const used = await one(`select title from posts where cover_id = $1 or body_html like $2 limit 1`, [req.params.id, `%/media/${Number(req.params.id)}/%`]);
  if (used) return res.status(409).json({error: `Essa imagem está em uso no artigo "${used.title}".`});
  await q('delete from media where id = $1', [req.params.id]);
  await log(req, 'media.delete', req.params.id);
  res.json({ok: true});
}));

// ---------- contatos (leads) ----------
api.get('/leads', wrap(listLeads));
api.post('/leads', wrap(createLeadManual));
api.get('/leads.csv', wrap(exportLeads));
// avisos por e-mail de contato novo: situação e teste
api.get('/notify', (req, res) => res.json({ready: mailReady(), provider: provider(), from: process.env.MAIL_FROM || '', to: recipients()}));
api.post('/notify/test', requireAdmin, wrap(async (req, res) => {
  if (!mailReady()) return res.status(400).json({error: 'O aviso por e-mail ainda não está configurado no servidor.'});
  const demo = {id: 0, name: 'Contato de teste', email: req.user.email, phone: '34999990000', subject: 'Plano Crescimento', plan: 'Crescimento', page: '/contato/', message: 'Este é um aviso de teste enviado pelo painel. Se chegou, os avisos de contato novo estão funcionando.'};
  try { await sendMail({to: recipients(), ...leadEmail(demo), subject: '[Teste] ' + leadEmail(demo).subject}); } catch (e) { return res.status(502).json({error: 'Não foi possível enviar: ' + e.message}); }
  res.json({ok: true, to: recipients()});
}));
api.get('/leads/team', wrap(async (req, res) => res.json({users: (await q('select id, name from users where active order by name')).rows})));
api.get('/leads/:id', wrap(getLeadFull));
api.post('/leads/:id/activities', wrap(addLeadActivity));
api.delete('/leads/:id/activities/:aid', wrap(deleteActivity));
api.patch('/leads/:id', wrap(updateLead));
api.delete('/leads/:id', requireAdmin, wrap(deleteLead));

// ---------- usuários (só admin) ----------
api.get('/users', requireAdmin, wrap(async (req, res) => {
  res.json({users: (await q(`${PROFILE_SEL} order by u.id`)).rows.map(profileOut)});
}));
api.post('/users', requireAdmin, wrap(async (req, res) => {
  const email = clip(req.body.email, 200).toLowerCase(), name = clip(req.body.name, 80), role = req.body.role === 'admin' ? 'admin' : 'editor', pass = String(req.body.password || '');
  if (!/^\S+@\S+\.\S+$/.test(email) || !name) return res.status(400).json({error: 'Preencha nome e e-mail.'});
  if (pass.length < 8) return res.status(400).json({error: 'A senha precisa de pelo menos 8 caracteres.'});
  if (await one('select 1 from users where email = $1', [email])) return res.status(409).json({error: 'Já existe um usuário com esse e-mail.'});
  const u = await one('insert into users (email, name, role, password_hash, author_slug) values ($1, $2, $3, $4, $5) returning id, email, name, role, active, created_at', [email, name, role, await hashPassword(pass), await uniqueSlug(name)]);
  const err = await saveProfile(u.id, req.body); if (err) return res.status(400).json({error: err});
  await log(req, 'user.create', email);
  res.status(201).json({user: u});
}));
api.patch('/users/:id', requireAdmin, wrap(async (req, res) => {
  const id = Number(req.params.id), b = req.body || {};
  if (id === req.user.id && (b.active === false || b.role === 'editor')) return res.status(400).json({error: 'Você não pode tirar o próprio acesso de administrador.'});
  const target = await one('select * from users where id = $1', [id]);
  if (!target) return res.status(404).json({error: 'Usuário não encontrado.'});
  if (isOwner(target)) {
    if (b.active === false || b.role === 'editor') return res.status(403).json({error: 'A conta principal é sempre administradora e não pode ser desativada.'});
    if (b.password && !isOwner(req.user)) return res.status(403).json({error: 'Só a própria conta principal pode trocar a senha dela.'});
  }
  if (b.password != null && String(b.password).length < 8) return res.status(400).json({error: 'A senha precisa de pelo menos 8 caracteres.'});
  const u = await one(`update users set name = coalesce($1, name), role = coalesce($2, role), active = coalesce($3, active), password_hash = coalesce($4, password_hash) where id = $5 returning id, email, name, role, active`,
    [b.name ? clip(b.name, 80) : null, ['admin', 'editor'].includes(b.role) ? b.role : null, typeof b.active === 'boolean' ? b.active : null, b.password ? await hashPassword(String(b.password)) : null, id]);
  if (!u) return res.status(404).json({error: 'Usuário não encontrado.'});
  if ('bio' in b || 'job_title' in b || 'photo_id' in b) { const err = await saveProfile(id, b); if (err) return res.status(400).json({error: err}); }
  if (b.name) invalidate();
  if (b.active === false || b.password) await killSessions(id);
  await log(req, 'user.update', u.email);
  res.json({user: u});
}));

api.delete('/users/:id', requireAdmin, wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) return res.status(400).json({error: 'Você não pode excluir a sua própria conta.'});
  const target = await one('select * from users where id = $1', [id]);
  if (!target) return res.status(404).json({error: 'Usuário não encontrado.'});
  if (isOwner(target)) return res.status(403).json({error: 'A conta principal não pode ser excluída.'});
  await q('delete from users where id = $1', [id]);
  await log(req, 'user.delete', target.email);
  res.json({ok: true});
}));

// ---------- configurações (Google Analytics e Search Console) ----------
api.get('/settings', requireAdmin, wrap(async (req, res) => {
  res.json({settings: Object.fromEntries((await q('select key, value from settings')).rows.map(r => [r.key, r.value]))});
}));
api.put('/settings', requireAdmin, wrap(async (req, res) => {
  const ga = clip(req.body.ga4_id, 30).toUpperCase();
  // aceita só o código ou a tag inteira que o Search Console mostra
  let gsc = clip(req.body.gsc_verification, 300);
  const m = gsc.match(/content=["']([^"']+)["']/); if (m) gsc = m[1];
  if (ga && !/^G-[A-Z0-9]{4,20}$/.test(ga)) return res.status(400).json({error: 'O ID do Google Analytics começa com G- (ex.: G-AB12CD34EF).'});
  if (gsc && !/^[A-Za-z0-9_-]{10,100}$/.test(gsc)) return res.status(400).json({error: 'Cole o código de verificação do Search Console (o valor de content="...").'});
  for (const [k, v] of [['ga4_id', ga], ['gsc_verification', gsc]]) await q('insert into settings (key, value) values ($1, $2) on conflict (key) do update set value = excluded.value, updated_at = now()', [k, v]);
  await log(req, 'settings.update'); invalidate();
  res.json({settings: {ga4_id: ga, gsc_verification: gsc}});
}));
api.get('/views', wrap(async (req, res) => {
  const total = await one(`select coalesce(sum(views), 0)::int n from post_views where day > current_date - 30`);
  const top = (await q(`select p.id, p.title, p.slug, sum(v.views)::int n from post_views v join posts p on p.id = v.post_id where v.day > current_date - 30 group by p.id order by n desc limit 5`)).rows;
  res.json({total: total.n, top});
}));

api.get('/audit', requireAdmin, wrap(async (req, res) => {
  res.json({log: (await q('select a.action, a.target, a.created_at, u.name from audit_log a left join users u on u.id = a.user_id order by a.created_at desc limit 100')).rows});
}));
