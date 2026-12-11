/* Topo da página inicial: a logo da Fóton se monta com partículas de luz.
   1. O fóton (a esfera azul da logo) entra pela esquerda deixando rastro e para no lugar do acento.
   2. Ao chegar, ele solta as partículas, que voam em curva e formam "Foton" com as cores da própria logo.
   3. Depois disso a logo fica viva: um feixe de luz atravessa as letras de tempos em tempos,
      o mouse afasta as partículas e um clique ou toque espalha e reagrupa.
   Os pontos saem da imagem img/logo-foton.png, então a forma é sempre a da marca.
   Com "reduzir movimento", a logo aparece já montada e parada. */
{
const cv = document.getElementById('photon');
const box = document.querySelector('.hero-word');
if (cv && box && cv.getContext) {
const ctx = cv.getContext('2d');
const hero = cv.parentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

// região das letras dentro da imagem da logo (1200 x 471): sem o "PUBLICIDADE"
const CROP = {x: 50, y: 30, w: 1100, h: 310};
// a esfera da logo e o rastro dela (coordenadas da imagem)
const ORB = {x: 396, y: 84, r: 23};
const isOrb = (x, y) => x > 285 && x < 440 && y < 140;

let W = 0, H = 0, dpr = 1, scale = 1, ox = 0, oy = 0;
let pts = [], stars = [], img = null, sample = null;
let t0 = 0, last = 0, raf = 0, visible = true, phase = 'wait';
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const ptr = {x: -1e4, y: -1e4, on: false};
const trail = [];
let flash = 0, scanAt = 0;

const INTRO = {orb: 1.5, spread: 1.0, fly: 1.25}; // segundos
const ease = t => 1 - Math.pow(1 - t, 3);
const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// lê os pixels da logo uma vez: cada ponto aceso vira um alvo com a cor original
function readLogo(){
  const oc = document.createElement('canvas');
  oc.width = CROP.w; oc.height = CROP.h;
  const o = oc.getContext('2d', {willReadFrequently: true});
  o.drawImage(img, -CROP.x, -CROP.y);
  const d = o.getImageData(0, 0, CROP.w, CROP.h).data;
  const out = [];
  for (let y = 0; y < CROP.h; y += 2) for (let x = 0; x < CROP.w; x += 2) {
    const i = (y * CROP.w + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
    if (r + g + b < 330) continue;
    // perto da esfera só ficam os pixels brancos (o topo do "o"); a esfera e o brilho dela são desenhados à parte
    if (isOrb(x + CROP.x, y + CROP.y) && (r < 200 || g < 200 || b < 200)) continue;
    out.push({x, y, r, g, b});
  }
  return out;
}

function layout(){
  const r = hero.getBoundingClientRect(), q = box.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = r.width; H = r.height;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bx = q.left - r.left, by = q.top - r.top;
  scale = Math.min(q.width * .94 / CROP.w, q.height * .9 / CROP.h);
  ox = bx + (q.width - CROP.w * scale) / 2;
  oy = by + (q.height - CROP.h * scale) / 2;
  seed = 7;
  stars = Array.from({length: W < 720 ? 60 : 130}, () => ({x: rnd() * W, y: rnd() * H, s: rnd() * 1.2 + .3, a: rnd() * .5 + .12, p: rnd() * 6.3}));
  buildSphere(Math.round(Math.max(90, Math.min(420, orbPos().r ** 2 * .55))));
  if (!sample) return;
  // densidade: menos partículas no celular, sempre com a letra legível
  const max = W < 720 ? 1500 : 5200;
  let step = 2;
  while (sample.length / ((step / 2) ** 2) > max) step += 2;
  const keep = sample.filter(p => p.x % step === 0 && p.y % step === 0);
  const size = Math.max(1.1, Math.min(2.4, step * scale * .62));
  const jit = step * scale * .8; // tira o aspecto de grade: cada ponto sai um pouco do lugar
  const old = pts;
  pts = keep.map((p, k) => {
    const tx = ox + p.x * scale + (rnd() - .5) * jit, ty = oy + p.y * scale + (rnd() - .5) * jit;
    const prev = old[k];
    // cor em degraus (para desenhar em lotes); o branco ganha um leve tom azulado
    const key = `${p.r >> 4},${p.g >> 4},${p.b >> 4}`;
    return {tx, ty, x: prev ? prev.x : tx, y: prev ? prev.y : ty, vx: 0, vy: 0, s: size * (.75 + rnd() * .5),
      key, col: `rgb(${p.r},${p.g},${Math.min(255, p.b + 6)})`, d: 0, f: 0, cx: 0, cy: 0, ph: rnd() * 6.3, sp: 0};
  });
  // trajetos da entrada: saem do fóton, fazem curva e pousam no lugar, da esquerda para a direita
  const o = orbPos(), minX = ox, wordW = CROP.w * scale;
  for (const p of pts) {
    p.d = INTRO.orb - .1 + (p.tx - minX) / wordW * INTRO.spread + rnd() * .25;
    p.f = INTRO.fly * (.8 + rnd() * .4);
    const mx = (o.x + p.tx) / 2, my = (o.y + p.ty) / 2, a = rnd() * 6.3, k = (60 + rnd() * 160) * Math.max(.5, scale * 2);
    p.cx = mx + Math.cos(a) * k; p.cy = my + Math.sin(a) * k - 60 * scale * 2;
  }
  if (reduce) draw(99);
}

const orbPos = () => ({x: ox + (ORB.x - CROP.x) * scale, y: oy + (ORB.y - CROP.y) * scale, r: ORB.r * scale});

// o fóton em 3D: uma esfera de partículas (como as letras) que gira, com luz vinda do alto à esquerda.
// Os pontos ficam espalhados por igual na superfície (espiral de Fibonacci); os da frente são maiores e mais
// claros, os de trás ficam escuros e pequenos, e são desenhados primeiro para a frente cobrir o fundo.
const SPH = [];
function buildSphere(n){
  SPH.length = 0;
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + .5) / n * 2, rr = Math.sqrt(1 - y * y), a = i * ga;
    SPH.push({x: Math.cos(a) * rr, y, z: Math.sin(a) * rr, j: .8 + ((i * 7919) % 97) / 97 * .4});
  }
}
const LIGHT = (() => { const v = [-.55, -.65, .52], m = Math.hypot(...v); return v.map(c => c / m); })();
const lerp = (a, b, k) => a + (b - a) * k;
function orbColor(k){ // 0 = sombra, 1 = brilho
  const c = k < .55 ? [lerp(22, 74, k / .55), lerp(40, 118, k / .55), lerp(150, 250, k / .55)]
                   : [lerp(74, 238, (k - .55) / .45), lerp(118, 244, (k - .55) / .45), lerp(250, 255, (k - .55) / .45)];
  return `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
}
function drawOrb(x, y, r, glow, t, alpha = 1, halo = true){
  if (halo) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4.2);
    g.addColorStop(0, `rgba(160,190,255,${.45 * glow * alpha})`);
    g.addColorStop(.35, `rgba(105,152,255,${.18 * glow * alpha})`);
    g.addColorStop(1, 'rgba(105,152,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4.2, 0, 6.3); ctx.fill();
  }
  // corpo: um miolo escuro e translúcido dá volume, para a esfera não parecer oca
  const c = ctx.createRadialGradient(x - r * .3, y - r * .35, r * .05, x, y, r);
  c.addColorStop(0, `rgba(120,160,255,${.55 * alpha})`); c.addColorStop(.7, `rgba(40,70,200,${.35 * alpha})`); c.addColorStop(1, 'rgba(20,30,110,0)');
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r * 1.02, 0, 6.3); ctx.fill();
  // giro em dois eixos: o eixo é inclinado, então a esfera parece rolar e não só girar no lugar
  const ay = reduce ? .6 : t * .9, ax = -.42;
  const cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
  const dot = Math.max(1, Math.min(2.6, r * .13));
  const pts3 = SPH.map(p => {
    const x1 = p.x * cy + p.z * sy, z1 = -p.x * sy + p.z * cy;
    const y2 = p.y * cx - z1 * sx, z2 = p.y * sx + z1 * cx;
    return {x: x1, y: y2, z: z2, j: p.j};
  }).sort((a, b) => a.z - b.z);
  for (const p of pts3) {
    const per = 1 + p.z * .12; // leve perspectiva
    const lit = Math.max(0, p.x * LIGHT[0] + p.y * LIGHT[1] + p.z * LIGHT[2]);
    const front = (p.z + 1) / 2;
    const k = Math.min(1, .12 + lit * .8 + Math.pow(lit, 12) * .5);
    ctx.globalAlpha = alpha * (.25 + .75 * front) * glow;
    ctx.fillStyle = orbColor(k * (.45 + .55 * front));
    const s = dot * p.j * (.6 + .55 * front) * per;
    ctx.fillRect(x + p.x * r * per - s / 2, y + p.y * r * per - s / 2, s, s);
  }
  // reflexo: o ponto de luz que faz a esfera "virar" 3D
  ctx.globalAlpha = alpha * .85;
  const h = ctx.createRadialGradient(x - r * .42, y - r * .45, 0, x - r * .42, y - r * .45, r * .45);
  h.addColorStop(0, 'rgba(255,255,255,.9)'); h.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = h; ctx.beginPath(); ctx.arc(x - r * .42, y - r * .45, r * .45, 0, 6.3); ctx.fill();
  ctx.globalAlpha = 1;
}

function draw(t){
  ctx.clearRect(0, 0, W, H);
  // estrelas ao fundo
  for (const s of stars) {
    ctx.globalAlpha = s.a * (.65 + .35 * Math.sin(t * 1.3 + s.p));
    ctx.fillStyle = '#cfd9ff'; ctx.fillRect(s.x, s.y, s.s, s.s);
  }
  ctx.globalAlpha = 1;
  const o = orbPos();

  // feixe que atravessa as letras de tempos em tempos
  const wordW = CROP.w * scale;
  let band = -1e4;
  if (phase === 'live' && !reduce) {
    const k = (t - scanAt) / 1.8;
    if (k >= 0 && k <= 1) band = ox - 80 + easeIO(k) * (wordW + 160);
    else if (k > 1) scanAt = t + 4.5 + rnd() * 2;
  }

  // partículas: agrupadas por cor para desenhar em poucos lotes
  const groups = new Map(), bright = [];
  for (const p of pts) {
    let x = p.x, y = p.y;
    if (phase === 'intro') {
      const k = (t - p.d) / p.f;
      if (k <= 0) continue;
      if (k >= 1) { x = p.tx; y = p.ty; }
      else {
        const e = ease(k), u = 1 - e;
        x = u * u * o.x + 2 * u * e * p.cx + e * e * p.tx;
        y = u * u * o.y + 2 * u * e * p.cy + e * e * p.ty;
      }
      p.x = x; p.y = y;
    }
    const near = Math.abs(x - band) < 46;
    if (near || p.sp > 0) { bright.push(p); continue; }
    let g = groups.get(p.col); if (!g) groups.set(p.col, g = []); g.push(p);
  }
  for (const [col, list] of groups) {
    ctx.fillStyle = col; ctx.globalAlpha = .9;
    ctx.beginPath();
    for (const p of list) ctx.rect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
    ctx.fill();
  }
  if (bright.length) {
    ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#9fbaff'; ctx.shadowBlur = 8;
    ctx.beginPath();
    for (const p of bright) { const s = p.s * 1.35; ctx.rect(p.x - s / 2, p.y - s / 2, s, s); }
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;

  // o fóton: entra pela esquerda com rastro e pousa no acento
  let px = o.x, py = o.y, glow = 1;
  if (phase === 'intro') {
    const k = Math.min(1, t / INTRO.orb), e = easeIO(k);
    const sx = -40, sy = o.y + H * .18;
    const cxp = (sx + o.x) / 2, cyp = o.y - H * .22;
    px = (1 - e) * (1 - e) * sx + 2 * (1 - e) * e * cxp + e * e * o.x;
    py = (1 - e) * (1 - e) * sy + 2 * (1 - e) * e * cyp + e * e * o.y;
    glow = .7 + .3 * k;
    trail.push({x: px, y: py}); if (trail.length > 26) trail.shift();
    if (k >= 1 && !flash) flash = t;
  } else if (!reduce) {
    glow = .85 + .15 * Math.sin(t * 2.2);
    if (trail.length) trail.shift();
  }
  for (let i = 0; i < trail.length; i++) {
    const a = i / trail.length;
    ctx.globalAlpha = a * .35; ctx.fillStyle = '#6998ff';
    ctx.beginPath(); ctx.arc(trail[i].x, trail[i].y, o.r * (.3 + a * .7), 0, 6.3); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // o rastro fixo da logo: três sombras à esquerda da esfera
  const settle = phase === 'intro' ? Math.max(0, Math.min(1, (t - INTRO.orb) / .6)) : 1;
  for (let i = 3; i >= 1; i--) {
    if (settle > 0) drawOrb(o.x - i * o.r * 1.05, o.y + i * o.r * .02, o.r * (1 - i * .12), 1, t - i * .25, settle * (.14 + (3 - i) * .08), false);
  }
  ctx.globalAlpha = 1;
  drawOrb(px, py, o.r, glow, t);
  // anel de luz quando o fóton chega
  if (flash) {
    const k = (t - flash) / 1.1;
    if (k < 1) {
      ctx.globalAlpha = (1 - k) * .6; ctx.strokeStyle = '#9fbaff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r * (1.2 + k * 9), 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
}

function physics(dt, t){
  const R = fine ? 90 : 0, R2 = R * R;
  for (const p of pts) {
    // leve respiração em volta do alvo
    const hx = p.tx + Math.sin(t * 1.1 + p.ph) * .5, hy = p.ty + Math.cos(t * .9 + p.ph) * .5;
    p.vx += (hx - p.x) * 38 * dt; p.vy += (hy - p.y) * 38 * dt;
    if (ptr.on && R) {
      const dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy;
      if (d2 < R2 && d2 > .01) { const d = Math.sqrt(d2), f = (1 - d / R) * 2600 * dt; p.vx += dx / d * f; p.vy += dy / d * f; }
    }
    const damp = Math.pow(.0009, dt);
    p.vx *= damp; p.vy *= damp;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.sp > 0) p.sp -= dt; else if (rnd() < .0007) p.sp = .35;
  }
}

function frame(now){
  raf = 0;
  if (!visible || document.hidden) return;
  const t = (now - t0) / 1000, dt = Math.min(.033, (now - (last || now)) / 1000);
  last = now;
  if (phase === 'intro' && t > INTRO.orb + INTRO.spread + INTRO.fly * 1.3 + .3) {
    phase = 'live'; scanAt = t + 1.2;
    for (const p of pts) { p.x = p.tx; p.y = p.ty; p.vx = p.vy = 0; }
  }
  if (phase === 'live') physics(dt, t);
  draw(t);
  raf = requestAnimationFrame(frame);
}
const play = () => { if (!raf && !reduce && phase !== 'wait') { last = 0; raf = requestAnimationFrame(frame); } };

// clique ou toque: as partículas perto do ponto se espalham e voltam sozinhas
function burst(x, y){
  if (phase !== 'live') return;
  for (const p of pts) {
    const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1;
    if (d < 240) { const f = (1 - d / 240) * 900; p.vx += dx / d * f + (rnd() - .5) * 120; p.vy += dy / d * f + (rnd() - .5) * 120; }
  }
}
const local = e => { const r = cv.getBoundingClientRect(); return {x: e.clientX - r.left, y: e.clientY - r.top}; };
hero.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const l = local(e); ptr.x = l.x; ptr.y = l.y; ptr.on = true; }, {passive: true});
hero.addEventListener('pointerleave', () => { ptr.on = false; });
hero.addEventListener('pointerdown', e => {
  if (e.target.closest('a, button')) return;
  const l = local(e); burst(l.x, l.y);
}, {passive: true});

new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) play(); }).observe(hero);
document.addEventListener('visibilitychange', play);
let rt = 0;
const relayout = () => { clearTimeout(rt); rt = setTimeout(() => { layout(); play(); }, 120); };
new ResizeObserver(relayout).observe(hero);

img = new Image();
img.decoding = 'async';
img.onload = () => {
  try { sample = readLogo(); } catch (e) { return; }
  layout();
  hero.classList.add('word-ready');
  if (reduce) { phase = 'live'; draw(99); return; }
  phase = 'intro'; t0 = performance.now(); play();
};
img.src = 'img/logo-foton.png';
}
}
