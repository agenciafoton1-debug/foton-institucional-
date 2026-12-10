/* História no scroll: o scroll é o botão de play.
   Descendo, o fóton sai do mapa do Google, passa pelos anúncios (fenda dupla: Google e Instagram),
   colapsa num celular, vira landing page e chega como conversa no WhatsApp. Subindo, tudo volta.
   Composição horizontal no computador e vertical no celular. */
{
const sec = document.getElementById('story');
const cv = document.getElementById('story-cv');
if (sec && cv && cv.getContext) {
const ctx = cv.getContext('2d');
const caps = [...sec.querySelectorAll('.cap')];
const steps = [...sec.querySelectorAll('.story-bar .marks li')];
const readout = document.getElementById('story-read');
const bar = document.getElementById('story-prog');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const C = {blue:'#3568fe', violet:'#7542f3', glow:'#6998ff', ink:'#eef2ff', mute:'#a8aec2', card:'#12131f', line:'#272a46', wa:'#25d366'};
let W = 0, H = 0, dpr = 1, target = 0, cur = 0, clock = 0, lastMove = 0, cap = -1, raf = 0, on = false;

const clamp = v => Math.max(0, Math.min(1, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const out = x => 1 - Math.pow(1 - x, 3);
const lerp = (a, b, k) => a + (b - a) * k;
// marcos da história
const T = {s1:[0, .2], s2:[.2, .46], phone:[.375, .47], s3:[.46, .74], s4:[.74, .98]};

function size(){
  const r = cv.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = r.width; H = r.height;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Sombras: no celular o shadowBlur do canvas pesa e gera falhas de pixel em alguns aparelhos.
// Lá usamos uma sombra simples (sem desfoque); no computador fica a sombra suave.
const LITE = matchMedia('(pointer: coarse)').matches || innerWidth <= 720;
function shade(col, blur, ox, oy){ if (LITE) return; ctx.shadowColor = col; ctx.shadowBlur = blur; ctx.shadowOffsetX = ox || 0; ctx.shadowOffsetY = oy || 0; }
function rr(x, y, w, h, r){ ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function glow(x, y, r, col, a){
  if (a <= 0 || r <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); ctx.globalAlpha = ga;
}
function grad(x0, y0, x1, y1){ const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, C.blue); g.addColorStop(1, C.violet); return g; }
function txt(t, x, y, size, col, weight, align, font){ ctx.font = `${weight || 500} ${size}px ${font || 'Inter'}, sans-serif`; ctx.fillStyle = col; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y); }

function bounce(x){
  const n = 7.5625, d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375;
  return n * (x -= 2.625 / d) * x + .984375;
}
// explosão do pop-up: onda de choque, faíscas e mini janelas saltando
function burst(x, y, M, k, sc){
  ctx.save();
  const R = Math.max(M.w, M.h) * (.55 + k * .7);
  ctx.globalAlpha = 1 - k;
  ctx.strokeStyle = C.glow; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(x, y, R * .95, R * .62, 0, 0, 6.283); ctx.stroke();
  ctx.globalAlpha = (1 - k) * .5; ctx.beginPath(); ctx.ellipse(x, y, R * .7, R * .45, 0, 0, 6.283); ctx.stroke();
  ctx.globalAlpha = 1 - k;
  glow(x, y, R, 'rgba(105,152,255,.45)', 1 - k);
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * 6.283 + i * .37, d = R * (.55 + (i % 4) * .14) * out(k);
    const px = x + Math.cos(a) * d * 1.25, py = y + Math.sin(a) * d * .8;
    ctx.fillStyle = i % 3 ? C.glow : C.violet;
    if (i % 5 === 0) { rr(px - 9 * sc, py - 6 * sc, 18 * sc, 12 * sc, 3 * sc); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(px - 6 * sc, py - 3 * sc, 9 * sc, 1.6 * sc); }
    else { ctx.beginPath(); ctx.arc(px, py, (2.6 - k * 1.6) * Math.max(1, sc), 0, 6.283); ctx.fill(); }
  }
  ctx.restore();
}

/* geometria da cena */
function geo(p){
  const v = innerWidth <= 720 || W < 520; // composição vertical (celular)
  const ph = v ? Math.min(H * .84, W * 1.55) : Math.min(H * .86, 560), pw = ph * .49;
  const P = {w:pw, h:ph, x:v ? (W - pw) / 2 : W - pw - Math.max(120, W * .17), y:(H - ph) / 2};
  let M, gate;
  if (v) {
    const big = {w:Math.min(W * .88, 340), h:Math.min(H * .36, 210)};
    big.x = (W - big.w) / 2; big.y = (H - big.h) * .42;
    // depois da busca, o mapa sobe e vai um pouco para a esquerda, abrindo espaço para o perfil logo abaixo
    const mid = {w:big.w, h:big.h, x:big.x, y:8};
    const L = (a, b, t) => ({x:lerp(a.x, b.x, t), y:lerp(a.y, b.y, t), w:lerp(a.w, b.w, t), h:lerp(a.h, b.h, t)});
    M = L(big, mid, ease(seg(p, .15, .19)));
    gate = {v:true, y:H * .74, a:W * .3, b:W * .7};
  } else {
    M = {x:8, y:H * .1, w:Math.min(W * .38, 300), h:Math.min(H * .44, 230)};
    gate = {v:false, x:lerp(M.x + M.w, P.x, .48), a:H * .37, b:H * .63};
  }
  const pin = {x:M.x + M.w * .6, y:M.y + M.h * .64};
  return {P, M, gate, pin, v};
}

function drawMap(g, p){
  const {M, pin} = g, s1 = seg(p, ...T.s1), sc = M.w / 300;
  // cai do céu, quica e abre como um pop-up
  const drop = seg(p, 0, .07), pop = seg(p, .062, .11);
  const fall = (1 - bounce(drop)) * -(M.y + M.h + 60);
  const k = pop > 0 && pop < 1 ? Math.sin(pop * Math.PI) : 0;
  const mcx = M.x + M.w / 2, mcy = M.y + M.h / 2;
  if (pop > 0 && pop < 1) burst(mcx, mcy, M, pop, sc);
  ctx.save();
  ctx.translate(mcx, mcy + fall); ctx.scale(1 + k * .1, 1 - k * .04 + (drop < 1 ? (1 - drop) * .0 : 0)); ctx.translate(-mcx, -mcy);
  // some por completo antes do celular entrar: nada fica por trás dele
  ctx.globalAlpha = (1 - seg(p, .235, .26)) * (drop > 0 ? 1 : .0);
  shade('rgba(0,0,0,.5)', 30, 0, 12);
  rr(M.x, M.y, M.w, M.h, 16 * sc); ctx.fillStyle = '#10111d'; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke();
  ctx.save(); rr(M.x, M.y, M.w, M.h, 16 * sc); ctx.clip();
  ctx.fillStyle = '#151628';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { rr(M.x + 8 * sc + i * M.w / 4, M.y + 52 * sc + j * (M.h - 52 * sc) / 3, M.w / 4 - 12 * sc, (M.h - 52 * sc) / 3 - 10 * sc, 4 * sc); ctx.fill(); }
  ctx.strokeStyle = '#23264a'; ctx.lineWidth = 9 * sc; ctx.beginPath();
  ctx.moveTo(M.x, M.y + M.h * .85); ctx.bezierCurveTo(M.x + M.w * .3, M.y + M.h * .6, M.x + M.w * .6, M.y + M.h * .95, M.x + M.w, M.y + M.h * .55); ctx.stroke();
  ctx.restore();
  // busca
  const q = 'dentista perto de mim', n = Math.floor(q.length * seg(s1, .55, .8));
  const sh = 32 * sc;
  rr(M.x + 10 * sc, M.y + 10 * sc, M.w - 20 * sc, sh, sh / 2); ctx.fillStyle = '#1b1d33'; ctx.fill();
  ctx.strokeStyle = 'rgba(105,152,255,.35)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.strokeStyle = C.mute; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(M.x + 26 * sc, M.y + 10 * sc + sh / 2 - 1, 5 * sc, 0, 6.283); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(M.x + 30 * sc, M.y + 10 * sc + sh / 2 + 3 * sc); ctx.lineTo(M.x + 34 * sc, M.y + 10 * sc + sh / 2 + 7 * sc); ctx.stroke();
  const caret = n < q.length && Math.floor(clock * 2.2) % 2 ? '|' : '';
  txt(q.slice(0, n) + caret, M.x + 40 * sc, M.y + 10 * sc + sh / 2, Math.max(10, 13 * sc), C.ink);
  for (const [fx, fy] of [[.2, .5], [.38, .86], [.84, .4], [.88, .8]]) {
    ctx.fillStyle = '#3a3d5c'; ctx.beginPath(); ctx.arc(M.x + M.w * fx, M.y + M.h * fy, 4.5 * sc, 0, 6.283); ctx.fill();
  }
  // seu pino acende
  const lit = seg(s1, .78, .98);
  if (lit > 0) {
    for (let k = 0; k < 3; k++) {
      const r = ((clock * .55 + k / 3) % 1) * 48 * sc * lit;
      ctx.strokeStyle = `rgba(105,152,255,${(1 - r / (48 * sc)) * .6})`; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(pin.x, pin.y, r, 0, 6.283); ctx.stroke();
    }
    glow(pin.x, pin.y - 10 * sc, 34 * sc, 'rgba(105,152,255,.75)', lit);
  }
  const pr = 12 * sc * (1 + .2 * out(lit));
  ctx.fillStyle = lit > 0 ? grad(pin.x - pr, pin.y - pr * 2.4, pin.x + pr, pin.y) : '#3a3d5c';
  ctx.beginPath(); ctx.moveTo(pin.x, pin.y);
  ctx.bezierCurveTo(pin.x - pr * 1.1, pin.y - pr * 1.2, pin.x - pr, pin.y - pr * 2.4, pin.x, pin.y - pr * 2.4);
  ctx.bezierCurveTo(pin.x + pr, pin.y - pr * 2.4, pin.x + pr * 1.1, pin.y - pr * 1.2, pin.x, pin.y); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(pin.x, pin.y - pr * 1.55, pr * .36, 0, 6.283); ctx.fill();
  // ficha da empresa: cartão demonstrativo (simulação, dados de exemplo, sem logos oficiais)
  // o perfil (cartão branco) é desenhado em drawProfile, fora do mapa, porque continua na cena depois
  ctx.restore();
}

// Cartão de resultado local, só ilustrativo. Tudo depende de p (via card/inner), então é reversível no scroll.
function star(x, y, r, fill){
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
// Desenha o cartão com o canto superior esquerdo em (0,0), na escala sc. rating vai de 0 a 5.
function cardBody(sc, inner, rating){
  const f = (v, m) => Math.max(m, v * sc);
  const cw = 176 * sc, ch = 98 * sc, pad = 10 * sc;
  if (LITE) { rr(2, 5, cw, ch, 10 * sc); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill(); }
  shade('rgba(0,0,0,.45)', 18, 0, 6);
  rr(0, 0, cw, ch, 10 * sc); ctx.fillStyle = '#f4f6ff'; ctx.fill();
  ctx.shadowColor = 'transparent';
  // selo de simulação
  const tag = 'SIMULAÇÃO', ts = f(7, 7);
  ctx.font = `700 ${ts}px "JetBrains Mono", monospace`; const tw = ctx.measureText(tag).width + 10 * sc;
  rr(cw - tw - 6 * sc, 6 * sc, tw, ts + 6 * sc, (ts + 6 * sc) / 2); ctx.fillStyle = '#e4e8ff'; ctx.fill();
  txt(tag, cw - tw / 2 - 6 * sc, 6 * sc + (ts + 6 * sc) / 2, ts, '#3568FE', 700, 'center', '"JetBrains Mono", monospace');
  txt('Sua Empresa', pad, 26 * sc, f(12, 10), '#0a0a14', 700, 'left', 'Sora');
  txt('Exemplo · Dentista · Centro', pad, 40 * sc, f(8.5, 7.5), '#5a607c', 500);
  // nota ilustrativa: sobe a cada etapa da trilha
  const sy = 54 * sc, nota = rating.toFixed(1).replace('.', ',');
  txt(nota, pad, sy + .5, f(9, 8), '#0a0a14', 700);
  const sx0 = pad + 22 * sc;
  for (let i = 0; i < 5; i++) {
    const x = sx0 + i * 10 * sc, fill = Math.max(0, Math.min(1, rating - i));
    star(x, sy, 4.2 * sc, '#cfd3e6');
    if (fill > 0) { ctx.save(); ctx.beginPath(); ctx.rect(x - 5 * sc, sy - 5 * sc, 10 * sc * fill, 10 * sc); ctx.clip(); star(x, sy, 4.2 * sc, '#f5b301'); ctx.restore(); }
  }
  txt('Aberto agora', sx0 + 50 * sc, sy, f(8.5, 7.5), '#13804a', 600);
  // ações
  const acts = ['Rota', 'Ligar', 'Site'], gap = 5 * sc, bw = (cw - pad * 2 - gap * 2) / 3, by = ch - 26 * sc, bh = 17 * sc;
  acts.forEach((t, i) => {
    const a = seg(inner, .35 + i * .15, .6 + i * .15);
    ctx.save(); ctx.globalAlpha *= .25 + .75 * a;
    const bx = pad + i * (bw + gap);
    rr(bx, by, bw, bh, bh / 2);
    if (i === 0) { ctx.fillStyle = '#3568FE'; ctx.fill(); } else { ctx.strokeStyle = '#3568FE'; ctx.lineWidth = 1; ctx.stroke(); }
    txt(t, bx + bw / 2, by + bh / 2 + .5, f(8.5, 7.5), i === 0 ? '#fff' : '#3568FE', 600, 'center');
    ctx.restore();
  });
}

// ===== Etapa 02: lista do serviço + perfil do Google em órbita =====
// Regras pedidas pelo dono: a lista é transparente (sem painel), fica exatamente no centro da cena,
// e o perfil gira por FORA dela, sem encostar em nenhum texto. Tudo é função de p (reversível).
const NOTAS = [1.5, 2.6, 3.8, 5];
const STEPS = [
  {k:'Começa aqui', t:'Perfil no Google', m:['Perfil no Google'], s:'GOOGLE MEU NEGÓCIO'},
  {k:'Ganha alcance', t:'Anúncios no Google e Instagram', m:['Anúncios no Google', 'e Instagram'], s:'TRÁFEGO PAGO'},
  {k:'Leva para', t:'Sua landing page', m:['Sua landing page'], s:'LANDING + HOSPEDAGEM'},
  {k:'Até onde chega', t:'Cliente chamando no WhatsApp', m:['Cliente chamando', 'no WhatsApp'], s:'CONVERSA E ORÇAMENTO'}
];
const HEAD = 'O CAMINHO DO SEU CLIENTE';

// tamanho do cartão do perfil (escala base) e escalas na órbita
function cardScale(g){
  const {M} = g;
  let sc0 = M.w / 300; sc0 = g.v ? Math.max(sc0, Math.min(1.05, (M.w * .9) / 176)) : Math.max(sc0, .95);
  return Math.min(sc0, (W - 16) / 176);
}
function orbitScales(g){ return g.v ? {back:.72, front:.72} : {back:.92, front:.92}; }

// Geometria da lista: mede os textos, centraliza o bloco inteiro (horizontal e vertical)
// e calcula uma órbita que nunca toca o bloco.
let _lg = null, _lgKey = '';
function listGeo(g){
  // o cálculo é pesado; só refaz quando o tamanho da cena muda
  const key = W + 'x' + H + (g.v ? 'v' : 'h') + Math.round(g.M.w) + (document.fonts ? document.fonts.status : '');
  if (_lg && _lgKey === key) return _lg;
  _lgKey = key; return (_lg = listGeoCalc(g));
}
function listGeoCalc(g){
  const small = g.v, gap = small ? 18 : 22;
  const fK = small ? 9.5 : 10.5, fT = small ? 12.5 : 15, fS = small ? 9 : 10, fH = small ? 9 : 10;
  const lh = fT + 2; // altura de linha do título (no celular os títulos longos quebram em 2 linhas)
  ctx.font = `600 ${fT}px Sora, sans-serif`;
  let tw = Math.max(...STEPS.flatMap(S => small ? S.m : [S.t]).map(t => ctx.measureText(t).width));
  ctx.font = `600 ${fS}px "JetBrains Mono", monospace`; tw = Math.max(tw, ...STEPS.map(S => ctx.measureText(S.s).width));
  ctx.font = `600 ${fH}px "JetBrains Mono", monospace`; const hwid = ctx.measureText(HEAD).width;
  const bw = Math.max(7 + gap + tw, hwid);
  const sc0 = cardScale(g), hw = 176 * sc0, hh = 98 * sc0, S0 = orbitScales(g);
  const extra = small ? lh : 0; // espaço da 2ª linha
  const top0 = 40, bot0 = 22 + extra, fadeB = small ? 34 : 64, pad = small ? 6 : 10, m = small ? 6 : 8;
  const Hs = H - fadeB;
  const bx = (W - bw) / 2;
  const box0 = {x:bx - pad, w:bw + 2 * pad};
  // cartão sempre inteiro e de frente, do mesmo tamanho: cabe ao lado da lista?
  const sideRoom = W - (small ? 2 : 4) - (box0.x + box0.w) - m;
  let s = Math.min(S0.front, sideRoom / hw);
  let dy;
  for (; s > .3; s *= .96) {
    dy = (Hs - 2 * (hh * s + m + 4) - (top0 + bot0 + 2 * pad)) / 3;
    if (dy >= (small ? 46 + extra : 54)) break;
  }
  dy = Math.min(Math.max(dy, small ? 46 + extra : 54), H * .17 + extra);
  const cw = hw * s, chh = hh * s;
  const bh = top0 + 3 * dy + bot0;
  const by = (Hs - bh) / 2;
  const box = {x:box0.x, y:by - pad, w:box0.w, h:bh + 2 * pad};
  const C = {x:bx + bw / 2, y:by + bh / 2};
  const yT = box.y - m - chh / 2, yB = box.y + box.h + m + chh / 2;
  const xR = box.x + box.w + m + cw / 2, xL = box.x - m - cw / 2;
  // contorno com o cartão inteiro: lado direito → sobe → passa por cima (por trás) →
  // desce pelo lado esquerdo → passa por baixo (pela frente) até o centro
  const K = [
    {x:xR, y:C.y, z:0}, {x:xR, y:yT, z:-.3}, {x:C.x, y:yT, z:-1}, {x:xL, y:yT, z:-.3},
    {x:xL, y:yB, z:.3}, {x:C.x, y:yB, z:1}
  ];
  const D = [0]; for (let i = 1; i < K.length; i++) D.push(D[i - 1] + Math.hypot(K[i].x - K[i - 1].x, K[i].y - K[i - 1].y));
  const path = (u) => {
    const d = Math.max(0, Math.min(1, u)) * D[D.length - 1];
    let i = 1; while (i < K.length - 1 && D[i] < d) i++;
    const a = K[i - 1], b = K[i], t = (d - D[i - 1]) / (D[i] - D[i - 1] || 1);
    return {cx:lerp(a.x, b.x, t), cy:lerp(a.y, b.y, t), wf:1, s, z:lerp(a.z, b.z, t)};
  };
  const x = bx + 7, y0 = by + top0;
  return {small, gap, fK, fT, fS, fH, lh, x, lx:x + gap, nodes:[0, 1, 2, 3].map(i => ({x, y:y0 + i * dy})), C, box, bx, by, bw, bh, path, hw, hh, sc0, S:{back:s, front:s}};
}

function trailState(g, p){
  const G = listGeo(g), n0 = G.nodes[0];
  const pts = [{x:n0.x, y:n0.y - 24}, ...G.nodes];
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const t = ease(seg(p, .27, .33)), head = t * L[L.length - 1];
  const on = G.nodes.map((n, i) => seg(head, L[i + 1] - 8, L[i + 1] + 4));
  return {G, nodes:G.nodes, pts, L, t, head, on};
}

// linha do tempo do perfil (p):
// .19–.22 aparece embaixo do mapa | .235–.265 vai para a direita (de perfil) enquanto o mapa some
// .27–.33 dá a volta: direita → por trás (em cima) → esquerda → pela frente (embaixo), junto com a lista
// .33–.343 espera embaixo enquanto a lista some | .343–.351 sobe ao centro | .351–.358 zoom in | .358–.366 zoom out e vira luz
function drawProfile(g, p, layer){
  const {M, pin} = g, lit = seg(seg(p, 0, .2), .78, .98);
  const show = g.v ? seg(p, .19, .22) : seg(lit, .55, 1);
  if (show <= 0 || p >= .366) return;
  const inner = g.v ? seg(p, .2, .25) : seg(lit, .7, 1);
  const st = trailState(g, p), G = st.G, {hw, hh, sc0, S} = G;
  const home = {x:Math.max(6 + hw / 2, Math.min(M.x + M.w / 2, W - hw / 2 - 6)), y:M.y + M.h + 14 + hh / 2};
  let x, y, k, wf = 1, z = 1;
  if (p < .265) {
    const a = ease(seg(p, .235, .265)), r = G.path(0);
    x = lerp(home.x, r.cx, a); y = lerp(home.y, r.cy, a); k = lerp(1, r.s, a); wf = lerp(1, r.wf, a); z = 1;
  } else if (p < .33) {
    const r = G.path(ease(seg(p, .27, .33)));
    x = r.cx; y = r.cy; k = r.s; wf = r.wf; z = r.z;
  } else if (p < .343) {
    const r = G.path(1); x = r.cx; y = r.cy; k = r.s; z = 1;
  } else {
    // sobe ao centro, dá um zoom in e logo em seguida um zoom out até virar a luz
    const r = G.path(1), a = ease(seg(p, .343, .351));
    const zin = Math.min(1.35, (W - 16) / (G.hw * r.s));
    x = r.cx; y = lerp(r.cy, G.C.y, a); z = 1;
    k = r.s * lerp(1, zin, ease(seg(p, .351, .358))) * (1 - ease(seg(p, .358, .366)) * .96);
  }
  const front = z >= 0;
  if ((layer === 'front') !== front) return;
  let rating = 1;
  st.on.forEach((o, i) => { rating = lerp(rating, NOTAS[i], o); });
  ctx.save();
  const lightK = seg(p, .359, .366);
  if (lightK > 0) glow(x, y, (g.v ? 40 : 60) * lightK + 10, 'rgba(200,215,255,.9)', lightK);
  ctx.globalAlpha = out(show) * (front ? 1 : .7) * (1 - ease(seg(p, .362, .366)));
  // ligação do pino até o perfil, só enquanto está em casa
  if (p < .25) {
    ctx.save(); ctx.globalAlpha *= (1 - seg(p, .235, .25));
    ctx.strokeStyle = 'rgba(105,152,255,.7)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(pin.x, pin.y + 3); ctx.lineTo(x, y - hh * k / 2); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
  }
  // de perfil nos lados: o cartão "gira" e fica fino, como se desse a volta na lista
  ctx.translate(x, y + (1 - out(show)) * 14); ctx.scale(k * wf, k); ctx.translate(-hw / 2, -hh / 2);
  cardBody(sc0, inner, rating);
  if (!front) { rr(0, 0, hw, hh, 10 * sc0); ctx.fillStyle = 'rgba(5,8,23,.3)'; ctx.fill(); }
  ctx.restore();
}

function drawTrail(g, p){
  const vis = seg(p, .262, .28) * (1 - seg(p, .333, .348));
  if (vis <= 0) return;
  const st = trailState(g, p), G = st.G, {pts, L, t, head} = st;
  const at = (d) => { for (let i = 1; i < pts.length; i++) if (d <= L[i]) { const k = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); return {x:lerp(pts[i - 1].x, pts[i].x, k), y:lerp(pts[i - 1].y, pts[i].y, k)}; } return pts[pts.length - 1]; };
  ctx.save(); ctx.globalAlpha = vis;
  txt(HEAD, G.bx + G.bw / 2, G.by + 6, G.fH, '#7f8bb0', 600, 'center', '"JetBrains Mono", monospace');
  // trilha base, discreta
  ctx.strokeStyle = 'rgba(163,174,201,.22)'; ctx.lineWidth = 1.5; ctx.setLineDash([2, 5]);
  ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke(); ctx.setLineDash([]);
  // parte já percorrida
  ctx.strokeStyle = 'rgba(105,152,255,.85)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) { if (L[i] <= head) ctx.lineTo(pts[i].x, pts[i].y); else { const q = at(head); ctx.lineTo(q.x, q.y); break; } }
  ctx.stroke();
  G.nodes.forEach((n, i) => {
    const on = st.on[i], show = seg(head, L[i + 1] - 60, L[i + 1]);
    if (on > 0) glow(n.x, n.y, 22, 'rgba(105,152,255,.6)', on);
    ctx.beginPath(); ctx.arc(n.x, n.y, 7, 0, 6.283); ctx.fillStyle = on > .5 ? '#3568FE' : '#0c1430'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = on > .5 ? '#9fb8ff' : 'rgba(163,174,201,.5)'; ctx.stroke();
    if (on > .5) { ctx.beginPath(); ctx.arc(n.x, n.y, 2.4, 0, 6.283); ctx.fillStyle = '#fff'; ctx.fill(); }
    if (show <= 0) return;
    const S = STEPS[i]; ctx.save(); ctx.globalAlpha *= .35 + .65 * show; ctx.translate((1 - show) * 8, 0);
    txt(S.k.toUpperCase(), G.lx, n.y - (G.small ? 15 : 18), G.fK, i === 3 ? '#7ee2a8' : '#8fb0ff', 600, 'left', '"JetBrains Mono", monospace');
    const lines = G.small ? S.m : [S.t];
    lines.forEach((ln, j) => txt(ln, G.lx, n.y + 1 + j * G.lh, G.fT, '#F5F7FF', 600, 'left', 'Sora'));
    txt(S.s, G.lx, n.y + (lines.length - 1) * G.lh + (G.small ? 16 : 19), G.fS, '#7f8bb0', 500, 'left', '"JetBrains Mono", monospace');
    ctx.restore();
  });
  if (t > 0 && t < 1) { const q = at(head); photon(q.x, q.y, 1, 0); }
  ctx.restore();
}

// a luz nasce onde o perfil se desfez (centro) e segue para o celular
function drawTravel(g, p){
  const k = seg(p, .365, .392);
  if (k <= 0 || k >= 1) return;
  const {P} = g, n = listGeo(g).C, tx = P.x + P.w / 2, ty = P.y + P.h * .42;
  const e = ease(k);
  ctx.save(); ctx.globalAlpha = 1 - seg(k, .8, 1);
  photon(lerp(n.x, tx, e), lerp(n.y, ty, e), 1, 0);
  ctx.restore();
}

function photon(x, y, k, ang){
  // só o ponto de luz: a cauda ondulada ("cobrinha") foi removida a pedido do usuário
  glow(x, y, 20, 'rgba(200,215,255,.95)', 1);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 6.283); ctx.fill();
}


/* mão segurando o celular (mão esquerda): palma e dedos por trás, polegar pousado na frente.
   Cada dedo é um tubo afinando, com sombreamento cilíndrico, oclusão perto do aparelho e luz de borda azul. */
const SK = {hi:'#f3cfb4', base:'#dca487', mid:'#c4876a', lo:'#97593f', deep:'#5e3424'};
function bez(p0, p1, p2, p3, t){ const u = 1 - t; return u*u*u*p0 + 3*u*u*t*p1 + 3*u*t*t*p2 + t*t*t*p3; }
// tubo ao longo de uma curva cúbica, raio r0 na base e r1 na ponta, com ponta arredondada
function tubePath(c, r0, r1){
  const N = 26, L = [], R = [];
  let nx = 0, ny = 0, ex = 0, ey = 0, dx = 1, dy = 0;
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = bez(c[0], c[2], c[4], c[6], t), y = bez(c[1], c[3], c[5], c[7], t);
    const t2 = Math.min(1, t + .01), t1 = Math.max(0, t - .01);
    dx = bez(c[0], c[2], c[4], c[6], t2) - bez(c[0], c[2], c[4], c[6], t1); dy = bez(c[1], c[3], c[5], c[7], t2) - bez(c[1], c[3], c[5], c[7], t1);
    const d = Math.hypot(dx, dy) || 1; nx = -dy / d; ny = dx / d;
    // um leve inchaço nas articulações deixa o dedo menos "salsicha"
    const r = lerp(r0, r1, t) * (1 + .05 * Math.sin(t * Math.PI * 2.2));
    L.push([x + nx * r, y + ny * r]); R.push([x - nx * r, y - ny * r]); ex = x; ey = y;
  }
  ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
  for (const q of L) ctx.lineTo(q[0], q[1]);
  const a = Math.atan2(ny, nx);
  ctx.arc(ex, ey, r1, a, a - Math.PI, true);
  for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
  return {ex, ey, nx, ny, ang: Math.atan2(dy, dx)};
}
// sombreamento cilíndrico: claro de um lado, escuro do outro, faixa de brilho perto da luz
function cyl(cx, cy, nx, ny, r, flip){
  const s = flip ? -1 : 1, g = ctx.createLinearGradient(cx + nx * r * s, cy + ny * r * s, cx - nx * r * s, cy - ny * r * s);
  g.addColorStop(0, SK.mid); g.addColorStop(.18, SK.hi); g.addColorStop(.34, SK.base); g.addColorStop(.72, SK.mid); g.addColorStop(.92, SK.lo); g.addColorStop(1, SK.deep);
  return g;
}
function digit(c, r0, r1, flip, shadeB){
  ctx.save();
  shade('rgba(40,18,10,.45)', shadeB ?? 10, 0, 2);
  const mx = bez(c[0], c[2], c[4], c[6], .6), my = bez(c[1], c[3], c[5], c[7], .6);
  const e = tubePath(c, r0, r1);
  ctx.fillStyle = cyl(mx, my, e.nx, e.ny, (r0 + r1) / 2, flip); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.clip();
  // luz azul de borda vinda da cena
  ctx.globalCompositeOperation = 'source-atop';
  const s = flip ? -1 : 1, rim = ctx.createLinearGradient(mx + e.nx * r0 * s, my + e.ny * r0 * s, mx, my);
  rim.addColorStop(0, 'rgba(120,160,255,.35)'); rim.addColorStop(.35, 'rgba(120,160,255,0)');
  ctx.fillStyle = rim; ctx.fillRect(mx - r0 * 6, my - r0 * 6, r0 * 12, r0 * 12);
  ctx.restore();
  return e;
}
function crease(c, t, r, a){
  const x = bez(c[0], c[2], c[4], c[6], t), y = bez(c[1], c[3], c[5], c[7], t);
  const x2 = bez(c[0], c[2], c[4], c[6], t + .02), y2 = bez(c[1], c[3], c[5], c[7], t + .02);
  const d = Math.hypot(x2 - x, y2 - y) || 1, nx = -(y2 - y) / d, ny = (x2 - x) / d;
  ctx.save(); ctx.strokeStyle = `rgba(94,52,36,${a || .28})`; ctx.lineWidth = Math.max(.8, r * .08); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + nx * r * .7, y + ny * r * .7); ctx.quadraticCurveTo(x + (x2 - x) * 4, y + (y2 - y) * 4, x - nx * r * .7, y - ny * r * .7); ctx.stroke(); ctx.restore();
}
function handBack(P){
  const {x, y, w, h} = P;
  // palma e punho: base do polegar aparece embaixo, à esquerda; o resto some para fora do quadro
  ctx.save();
  shade('rgba(6,5,18,.6)', 40, 0, 18);
  const g = ctx.createRadialGradient(x + w * .05, y + h * .86, w * .05, x + w * .3, y + h * 1.05, w * .95);
  g.addColorStop(0, SK.hi); g.addColorStop(.35, SK.base); g.addColorStop(.75, SK.mid); g.addColorStop(1, SK.lo);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + w * .2, y + h * .7);
  ctx.bezierCurveTo(x - w * .1, y + h * .72, x - w * .2, y + h * .86, x - w * .12, y + h * .98);
  ctx.bezierCurveTo(x - w * .05, y + h * 1.08, x + w * .08, y + h * 1.2, x + w * .12, y + h * 1.45);
  ctx.lineTo(x + w * .92, y + h * 1.45);
  ctx.bezierCurveTo(x + w * .95, y + h * 1.2, x + w * 1.05, y + h * 1.02, x + w * 1.02, y + h * .86);
  ctx.bezierCurveTo(x + w * .98, y + h * .72, x + w * .6, y + h * .66, x + w * .2, y + h * .7);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  // dobra entre a base do polegar e a palma
  ctx.strokeStyle = 'rgba(94,52,36,.3)'; ctx.lineWidth = Math.max(1, w * .008); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + w * .02, y + h * 1.04); ctx.quadraticCurveTo(x + w * .14, y + h * 1.12, x + w * .2, y + h * 1.3); ctx.stroke();
  ctx.restore();
  // quatro dedos dobrados por trás do aparelho; aparece o trecho que passa da borda direita
  const F = [[.405, .135, .2, .02], [.52, .14, .24, .05], [.632, .132, .22, .08], [.735, .112, .15, .12]];
  for (let i = F.length - 1; i >= 0; i--) {
    const [fy, r, len, dip] = F[i], R0 = w * r / 2, by = y + h * fy;
    const c = [x + w * .55, by - h * .01, x + w * .85, by - h * .018, x + w + w * len * .55, by - h * .012, x + w + w * len, by + h * dip * .12];
    digit(c, R0 * 1.05, R0 * .88, false, 5);
    crease(c, .74, R0 * .9, .22);
  }
}
function handFront(P){
  const {x, y, w, h} = P;
  // sombra que o aparelho joga sobre os dedos, junto da borda direita
  ctx.save();
  const sh = ctx.createLinearGradient(x + w, 0, x + w + w * .09, 0);
  sh.addColorStop(0, 'rgba(10,8,24,.55)'); sh.addColorStop(1, 'rgba(10,8,24,0)');
  ctx.fillStyle = sh; ctx.fillRect(x + w - 1, y + h * .3, w * .09, h * .55);
  ctx.restore();
  // polegar: sobe pela lateral esquerda e pousa na moldura, com unha à vista
  const c = [x - w * .1, y + h * 1.2, x - w * .24, y + h * .8, x - w * .08, y + h * .64, x + w * .085, y + h * .575];
  ctx.save(); shade('rgba(4,4,16,.5)', 16, 5, 7);
  tubePath(c, w * .12, w * .066); ctx.fillStyle = SK.base; ctx.fill(); ctx.restore();
  const e = digit(c, w * .12, w * .066, true, 0);
  crease(c, .55, w * .085, .3);
  // unha
  ctx.save();
  ctx.translate(e.ex, e.ey); ctx.rotate(e.ang);
  const nl = w * .072, nw = w * .046;
  const ng = ctx.createLinearGradient(0, -nw, 0, nw);
  ng.addColorStop(0, '#f6d6c8'); ng.addColorStop(.45, '#eebba6'); ng.addColorStop(1, '#d39a84');
  ctx.fillStyle = ng; rr(-nl * 1.02, -nw * .55, nl, nw * 1.1, nw * .5); ctx.fill();
  ctx.fillStyle = 'rgba(255,245,238,.75)'; rr(-nl * .2, -nw * .5, nl * .18, nw, nw * .45); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(-nl * .55, -nw * .22, nl * .26, nw * .09, 0, 0, 6.283); ctx.fill();
  ctx.strokeStyle = 'rgba(120,64,48,.35)'; ctx.lineWidth = 1; rr(-nl * 1.02, -nw * .55, nl, nw * 1.1, nw * .5); ctx.stroke();
  ctx.restore();
}

function drawPhone(g, p){
  const app = out(seg(p, ...T.phone));
  if (app <= 0) return;
  const {P} = g, s3 = seg(p, ...T.s3), s4 = seg(p, ...T.s4);
  const cx = P.x + P.w / 2, cy = P.y + P.h / 2, sc = lerp(.92, 1, app);
  // leve inclinação e respiro: o aparelho parece estar na mão, não colado na tela
  const tilt = lerp(-.12, -.045, ease(app)) + Math.sin(clock * .7) * .006, bob = Math.sin(clock * .9) * 2.5;
  ctx.save();
  ctx.globalAlpha = app;
  ctx.translate(cx, cy + (1 - app) * 40 + bob); ctx.rotate(tilt); ctx.scale(sc, sc); ctx.translate(-cx, -cy);
  // luz da tela vazando no ambiente
  const lit = seg(s3, .08, .3) * (1 - seg(s4, .2, .42));
  glow(cx, cy, P.h * .7, 'rgba(53,104,254,.26)', 1);
  if (lit > 0) glow(cx, cy - P.h * .05, P.h * .55, 'rgba(210,222,255,.16)', lit);
  handBack(P);
  const R = P.w * .15;
  // espessura: lateral do aparelho aparecendo à direita
  ctx.save(); shade('rgba(0,0,0,.65)', 50, 14, 26);
  rr(P.x + 4, P.y + 3, P.w, P.h, R); ctx.fillStyle = '#16182a'; ctx.fill(); ctx.restore();
  const side = ctx.createLinearGradient(P.x + P.w - 6, 0, P.x + P.w + 5, 0);
  side.addColorStop(0, '#2b2f45'); side.addColorStop(.5, '#7d84a3'); side.addColorStop(1, '#30344a');
  rr(P.x + 4, P.y + 3, P.w, P.h, R); ctx.fillStyle = side; ctx.fill();
  // moldura em titânio escovado
  rr(P.x, P.y, P.w, P.h, R);
  const edge = ctx.createLinearGradient(P.x, P.y, P.x + P.w, P.y + P.h * .3);
  edge.addColorStop(0, '#c3c8dc'); edge.addColorStop(.05, '#5a6079'); edge.addColorStop(.3, '#3a3e54'); edge.addColorStop(.62, '#2c3043'); edge.addColorStop(.94, '#575d78'); edge.addColorStop(1, '#b9bfd6');
  ctx.fillStyle = edge; ctx.fill();
  // brilho especular que corre pela moldura conforme a rolagem
  ctx.save(); rr(P.x, P.y, P.w, P.h, R); ctx.clip();
  const sp = lerp(-.3, 1.3, (p * 2.2) % 1), spg = ctx.createLinearGradient(P.x, P.y + P.h * (sp - .15), P.x, P.y + P.h * (sp + .15));
  spg.addColorStop(0, 'rgba(255,255,255,0)'); spg.addColorStop(.5, 'rgba(235,240,255,.35)'); spg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = spg; ctx.fillRect(P.x, P.y, P.w, P.h); ctx.restore();
  rr(P.x + 2.2, P.y + 2.2, P.w - 4.4, P.h - 4.4, R * .93); ctx.fillStyle = '#05060c'; ctx.fill();
  rr(P.x + .5, P.y + .5, P.w - 1, P.h - 1, R); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.stroke();
  // botões laterais com volume
  const btn = (bx, by, bh) => { const bg = ctx.createLinearGradient(bx, 0, bx + 4, 0); bg.addColorStop(0, '#9aa0b8'); bg.addColorStop(1, '#3a3e54'); ctx.fillStyle = bg; rr(bx, by, 3.5, bh, 1.8); ctx.fill(); };
  btn(P.x - 3, P.y + P.h * .17, P.h * .045); btn(P.x - 3, P.y + P.h * .24, P.h * .075); btn(P.x - 3, P.y + P.h * .33, P.h * .075); btn(P.x + P.w - .5, P.y + P.h * .27, P.h * .11);
  const m = P.w * .045, X = P.x + m, Y = P.y + m, w = P.w - m * 2, h = P.h - m * 2, u = w / 100;
  ctx.save(); rr(X, Y, w, h, P.w * .12); ctx.clip();
  ctx.fillStyle = '#0b0c18'; ctx.fillRect(X, Y, w, h);
  const top = 13 * u;
  // ===== landing page =====
  const lp = 1 - ease(seg(s4, .2, .42));
  if (lp > 0) {
    ctx.save(); ctx.translate(-(1 - lp) * w * .3, 0);
    const b = k => out(seg(s3, k, k + .16));
    ctx.globalAlpha = app * lp * b(.08); ctx.fillStyle = '#f6f7fb'; ctx.fillRect(X, Y, w, h);
    ctx.globalAlpha = app * lp * b(.12);
    txt('Clínica Sorriso', X + 7 * u, Y + top + 8 * u, Math.max(8, 5 * u), '#121426', 700, 'left', 'Sora');
    ctx.fillStyle = '#121426'; for (let i = 0; i < 3; i++) ctx.fillRect(X + w - 13 * u, Y + top + (5.5 + i * 2.4) * u, 6 * u, .9 * u);
    ctx.globalAlpha = app * lp * b(.22);
    rr(X + 6 * u, Y + top + 17 * u, w - 12 * u, 44 * u, 4 * u); ctx.fillStyle = grad(X, Y + top + 17 * u, X + w, Y + top + 61 * u); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(X + w * .5, Y + top + 39 * u, 9 * u, 0, 6.283); ctx.fill();
    ctx.fillStyle = grad(X + w * .45, Y, X + w * .55, Y); ctx.beginPath(); ctx.arc(X + w * .5, Y + top + 39 * u, 4 * u, 0, 6.283); ctx.fill();
    ctx.globalAlpha = app * lp * b(.36);
    const fs = Math.max(9, 7.2 * u);
    txt('Seu sorriso em', X + 7 * u, Y + top + 71 * u, fs, '#121426', 700, 'left', 'Sora');
    txt('boas mãos', X + 7 * u, Y + top + 80 * u, fs, '#121426', 700, 'left', 'Sora');
    ctx.fillStyle = '#c9cbe0';
    for (let i = 0; i < 3; i++) { rr(X + 7 * u, Y + top + (89 + i * 5.5) * u, (w - (14 + i * 14) * u) * b(.46), 2.6 * u, 1.3 * u); ctx.fill(); }
    ctx.globalAlpha = app * lp * b(.52);
    txt('★★★★★  Google', X + 7 * u, Y + top + 110 * u, Math.max(7, 4 * u), '#4a4f6b', 600);
    const bt = b(.6);
    ctx.globalAlpha = app * lp * bt;
    const bx = X + 7 * u, by = Y + top + 118 * u, bw = w - 14 * u, bh = 14 * u;
    if (bt > .95 && s4 < .2) glow(bx + bw / 2, by + bh / 2, bw * .55, 'rgba(37,211,102,.5)', .55 + .45 * Math.sin(clock * 4));
    rr(bx, by, bw, bh, bh / 2); ctx.fillStyle = C.wa; ctx.fill();
    txt('Agendar pelo WhatsApp', bx + bw / 2, by + bh / 2, Math.max(8, 4.6 * u), '#fff', 700, 'center');
    const tap = seg(s4, 0, .2);
    if (tap > 0 && tap < 1) {
      ctx.globalAlpha = app * (1 - tap);
      ctx.strokeStyle = 'rgba(18,20,38,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx + bw * .62, by + bh / 2, 6 + tap * 24, 0, 6.283); ctx.stroke();
      ctx.fillStyle = 'rgba(18,20,38,.35)'; ctx.beginPath(); ctx.arc(bx + bw * .62, by + bh / 2, 7, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }
  // colapso: o fóton vira a tela
  const col = seg(s3, 0, .12);
  if (col > 0 && col < 1) { ctx.globalAlpha = app; glow(X + w / 2, Y + h * .42, w * (.25 + col * 1.1), 'rgba(225,232,255,.98)', 1 - col); }
  // ===== WhatsApp =====
  const wa = out(seg(s4, .2, .42));
  if (wa > 0) {
    ctx.save(); ctx.translate((1 - wa) * w, 0); ctx.globalAlpha = app;
    ctx.fillStyle = '#0b141a'; ctx.fillRect(X, Y, w, h);
    ctx.fillStyle = '#1f2c34'; ctx.fillRect(X, Y, w, top + 16 * u);
    ctx.fillStyle = grad(X, Y, X + 12 * u, Y + 12 * u); ctx.beginPath(); ctx.arc(X + 12 * u, Y + top + 8 * u, 5.5 * u, 0, 6.283); ctx.fill();
    txt('Clínica Sorriso', X + 21 * u, Y + top + 5.5 * u, Math.max(8, 4.8 * u), C.ink, 600);
    txt('online', X + 21 * u, Y + top + 11 * u, Math.max(7, 3.6 * u), '#8696a0');
    const bub = (k0, k1, right, lines, bg) => {
      const a = out(seg(s4, k0, k1));
      if (a <= 0) return;
      ctx.globalAlpha = app * a;
      const fs = Math.max(8, 4.3 * u), lh = fs * 1.35, bw = 68 * u, bh = lines.length * lh + 8 * u;
      const by = Y + top + (right ? 66 : 28) * u + (1 - a) * 10;
      const bx = right ? X + w - bw - 5 * u : X + 5 * u;
      rr(bx, by, bw, bh, 3 * u); ctx.fillStyle = bg; ctx.fill();
      lines.forEach((l, i) => txt(l, bx + 4 * u, by + 3 * u + lh * (i + .5), fs, C.ink));
      txt(right ? '09:41 ✓✓' : '09:40', bx + bw - 3 * u, by + bh - 3 * u, Math.max(6, 2.9 * u), right ? '#53bdeb' : '#8696a0', 500, 'right');
    };
    // indicador de mensagem nova no topo da conversa
    const nm = seg(s4, .3, .4) * (1 - seg(s4, .5, .58));
    if (nm > 0) {
      ctx.globalAlpha = app * nm; rr(X + w / 2 - 16 * u, Y + top + 19 * u, 32 * u, 6 * u, 3 * u); ctx.fillStyle = 'rgba(37,211,102,.18)'; ctx.fill();
      txt('1 mensagem nova', X + w / 2, Y + top + 22 * u, Math.max(6, 3 * u), '#7ee2a8', 600, 'center');
    }
    bub(.36, .55, false, ['Olá! Gostaria de saber', 'mais sobre os serviços.'], '#202c33');
    // a resposta é o resultado: ganha um pulso de luz quando chega
    const hl = seg(s4, .66, .8) * (1 - seg(s4, .9, 1) * .5);
    if (hl > 0) { ctx.globalAlpha = app * hl; glow(X + w - 39 * u, Y + top + 73 * u, 46 * u, 'rgba(37,211,102,.35)', 1); }
    bub(.55, .74, true, ['Olá! Seja bem-vindo.', 'Como podemos ajudar?'], '#005c4b');
    if (hl > 0) { ctx.globalAlpha = app * hl * .9; const f2 = Math.max(8, 4.3 * u); rr(X + w - 73 * u, Y + top + 66 * u, 68 * u, f2 * 2.7 + 8 * u, 3 * u); ctx.strokeStyle = 'rgba(126,226,168,.8)'; ctx.lineWidth = 1.2; ctx.stroke(); }
    // o fóton termina aqui: se desfaz em pontos de luz em volta da conversa
    const ds = seg(s4, .8, 1);
    if (ds > 0 && ds < 1) {
      for (let k = 0; k < 22; k++) {
        const a = k * 2.399, r = (8 + (k % 5) * 6) * u * (.3 + ds * 1.1), cx2 = X + w - 39 * u, cy2 = Y + top + 77 * u;
        ctx.globalAlpha = app * (1 - ds) * .9;
        glow(cx2 + Math.cos(a) * r * 1.4, cy2 + Math.sin(a) * r, 3 * u * (1 - ds * .5), k % 3 ? 'rgba(160,190,255,.95)' : 'rgba(150,120,255,.95)', 1);
      }
    }
    ctx.restore();
  }
  // o fóton sai do botão tocado e sobe pela tela: a luz vira a mensagem
  const fly = seg(s4, .04, .26);
  if (fly > 0 && fly < 1) {
    const k = ease(fly), fx = lerp(X + 7 * u + (w - 14 * u) * .62, X + w * .5, k), fy = lerp(Y + top + 125 * u, Y + top + 30 * u, k) - Math.sin(k * Math.PI) * 10 * u;
    ctx.globalAlpha = app * (1 - seg(fly, .8, 1));
    glow(fx, fy, 22 * u, 'rgba(37,211,102,.55)', 1); glow(fx, fy, 9 * u, 'rgba(235,255,245,.95)', 1);
    for (let t = 1; t < 7; t++) { const kk = ease(Math.max(0, fly - t * .025)); glow(lerp(X + 7 * u + (w - 14 * u) * .62, X + w * .5, kk), lerp(Y + top + 125 * u, Y + top + 30 * u, kk) - Math.sin(kk * Math.PI) * 10 * u, 6 * u, 'rgba(120,230,170,.5)', 1 - t / 7); }
  }
  // barra de status
  ctx.globalAlpha = app;
  const light = lp > .5 && seg(s3, .08, .24) > .5 && wa < .5;
  const sc2 = light ? '#121426' : C.ink;
  txt('9:41', X + 9 * u, Y + 6.5 * u, Math.max(7, 4 * u), sc2, 600);
  ctx.fillStyle = sc2; rr(X + w - 15 * u, Y + 4.8 * u, 8 * u, 3.6 * u, 1 * u); ctx.fill();
  // reflexo do vidro
  const gs = (p - .34) * 1.4, gl = ctx.createLinearGradient(X - w * .4 + gs * w, Y, X + w * .5 + gs * w, Y + h * .6);
  gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(.42, 'rgba(255,255,255,.07)'); gl.addColorStop(.5, 'rgba(255,255,255,.12)'); gl.addColorStop(.51, 'rgba(255,255,255,.035)'); gl.addColorStop(.75, 'rgba(255,255,255,0)');
  ctx.globalAlpha = app; ctx.fillStyle = gl; ctx.fillRect(X, Y, w, h);
  // vinheta interna do vidro
  const vg = ctx.createRadialGradient(X + w / 2, Y + h / 2, h * .3, X + w / 2, Y + h / 2, h * .62);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.16)'); ctx.fillStyle = vg; ctx.fillRect(X, Y, w, h);
  ctx.restore();
  rr(cx - P.w * .13, P.y + m + 2 * u, P.w * .26, 6 * u, 3 * u); ctx.fillStyle = '#000'; ctx.fill();
  ctx.fillStyle = '#0d1430'; ctx.beginPath(); ctx.arc(cx + P.w * .085, P.y + m + 5 * u, 1.6 * u, 0, 6.283); ctx.fill();
  handFront(P);
  ctx.restore();
  // selos
  const badge = out(seg(s4, .62, .9));
  if (badge > 0) {
    ctx.save(); ctx.globalAlpha = badge;
    const bw = 160, bx = g.v ? Math.max(8, P.x - bw * .55) : P.x - bw - 28, by = g.v ? P.y + P.h * .62 : P.y + P.h * .2;
    shade('rgba(53,104,254,.5)', 24);
    rr(bx, by + (1 - badge) * 14, bw, 44, 22); ctx.fillStyle = grad(bx, by, bx + bw, by); ctx.fill();
    ctx.shadowColor = 'transparent';
    txt('+1 novo contato', bx + bw / 2, by + 22 + (1 - badge) * 14, 14, '#fff', 700, 'center');
    ctx.restore();
  }
}

function draw(p){
  ctx.clearRect(0, 0, W, H);
  const g = geo(p);
  drawMap(g, p); drawProfile(g, p, 'back'); drawTrail(g, p); drawProfile(g, p, 'front'); drawTravel(g, p); drawPhone(g, p);
  // suaviza o corte na base do quadro
  ctx.save(); ctx.globalCompositeOperation = 'destination-out';
  const f = ctx.createLinearGradient(0, H - 70, 0, H);
  f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.fillStyle = f; ctx.fillRect(0, H - 70, W, 70); ctx.restore();
}

const GS = window.gsap && window.ScrollTrigger && !reduce;
const state = {p: 0};
function showCap(i, first){
  if (!GS) { caps.forEach((c, k) => c.classList.toggle('on', k === i)); return; }
  caps.forEach((c, k) => {
    c.classList.toggle('on', k === i);
    if (k === i) {
      gsap.killTweensOf(c); gsap.set(c, {autoAlpha: 1, y: 0});
      gsap.fromTo(c.children, {y: 26, autoAlpha: 0}, {y: 0, autoAlpha: 1, duration: first ? .01 : .75, stagger: .07, ease: 'power3.out', overwrite: true});
    } else if (c.style.visibility !== 'hidden') {
      gsap.to(c, {autoAlpha: 0, y: -18, duration: .3, ease: 'power2.in', overwrite: true});
    }
  });
}
function ui(p){
  const i = p < T.s2[0] ? 0 : p < T.s3[0] ? 1 : p < T.s4[0] ? 2 : 3;
  if (i !== cap) { const first = cap < 0; cap = i; showCap(i, first); steps.forEach((s, k) => { s.classList.toggle('on', k < i); s.classList.toggle('now', k === i); }); }
  if (bar) bar.style.transform = `scaleX(${p.toFixed(4)})`;
  if (readout) readout.textContent = p.toFixed(2);
  sec.classList.toggle('playing', performance.now() - lastMove < 250 && p > 0 && p < 1);
}

function read(){
  const r = sec.getBoundingClientRect(), stage = sec.firstElementChild.getBoundingClientRect();
  const span = r.height - stage.height;
  return clamp((stage.top - r.top) / (span || 1) * 1.04);
}

function loop(now){
  clock = now / 1000;
  if (GS) {
    if (Math.abs(state.p - cur) > 1e-4) lastMove = now;
    cur = state.p;
  } else {
    const t = read();
    if (Math.abs(t - target) > 1e-4) lastMove = now;
    target = t;
    cur += (target - cur) * .14;
    if (Math.abs(target - cur) < 1e-4) cur = target;
  }
  draw(cur); ui(cur);
  raf = requestAnimationFrame(loop);
}
function startLoop(){ if (on) return; on = true; raf = requestAnimationFrame(loop); }
function stopLoop(){ on = false; cancelAnimationFrame(raf); }

// esconde o botão flutuante do WhatsApp enquanto a história está na tela, para não cobrir o texto
const io2 = new IntersectionObserver(es => document.body.classList.toggle('in-story', es[0].intersectionRatio > .15), {threshold:[0, .15, .5]});
io2.observe(sec);

if (reduce) {
  const ro = new ResizeObserver(() => { size(); clock = 0; draw(.97); });
  ro.observe(cv);
} else {
  const ro = new ResizeObserver(() => { size(); draw(cur); });
  ro.observe(cv);
  const io = new IntersectionObserver(es => { es[0].isIntersecting && !document.hidden ? startLoop() : stopLoop(); });
  io.observe(sec);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopLoop(); });
  if (GS) {
    gsap.set(caps, {autoAlpha: 0});
    const stick = () => parseFloat(getComputedStyle(sec.firstElementChild).top) || 0;
    // o scroll é o play: o ScrollTrigger amarra o progresso da história à rolagem, com amortecimento
    gsap.to(state, {p: 1, ease: 'none', scrollTrigger: {trigger: sec, start: () => 'top top+=' + stick(), end: 'bottom bottom', scrub: .9, invalidateOnRefresh: true}});
    // tocar numa etapa ou no play leva até o próximo capítulo
    const at = k => { const r = sec.getBoundingClientRect(), span = sec.offsetHeight - sec.firstElementChild.offsetHeight; return scrollY + r.top - stick() + span * k; };
    const marks = [T.s1[0] + .1, T.s2[0] + .135, T.s3[0] + .2, T.s4[1]];
    steps.forEach((b, k) => b.querySelector('button').addEventListener('click', () => scrollTo({top: at(marks[k]), behavior: 'smooth'})));
    const play = sec.querySelector('.story-bar .play');
    play && play.addEventListener('click', () => { const n = marks.find(m => m > state.p + .02); scrollTo({top: at(n ?? 0), behavior: 'smooth'}); });
  }
  showCap(0, true); cap = 0;
}
}
}
