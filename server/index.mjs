// Servidor do site da Fóton: entrega a landing page (o blog só com blog: true em js/config.js), a API pública,
// o formulário de contato e o painel em /admin.
// Uso: DATABASE_URL=postgres://... ADMIN_EMAIL=... ADMIN_PASSWORD=... node server/index.mjs
import path from 'node:path';
import express from 'express';
import sharp from 'sharp';
import {ROOT, R} from '../tools/pages.mjs';
import {q, one, migrate, seedAdmin, seedPosts, copyFromOld} from './db.mjs';
import {site, countView} from './content.mjs';
import {session, login, logout} from './auth.mjs';
import {createLead} from './leads.mjs';
import {api as adminApi} from './admin-api.mjs';
import {glossaryApi, migrateGlossary, seedGlossary} from './glossary.mjs';

await migrate();
await migrateGlossary();
await copyFromOld();
await seedAdmin();
await seedPosts();
await seedGlossary();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Render fica na frente
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.set('X-Frame-Options', 'SAMEORIGIN');
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=15552000');
  next();
});

// endereço canônico: se SITE_URL for um domínio próprio, o endereço .onrender.com redireciona para ele
const canonicalHost = process.env.SITE_URL ? new URL(process.env.SITE_URL).host : '';
app.use((req, res, next) => {
  if (canonicalHost && req.hostname.endsWith('.onrender.com') && !canonicalHost.endsWith('.onrender.com') && req.method === 'GET' && !req.path.startsWith('/healthz'))
    return res.redirect(301, process.env.SITE_URL.replace(/\/$/, '') + req.originalUrl);
  next();
});

app.get('/healthz', wrap(async (req, res) => { await q('select 1'); res.json({ok: true}); }));

// ---------- API ----------
app.use('/api', express.json({limit: '2mb'}));
// pedidos que mudam algo só valem vindos do próprio site (proteção contra CSRF)
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin') || req.get('referer') || '';
  let host = '';
  try { host = new URL(origin).host; } catch {}
  if (host !== req.get('host')) return res.status(403).json({error: 'Origem não permitida.'});
  next();
});
app.use('/api', wrap(session));
app.post('/api/auth/login', wrap(login));
app.post('/api/auth/logout', wrap(logout));
app.post('/api/leads', wrap(createLead));

// API pública de leitura (para integrações e apps): só artigos publicados, e só com o blog ligado (blog: true em js/config.js)
app.get(/^\/api\/posts(\/.*)?$/, wrap(async (req, res, next) => { if ((await site()).CFG.blog) return next(); res.status(404).json({error: 'Rota não encontrada.'}); }));
app.get('/api/posts', wrap(async (req, res) => {
  const s = await site();
  const cat = req.query.categoria;
  const list = s.POSTS.filter(p => !cat || p.c === cat).map(p => ({slug: p.s, titulo: p.t, categoria: p.c, resumo: p.e, data: p.iso, atualizado: p.upd || p.iso, leitura_min: p.m, capa: p.img ? s.CFG.site + p.img : '', url: `${s.CFG.site}/blog/${p.s}/`}));
  res.set('Cache-Control', 'public, max-age=60').json({artigos: list});
}));
app.get('/api/posts/:slug', wrap(async (req, res) => {
  const s = await site();
  const p = s.POSTS.find(x => x.s === req.params.slug);
  if (!p) return res.status(404).json({error: 'Artigo não encontrado.'});
  res.set('Cache-Control', 'public, max-age=60').json({slug: p.s, titulo: p.t, categoria: p.c, resumo: p.e, data: p.iso, atualizado: p.upd || p.iso, leitura_min: p.m, capa: p.img ? s.CFG.site + p.img : '', html: p.html, url: `${s.CFG.site}/blog/${p.s}/`});
}));
app.use('/api/admin/glossario', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, glossaryApi);
app.use('/api/admin', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, adminApi);
app.use('/api', (req, res) => res.status(404).json({error: 'Rota não encontrada.'}));

// ---------- imagens do banco ----------
// imagem só é pública quando aparece num artigo publicado; as demais (rascunhos, agendados, biblioteca) só com login
// foto de autor com artigo publicado também é pública (página do autor e caixa no fim do artigo)
const usedByPublished = id => one(`select 1 from posts where status = 'published' and published_at <= now() and (cover_id = $1 or body_html like $2 or author_id in (select u.id from users u where u.photo_id = $1)) limit 1`, [id, `%/media/${id}/%`]);
// versão para compartilhar (WhatsApp, LinkedIn, Facebook): JPG 1200x630 recortado da capa, gerado uma vez e guardado em memória
const shareCache = new Map();
app.get('/media/:id/compartilhar.jpg', wrap(session), wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(404).end();
  const pub = !!(await usedByPublished(id));
  if (!pub && !req.user) return res.status(404).end();
  let buf = pub ? shareCache.get(id) : null;
  if (!buf) {
    const m = await one('select data from media where id = $1', [id]);
    if (!m) return res.status(404).end();
    buf = await sharp(m.data).resize(1200, 630, {fit: 'cover', position: 'attention'}).flatten({background: '#050817'}).jpeg({quality: 82, mozjpeg: true}).toBuffer();
    if (pub) { if (shareCache.size > 200) shareCache.clear(); shareCache.set(id, buf); }
  }
  res.set({'Content-Type': 'image/jpeg', 'Cache-Control': pub ? 'public, max-age=86400' : 'private, no-store'}).send(buf);
}));
app.get('/media/:id{/:name}', wrap(session), wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(404).end();
  const pub = !!(await usedByPublished(id));
  if (!pub && !req.user) return res.status(404).end();
  const etag = `"m${id}"`;
  res.set({'Cache-Control': pub ? 'public, max-age=86400' : 'private, no-store', ETag: etag});
  if (req.get('if-none-match') === etag) return res.status(304).end();
  const m = await one('select mime, data from media where id = $1', [id]);
  if (!m) return res.status(404).end();
  res.type(m.mime).send(m.data);
}));

// ---------- painel ----------
app.get(/^\/admin$/, (req, res) => res.redirect(301, '/admin/'));
app.use('/admin', (req, res, next) => {
  res.set('Cache-Control', 'no-cache');
  res.set('X-Robots-Tag', 'noindex, nofollow');
  res.set('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob: https://i.ytimg.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; frame-src 'self' https://www.youtube-nocookie.com; object-src 'none'; base-uri 'self'; form-action 'self'");
  next();
}, express.static(path.join(ROOT, 'admin'), {index: 'index.html'}));

// ---------- arquivos do site ----------
const statics = [['css', 'public, max-age=3600'], ['img', 'public, max-age=604800'], ['fonts', 'public, max-age=31536000, immutable'], ['js/vendor', 'public, max-age=31536000, immutable']];
// arquivo pedido com ?v=<hash> (as páginas sempre pedem assim): o hash muda quando o arquivo muda, então pode ficar um ano no cache
const cacheFor = base => res => res.set('Cache-Control', res.req && res.req.query && res.req.query.v ? 'public, max-age=31536000, immutable' : base);
// js/posts.js vem do banco
app.get('/js/posts.js', wrap(async (req, res) => {
  const s = await site();
  res.set('Cache-Control', 'public, max-age=60').type('application/javascript').send(s.CFG.blog ? s.files.get('js/posts.js') : 'window.POSTS = [];\n');
}));
for (const [dir, cache] of statics) app.use('/' + dir, express.static(path.join(ROOT, dir), {setHeaders: cacheFor(cache), fallthrough: false}));
app.use('/js', express.static(path.join(ROOT, 'js'), {setHeaders: cacheFor('public, max-age=3600'), fallthrough: false}));

// ---------- páginas ----------
// o site é uma landing page de página única: as páginas antigas viram seções (301, bom para o Google)
const SECTIONS = {sobre: 'sobre', servicos: 'servicos', planos: 'planos', contato: 'formulario'};
app.get(/^\/(sobre|servicos|planos|contato)(\/|\/index\.html)?$/, (req, res) => {
  const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(301, '/' + qs + '#' + SECTIONS[req.params[0]]);
});
// blog e glossário fora do ar (blog: false em js/config.js): endereços antigos levam à landing; os artigos seguem no painel
app.get(/^\/(blog(\/.*)?|glossario(\/.*)?|rss\.xml|feed)$/, wrap(async (req, res, next) => {
  if ((await site()).CFG.blog) return next();
  res.redirect(301, '/');
}));
const TYPES = {'.xml': 'application/xml', '.txt': 'text/plain', '.html': 'text/html'};
app.get(['/sitemap.xml', '/robots.txt', '/rss.xml'], wrap(async (req, res) => {
  const s = await site(), f = req.path.slice(1);
  res.set('Cache-Control', 'public, max-age=300').type(TYPES[path.extname(f)] + '; charset=utf-8').send(s.files.get(f));
}));
app.get('/feed', (req, res) => res.redirect(301, '/rss.xml'));

// imagem de compartilhar dos artigos sem foto de capa: a arte da capa (SVG) vira um JPG 1200x630 com a logo
const artCache = new Map();
const LOGO = sharp(path.join(ROOT, 'img/logo-foton.png')).resize(306).png().toBuffer();
app.get('/blog/:slug/compartilhar.jpg', wrap(async (req, res) => {
  const s = await site();
  const p = s.POSTS.find(x => x.s === req.params.slug);
  if (!p) return res.status(404).end();
  let buf = artCache.get(p.s);
  if (!buf) {
    const svg = R.cover(p.i + 1, p.c).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" ');
    buf = await sharp(Buffer.from(svg)).resize(1200, 630, {fit: 'cover'})
      .composite([{input: await LOGO, left: 1200 - 306 - 48, top: 630 - 120 - 36, blend: 'lighten'}])
      .flatten({background: '#050817'}).jpeg({quality: 84, mozjpeg: true}).toBuffer();
    if (artCache.size > 300) artCache.clear();
    artCache.set(p.s, buf);
  }
  res.set({'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400'}).send(buf);
}));

app.get(/.*/, wrap(async (req, res) => {
  const s = await site();
  let p = req.path.replace(/\/index\.html$/, '/');
  // /blog/slug -> /blog/slug/
  if (!p.endsWith('/') && s.files.has(p.slice(1) + '/index.html')) return res.redirect(301, p + '/' + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''));
  const m = p.match(/^\/blog\/([^/]+)\/?$/);
  if (m && s.redirects.has(m[1])) return res.redirect(301, `/blog/${s.redirects.get(m[1])}/`);
  const g = p.match(/^\/glossario\/([^/]+)\/?$/);
  if (g && s.glossaryRedirects?.has(g[1])) return res.redirect(301, `/glossario/${s.glossaryRedirects.get(g[1])}/`);
  const file = s.files.get(p.slice(1) + 'index.html');
  if (file && m && req.method === 'GET') countView(req, s.ids.get(m[1]));
  if (file) return res.set('Cache-Control', 'public, max-age=0, must-revalidate').type('html').send(file);
  res.status(404).type('html').send(s.files.get('404.html'));
}));

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return;
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({error: 'Imagem grande demais (máximo 12 MB).'});
  if (err.type === 'entity.too.large') return res.status(413).json({error: 'Conteúdo grande demais.'});
  if (err.status === 404 || err.statusCode === 404) return res.status(404).send('Não encontrado.');
  res.status(500).json({error: 'Erro no servidor. Tente de novo.'});
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`Fóton no ar em http://localhost:${port}`));
