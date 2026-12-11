// Gera as páginas estáticas do site a partir de src/site.html e js/posts.js.
// Uso: node tools/build.mjs   (Node 18+, sem dependências)
// Edite sempre src/site.html, js/posts.js e js/config.js; nunca os HTML gerados.
// Com o servidor (server/index.mjs) os artigos vêm do banco e as páginas são geradas na hora;
// este script continua servindo para publicar a versão estática (Netlify, Static Site do Render).
import fs from 'node:fs';
import path from 'node:path';
import {ROOT, R, loadFiles, buildSite, prepTerms} from './pages.mjs';

const {CFG, RAW_POSTS, RAW_GLOSSARY} = loadFiles();
const files = buildSite({CFG, POSTS: R.prep(RAW_POSTS), TERMS: prepTerms(RAW_GLOSSARY)});
for (const [f, s] of files) { const p = path.join(ROOT, f); fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p, s); }
const c = files.count;
console.log(`ok: ${c.pages} páginas, ${c.posts} artigos, glossário, 404, sitemap (${c.urls} URLs)`);
