/* Fundo do hero: um pequeno laboratório quântico.
   - Átomo (o fóton da logo no núcleo): elétrons saltam de órbita e emitem fótons (ΔE = hν)
   - Fenda dupla: cada fóton viaja como pacote de onda, passa pelas duas fendas como onda
     e colapsa num ponto do anteparo; os pontos formam franjas de interferência
   - Par emaranhado: spins sempre opostos, que trocam juntos
   - Equações flutuando, estrelas e partículas que reagem ao mouse; clique dispara uma rajada */
{
const cv = document.getElementById('quantum');
const spot = document.querySelector('.hero-pic');
if (cv && spot && cv.getContext) {
const ctx = cv.getContext('2d');
const hero = cv.parentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const C = {blue:'#3568fe', violet:'#7542f3', glow:'#6998ff', white:'#eef2ff'};
let W = 0, H = 0, dpr = 1, S = {x:0, y:0, w:0, h:0}, small = false, noScene = false;
let seed = 42; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const mouse = {x:-1e4, y:-1e4, tx:-1e4, ty:-1e4, in:false};
let px = 0, py = 0; // paralaxe suavizada

/* ---------- elementos da cena ---------- */
let stars = [], eqs = [], photons = [], waves = [], hits = [], flashes = [], dust = [];
const EQ = ['E = hν','λ = h / p','iℏ ∂ψ/∂t = Ĥψ','Δx · Δp ≥ ℏ/2','|ψ|²','⟨ψ|φ⟩','c = λν','p = h / λ','ψ(x,t)','|ψ⟩ = α|0⟩ + β|1⟩','E² = (pc)² + (mc²)²','ℏω'];
const atom = {t:0, nextEmit:.6, jump:[], lv:[1, 1, 1], ex:null, pulse:0};
let sparks = [];
const pair = {t:0, flip:1, flash:0, next:2.5};

function layout(){
  const r = hero.getBoundingClientRect(), q = spot.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = r.width; H = r.height;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  small = W < 720;
  // a cena principal ocupa o espaço reservado à direita (ou abaixo do texto no celular)
  S = {x:q.left - r.left, y:q.top - r.top, w:q.width, h:q.height};
  noScene = q.width < 2 || q.height < 2;
  if (!small) { S.w = Math.min(S.w + (W - (S.x + S.w)) * .7, W - S.x); }
  seed = 42;
  stars = Array.from({length: small ? 70 : 150}, () => ({x:rnd()*W, y:rnd()*H, r:rnd()*1.3+.2, a:rnd()*.6+.15, p:rnd()*6.28, d:rnd()*.8+.2}));
  eqs = Array.from({length: 0}, (_, i) => ({t:EQ[i % EQ.length], x:rnd()*W, y:rnd()*H, s:12 + rnd()*8, v:4 + rnd()*7, a:.06 + rnd()*.08, d:rnd()*.8+.2}));
  dust = Array.from({length: small ? 18 : 40}, () => ({x:rnd()*W, y:rnd()*H, vx:(rnd()-.5)*8, vy:(rnd()-.5)*8}));
  hits = []; photons = []; waves = []; flashes = []; sparks = [];
}

/* geometria do experimento, relativa à cena */
const G = () => {
  const cx = S.x, cy = S.y + S.h * .52;
  if (small) return {ax:S.x + S.w / 2, ay:S.y + S.h * .5, bx:1e5, sx:1e5, gap:0, top:S.y, bot:S.y + S.h, cy:S.y + S.h * .5};
  return {
    ax: cx + S.w * .14, ay: cy,                        // átomo (fonte)
    bx: cx + S.w * .46,                                // barreira
    gap: Math.max(26, S.h * .085),                     // meia distância entre fendas
    sx: cx + S.w * .9,                                 // anteparo
    top: S.y + S.h * .14, bot: S.y + S.h * .8,
    cy
  };
};

/* distribuição de interferência: cos² modulado por envelope de difração */
function sampleY(g){
  const half = (g.bot - g.top) / 2;
  for (let k = 0; k < 40; k++) {
    const u = rnd() * 2 - 1;
    const env = Math.pow(Math.sin(u * 2.2 + 1e-6) / (u * 2.2 + 1e-6), 2);
    const I = Math.pow(Math.cos(u * Math.PI * 3.2), 2) * env;
    if (rnd() < I) return g.cy + u * half * .92;
  }
  return g.cy;
}

const R0 = () => Math.min(S.w, S.h) * (small ? .2 : .11);
function epos(i, t){
  const g = G(), R = R0() * atom.lv[i], rot = i * Math.PI / 3 + t * .05, a = t * (1.6 - i * .3) + i * 2;
  const ex = Math.cos(a) * R * (1 + i * .18), ey = Math.sin(a) * R * .36;
  return {x:g.ax + ex * Math.cos(rot) - ey * Math.sin(rot), y:g.ay + ex * Math.sin(rot) + ey * Math.cos(rot)};
}
// libera um fóton: no computador ele segue para a fenda dupla; no celular sai em qualquer direção
function emit(burst, from){
  const g = G(), o = from || {x:g.ax + 14, y:g.ay};
  const ang = small ? Math.atan2(o.y - g.ay, o.x - g.ax) + (rnd() - .5) * .4 : 0;
  atom.jump.push({o:-1, t:0});
  atom.pulse = 1;
  photons.push({x:o.x, y:o.y, t:0, ph:rnd()*6.28, lam: 7 + rnd()*4, hue:rnd(), ang, v:(small ? 90 : 170) * (burst ? 1.25 : 1)});
}
// rajada de partículas a partir de um toque ou clique
function burst(x, y){
  const n = small ? 34 : 60;
  for (let k = 0; k < n; k++) {
    const a = rnd() * 6.283, v = 60 + rnd() * (small ? 220 : 320);
    sparks.push({x, y, vx:Math.cos(a) * v, vy:Math.sin(a) * v, r:.6 + rnd() * 2.2, t:0, life:.7 + rnd() * .9, c:rnd() < .55 ? 0 : 1});
  }
  sparks.push({ring:1, x, y, t:0, life:.8});
}

/* ---------- desenho ---------- */
function glow(x, y, r, col, a){
  const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = a; ctx.fillStyle = gr;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
}

function drawBackground(t){
  // estrelas com paralaxe
  for (const s of stars) {
    const a = s.a * (.6 + .4 * Math.sin(t * 1.3 + s.p));
    ctx.globalAlpha = a; ctx.fillStyle = C.white;
    ctx.beginPath(); ctx.arc(s.x + px * 14 * s.d, s.y + py * 10 * s.d, s.r, 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // grade de espaço-tempo bem sutil, ondulando
  ctx.strokeStyle = 'rgba(105,152,255,.05)'; ctx.lineWidth = 1;
  const step = small ? 46 : 60;
  for (let y = step / 2; y < H; y += step) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 20) {
      const dx = x - mouse.x, dy = y - mouse.y, d2 = dx*dx + dy*dy;
      const warp = mouse.in ? 900 / (d2 / 900 + 30) : 0;
      const yy = y + Math.sin(x * .012 + t * .7 + y * .02) * 3 + warp;
      x ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy);
    }
    ctx.stroke();
  }
  // equações flutuando
  ctx.textBaseline = 'middle';
  for (const e of eqs) {
    ctx.font = `500 ${e.s}px "JetBrains Mono", monospace`;
    ctx.globalAlpha = e.a; ctx.fillStyle = C.glow;
    ctx.fillText(e.t, e.x + px * 30 * e.d, e.y + py * 20 * e.d);
  }
  ctx.globalAlpha = 1;
  // poeira de partículas atraída pelo cursor
  for (const p of dust) {
    ctx.fillStyle = 'rgba(169,194,255,.5)';
    ctx.fillRect(p.x, p.y, 1.6, 1.6);
  }
}

function drawAtom(t){
  const g = G(), R = R0(), near = mouse.in ? Math.max(0, 1 - Math.hypot(mouse.x - g.ax, mouse.y - g.ay) / 360) : 0;
  glow(g.ax, g.ay, R * 2.8, 'rgba(105,152,255,.42)', .8 + near * .2 + atom.pulse * .3);
  glow(g.ax, g.ay, R * 1.6, 'rgba(117,66,243,.35)', .6 + atom.pulse * .4);
  // três órbitas elípticas; a órbita excitada se abre e brilha antes do salto
  for (let i = 0; i < 3; i++) {
    const rot = i * Math.PI / 3 + t * .05, lv = atom.lv[i], hot = (lv - 1) / .32;
    ctx.save(); ctx.translate(g.ax, g.ay); ctx.rotate(rot);
    ctx.strokeStyle = `rgba(${Math.round(105 + hot * 95)},${Math.round(152 + hot * 63)},255,${.3 + hot * .5})`;
    ctx.lineWidth = 1.1 + hot;
    ctx.beginPath(); ctx.ellipse(0, 0, R * (1 + i * .18) * lv, R * .36 * lv, 0, 0, 6.283); ctx.stroke();
    // rastro do elétron
    const sp = 1.6 - i * .3, a = t * sp + i * 2, rx = R * (1 + i * .18) * lv, ry = R * .36 * lv;
    for (let k = 1; k <= 7; k++) {
      const b = a - k * .07;
      ctx.globalAlpha = .45 * (1 - k / 8); ctx.fillStyle = k < 3 ? '#c9d6ff' : C.glow;
      ctx.beginPath(); ctx.arc(Math.cos(b) * rx, Math.sin(b) * ry, 2.2 * (1 - k / 9), 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
    glow(ex, ey, 10 + hot * 6, 'rgba(117,66,243,.9)', 1);
    ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(ex, ey, 2.4 + hot, 0, 6.283); ctx.fill();
    ctx.restore();
  }
  // partículas pequenas orbitando perto do núcleo
  for (let k = 0; k < 10; k++) {
    const a = t * (.4 + k * .07) + k * 1.7, r = R * (.45 + (k % 4) * .12);
    ctx.globalAlpha = .35; ctx.fillStyle = k % 2 ? C.glow : '#b49bff';
    ctx.beginPath(); ctx.arc(g.ax + Math.cos(a) * r, g.ay + Math.sin(a) * r * .8, .9, 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // núcleo com o F da Fóton
  const nr = Math.max(13, R * .26) * (1 + atom.pulse * .12);
  glow(g.ax, g.ay, nr * 2.4, 'rgba(160,185,255,.7)', .5 + atom.pulse * .5);
  const gr = ctx.createRadialGradient(g.ax - nr * .35, g.ay - nr * .4, 1, g.ax, g.ay, nr);
  gr.addColorStop(0, '#dfe7ff'); gr.addColorStop(.35, '#6f8fff'); gr.addColorStop(.75, C.blue); gr.addColorStop(1, C.violet);
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(g.ax, g.ay, nr, 0, 6.283); ctx.fill();
  ctx.font = `700 ${Math.round(nr * 1.15)}px Sora, Inter, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fillText('F', g.ax + nr * .04, g.ay + nr * .06);
  ctx.textAlign = 'left';
  // pulso do salto de energia + rótulo ΔE = hν
  for (const j of atom.jump) {
    ctx.globalAlpha = Math.max(0, 1 - j.t);
    ctx.strokeStyle = C.glow; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(g.ax, g.ay, R * (.3 + j.t * 1.5), 0, 6.283); ctx.stroke();
    if (!small) {
      ctx.font = '500 12px "JetBrains Mono", monospace'; ctx.fillStyle = C.white;
      ctx.fillText('ΔE = hν', g.ax - 26, g.ay - R * .75 - j.t * 22);
    }
  }
  ctx.globalAlpha = 1;
}

function drawSparks(){
  for (const p of sparks) {
    const k = p.t / p.life;
    if (p.ring) { ctx.globalAlpha = (1 - k) * .7; ctx.strokeStyle = '#c9d6ff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, 8 + k * 120, 0, 6.283); ctx.stroke(); continue; }
    const a = (1 - k) * (1 - k);
    glow(p.x, p.y, p.r * 5, p.c ? 'rgba(150,110,255,.9)' : 'rgba(130,170,255,.9)', a * .8);
    ctx.globalAlpha = a; ctx.fillStyle = '#f0f4ff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * .7, 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSlit(t){
  const g = G(), sw = 7;
  // barreira com duas fendas
  ctx.fillStyle = 'rgba(20,22,48,.95)';
  ctx.strokeStyle = 'rgba(105,152,255,.55)'; ctx.lineWidth = 1;
  const segs = [[g.top - 20, g.cy - g.gap - 6], [g.cy - g.gap + 6, g.cy + g.gap - 6], [g.cy + g.gap + 6, g.bot + 20]];
  for (const [a, b] of segs) { ctx.fillRect(g.bx - sw / 2, a, sw, b - a); ctx.strokeRect(g.bx - sw / 2, a, sw, b - a); }
  // anteparo
  const sg = ctx.createLinearGradient(0, g.top, 0, g.bot);
  sg.addColorStop(0, 'rgba(117,66,243,.15)'); sg.addColorStop(.5, 'rgba(105,152,255,.45)'); sg.addColorStop(1, 'rgba(117,66,243,.15)');
  ctx.fillStyle = sg; ctx.fillRect(g.sx, g.top - 20, 3, g.bot - g.top + 40);
  // frentes de onda circulares saindo das duas fendas (a onda passa pelas duas)
  for (const w of waves) {
    const a = Math.max(0, .55 * (1 - w.r / (g.sx - g.bx)));
    ctx.strokeStyle = `rgba(105,152,255,${a})`; ctx.lineWidth = 1.4;
    for (const sy of [g.cy - g.gap, g.cy + g.gap]) {
      ctx.beginPath(); ctx.arc(g.bx, sy, w.r, -1.25, 1.25); ctx.stroke();
    }
  }
  // impactos acumulados: o padrão de interferência aparece aos poucos
  for (const h of hits) {
    ctx.globalAlpha = h.a; ctx.fillStyle = h.c;
    ctx.fillRect(g.sx - 2 - h.j, h.y, 2.2, 2.2);
  }
  ctx.globalAlpha = 1;
  // colapsos: flash no ponto de detecção
  for (const f of flashes) glow(g.sx, f.y, 16 + f.t * 30, 'rgba(200,215,255,.95)', Math.max(0, 1 - f.t * 1.6));
  if (!small) {
    ctx.font = '500 12px "Inter", sans-serif'; ctx.fillStyle = 'rgba(169,174,194,.55)';
  }
}

function drawPhotons(){
  for (const p of photons) {
    // pacote de onda: senoide com envelope gaussiano e rastro
    const len = 46, col = p.hue < .5 ? C.glow : '#9b7bff';
    const fade = small ? Math.max(0, 1 - p.t / 2.4) : 1;
    // só o ponto de luz, sem a cauda ondulada
    ctx.save(); ctx.globalAlpha = fade; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, 6.283); ctx.fill(); ctx.restore();
    glow(p.x, p.y, 14, 'rgba(169,194,255,.9)', .9 * fade);
  }
}

function drawPair(t){
  // par emaranhado: dois spins sempre opostos, ligados por um fio quântico
  const y = S.y + S.h * .93, x0 = S.x + S.w * .28, x1 = S.x + S.w * .78;
  const ya = y + Math.sin(t * .9) * 6, yb = y - Math.sin(t * .9) * 6;
  ctx.setLineDash([3, 6]); ctx.lineDashOffset = -t * 30;
  ctx.strokeStyle = `rgba(117,66,243,${.35 + pair.flash * .5})`; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(x0, ya);
  ctx.bezierCurveTo(x0 + 80, ya - 30, x1 - 80, yb + 30, x1, yb); ctx.stroke();
  ctx.setLineDash([]);
  for (const [x, yy, up] of [[x0, ya, pair.flip > 0], [x1, yb, pair.flip < 0]]) {
    glow(x, yy, 18 + pair.flash * 14, 'rgba(117,66,243,.8)', .9);
    ctx.fillStyle = C.white; ctx.beginPath(); ctx.arc(x, yy, 4, 0, 6.283); ctx.fill();
    ctx.strokeStyle = C.white; ctx.lineWidth = 2; ctx.beginPath();
    const d = up ? -1 : 1;
    ctx.moveTo(x, yy - 12 * d); ctx.lineTo(x, yy + 12 * d);
    ctx.moveTo(x - 4, yy + 7 * d); ctx.lineTo(x, yy + 12 * d); ctx.lineTo(x + 4, yy + 7 * d); ctx.stroke();
  }
  if (!small) {
    ctx.font = '500 12px "Inter", sans-serif'; ctx.fillStyle = 'rgba(169,174,194,.55)';
    ctx.fillText('(|↑↓⟩ − |↓↑⟩) / √2', (x0 + x1) / 2 - 52, y - 26);
  }
}

function drawCursor(){
  if (!mouse.in) return;
  glow(mouse.x, mouse.y, 70, 'rgba(105,152,255,.25)', 1);
  ctx.strokeStyle = 'rgba(169,194,255,.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 18, 0, 6.283); ctx.stroke();
}

/* ---------- simulação ---------- */
function step(dt, t){
  const g = G();
  mouse.x += (mouse.tx - mouse.x) * .15; mouse.y += (mouse.ty - mouse.y) * .15;
  const tx = mouse.in ? (mouse.x / W - .5) : 0, ty = mouse.in ? (mouse.y / H - .5) : 0;
  px += (tx - px) * .05; py += (ty - py) * .05;
  for (const e of eqs) { e.y -= e.v * dt; if (e.y < -20) { e.y = H + 20; e.x = Math.random() * W; } }
  for (const p of dust) {
    if (mouse.in) { const dx = mouse.x - p.x, dy = mouse.y - p.y, d = Math.hypot(dx, dy) + 1; if (d < 220) { p.vx += dx / d * 40 * dt; p.vy += dy / d * 40 * dt; } }
    p.vx *= .985; p.vy *= .985; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.x < 0) p.x += W; if (p.x > W) p.x -= W; if (p.y < 0) p.y += H; if (p.y > H) p.y -= H;
  }
  for (const p of sparks) { p.t += dt; if (!p.ring) { p.vx *= .955; p.vy *= .955; p.vy += 18 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } }
  sparks = sparks.filter(p => p.t < p.life);
  if (noScene) return;
  // salto quântico: o elétron sobe de nível (órbita se abre), volta e libera um fóton
  atom.pulse = Math.max(0, atom.pulse - dt * 2.2);
  if (!atom.ex) { atom.nextEmit -= dt; if (atom.nextEmit <= 0) atom.ex = {o:Math.floor(Math.random() * 3), t:0, fired:false}; }
  else {
    const e = atom.ex; e.t += dt;
    if (e.t < .7) atom.lv[e.o] = 1 + .32 * (1 - Math.pow(1 - e.t / .7, 3));
    else {
      if (!e.fired) { e.fired = true; emit(false, epos(e.o, t)); }
      atom.lv[e.o] = 1 + .32 * Math.pow(1 - Math.min(1, (e.t - .7) / .18), 2);
      if (e.t > .95) { atom.lv[e.o] = 1; atom.ex = null; atom.nextEmit = small ? .9 + Math.random() * .8 : .35 + Math.random() * .45; }
    }
  }
  for (const j of atom.jump) j.t += dt * 1.4;
  atom.jump = atom.jump.filter(j => j.t < 1);
  // fótons até a barreira; lá viram onda nas duas fendas
  for (const p of photons) {
    p.t += dt;
    if (small) { p.x += Math.cos(p.ang) * p.v * dt; p.y += Math.sin(p.ang) * p.v * dt; if (p.t > 2.4) p.dead = true; continue; }
    p.x += p.v * dt;
    p.y += (g.cy - p.y) * .02;
    if (mouse.in) { const dx = mouse.x - p.x, dy = mouse.y - p.y, d = Math.hypot(dx, dy); if (d < 140) p.y += dy / (d + 1) * 30 * dt; }
    if (p.x >= g.bx) { p.dead = true; waves.push({r:0, v:p.v * 1.05}); }
  }
  photons = photons.filter(p => !p.dead);
  // ondas chegam ao anteparo e colapsam num ponto
  for (const w of waves) {
    w.r += w.v * dt;
    if (w.r >= g.sx - g.bx) {
      w.dead = true;
      const y = sampleY(g);
      hits.push({y, a:.95, c:Math.random() < .5 ? C.glow : '#b49bff', j:Math.random() * 3});
      flashes.push({y, t:0});
    }
  }
  waves = waves.filter(w => !w.dead);
  for (const f of flashes) f.t += dt;
  flashes = flashes.filter(f => f.t < .7);
  const cap = small ? 260 : 520;
  if (hits.length > cap) hits.splice(0, hits.length - cap);
  for (const h of hits) h.a = Math.max(.35, h.a - dt * .25);
  // emaranhamento: os dois spins trocam ao mesmo tempo
  pair.next -= dt; pair.flash = Math.max(0, pair.flash - dt * 1.5);
  if (pair.next <= 0) { pair.flip *= -1; pair.flash = 1; pair.next = 2 + Math.random() * 2; }
}

function frame(t){
  ctx.clearRect(0, 0, W, H);
  drawBackground(t);
  if (!noScene) { if (!small) { drawSlit(t); /* sem o par emaranhado e a fórmula */ } drawPhotons(); drawAtom(t); }
  drawSparks();
  drawCursor();
}

/* pré-aquece o padrão para a tela já abrir com franjas visíveis */
function warm(){
  const g = G();
  if (small) return;
  for (let k = 0; k < 260; k++) hits.push({y:sampleY(g), a:.4, c:k % 2 ? C.glow : '#b49bff', j:rnd() * 3});
  for (let k = 0; k < 3; k++) photons.push({x:g.ax + 20 + k * (g.bx - g.ax) / 3, y:g.ay, t:k, ph:k, lam:8 + k, hue:k / 3, v:150});
  waves.push({r:(g.sx - g.bx) * .3, v:170}, {r:(g.sx - g.bx) * .7, v:170});
}

/* ---------- ciclo ---------- */
let last = 0, running = false, visible = true, raf = 0, clock = 0;
function loop(now){
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; clock += dt;
  step(dt, clock); frame(clock);
  raf = requestAnimationFrame(loop);
}
function start(){ if (running || reduce) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); }
function stop(){ running = false; cancelAnimationFrame(raf); }
function sync(){ (visible && !document.hidden && hero.offsetParent !== null) ? start() : stop(); }

function boot(){
  layout(); warm();
  if (reduce) { frame(1); return; }
  sync();
}
let lastW = 0, lastH = 0;
const ro = new ResizeObserver(() => { const r = hero.getBoundingClientRect(); if (Math.abs(r.width - lastW) < 2 && Math.abs(r.height - lastH) < 2) return; lastW = r.width; lastH = r.height; layout(); warm(); if (reduce || !running) frame(clock || 1); });
ro.observe(hero);
const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; sync(); });
io.observe(hero);
document.addEventListener('visibilitychange', sync);
addEventListener('hashchange', () => setTimeout(sync, 260));

hero.addEventListener('pointermove', e => {
  const r = hero.getBoundingClientRect();
  mouse.tx = e.clientX - r.left; mouse.ty = e.clientY - r.top;
  if (!mouse.in) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
  mouse.in = e.pointerType === 'mouse';
});
hero.addEventListener('pointerleave', () => { mouse.in = false; });
hero.addEventListener('click', e => {
  if (e.target.closest('a,button') || reduce) return;
  const r = hero.getBoundingClientRect();
  burst(e.clientX - r.left, e.clientY - r.top);
  if (!noScene) for (let k = 0; k < 4; k++) setTimeout(() => emit(true, epos(k % 3, clock)), k * 90);
  start();
});

(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(boot, boot);
}
}
