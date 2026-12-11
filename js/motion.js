/* Movimento do site com GSAP + ScrollTrigger.
   Entrada do topo, revelação das seções ao rolar, troca de páginas e botões magnéticos.
   Sem GSAP (ou com "reduzir movimento"), o site continua igual, só sem essas animações. */
(() => {
const G = window.gsap, ST = window.ScrollTrigger;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!G || !ST || reduce) return;
G.registerPlugin(ST);
document.documentElement.classList.add('gs');
G.defaults({ease: 'power3.out', duration: .9});

/* ---------- topo: título palavra por palavra ---------- */
function splitWords(el){
  if (!el || el.dataset.split) return [];
  el.dataset.split = 1;
  const words = el.textContent.trim().split(/\s+/);
  el.textContent = '';
  return words.map((w, i) => {
    const o = document.createElement('span'); o.className = 'w';
    const s = document.createElement('span'); s.textContent = w;
    o.append(s); el.append(o);
    if (i < words.length - 1) el.append(' ');
    return s;
  });
}
const hero = document.querySelector('.hero');
if (hero) {
  const words = splitWords(hero.querySelector('h1'));
  // o título entra enquanto as partículas ainda estão formando a logo (js/hero.js)
  const tl = G.timeline({delay: .15});
  tl.from('.top', {y: -24, opacity: 0, duration: .8})
    .from(words, {yPercent: 110, rotate: 4, opacity: 0, duration: 1, stagger: .045, ease: 'expo.out'}, 1.2)
    .from('.hero .lead', {y: 18, opacity: 0, duration: .9}, '-=.7')
    .from('.hero .ctas > *', {y: 16, opacity: 0, stagger: .08, duration: .7, clearProps: 'transform'}, '-=.6');
  // o fundo do topo afunda devagar quando a página desce
  G.to('#photon', {yPercent: 14, opacity: .55, ease: 'none', scrollTrigger: {trigger: hero, start: 'top top', end: 'bottom top', scrub: true}});
  G.to('.hero-txt', {y: -40, opacity: .2, ease: 'none', scrollTrigger: {trigger: hero, start: 'center top+=30%', end: 'bottom top', scrub: true}});
}

/* títulos das seções principais entram palavra por palavra */
document.querySelectorAll('.story-intro h2, .sec-head h2, .vision h2, .final-in h2').forEach(h => {
  const ws = splitWords(h);
  G.from(ws, {yPercent: 110, opacity: 0, duration: .9, stagger: .035, ease: 'expo.out', scrollTrigger: {trigger: h, start: 'top 88%', once: true}});
});

/* ---------- revelação das seções ---------- */
const SEL = [
  '.band:not(.hero):not(.cta-band):not(.vision):not(.final-cta):not(.story-intro):not(.services-sys) h2:not(.sr)', '.band:not(.hero) > .lead', '.head-row',
  '.qcard', '.cards > *', '.packs > *', '.launch', '.pillars > *', '.mvv > *', '.team > *', '.faq details',
  '.split > *', '.channels > *', '.contact form', '.filters', '.search', '.cta-in > *', '.foot-in > *', '.sec-head > *', '.node', '.sys-more', '.vision-in > :not(svg)', '.final-in > *', '.story-intro > *'
].join(',');

let made = [];
function reveal(view){
  made.forEach(t => t.kill()); made = [];
  if (!view) return;
  // no blog e no artigo o conteúdo já aparece pronto para ler: sem revelação bloco a bloco
  if (view.dataset.view === 'blog' || view.dataset.view === 'artigo') return;
  const els = [...view.querySelectorAll(SEL)].filter(el => !el.closest('.story') && !el.closest('.hero'));
  G.set(els, {opacity: 0, y: 34});
  made = ST.batch(els, {
    start: 'top 90%',
    once: true,
    onEnter: batch => G.to(batch, {opacity: 1, y: 0, duration: .9, stagger: .08, ease: 'power3.out', clearProps: 'transform,opacity', overwrite: true})
  });
  ST.refresh();
}

/* troca de página: a nova entra subindo, a antiga sai suave */
const views = [...document.querySelectorAll('section.view')];
function onRoute(){
  const v = views.find(x => !x.hidden);
  if (!v) return;
  G.fromTo(v, {y: 14}, {y: 0, duration: .6, ease: 'power2.out', clearProps: 'transform'});
  const head = v.querySelector('.page-head');
  // o título e o texto de abertura só deslizam (sem sumir): aparecem já no primeiro desenho da página
  if (head) G.from(head.children, {y: 22, stagger: .08, duration: .8, delay: .05, clearProps: 'transform'});
  reveal(v);
}
addEventListener('foton:route', onRoute);
requestAnimationFrame(() => reveal(views.find(x => !x.hidden)));

/* ---------- botões magnéticos (só com mouse) ---------- */
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.querySelectorAll('.btn, .wa-float').forEach(b => {
    const x = G.quickTo(b, 'x', {duration: .5, ease: 'power3'}), y = G.quickTo(b, 'y', {duration: .5, ease: 'power3'});
    b.addEventListener('pointermove', e => {
      const r = b.getBoundingClientRect();
      x((e.clientX - r.left - r.width / 2) * .18); y((e.clientY - r.top - r.height / 2) * .28);
    });
    b.addEventListener('pointerleave', () => { x(0); y(0); });
  });
  // brilho que segue o mouse e leve inclinação 3D nos cartões
  let tilted = null;
  document.addEventListener('pointermove', e => {
    const c = e.target.closest && e.target.closest('.card, .qcard, .pack, .node');
    if (tilted && tilted !== c) { tilted.style.setProperty('--rx', '0deg'); tilted.style.setProperty('--ry', '0deg'); tilted = null; }
    if (!c) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    c.style.setProperty('--my', (e.clientY - r.top) + 'px');
    if (c.matches('.pack, .node')) { c.style.setProperty('--rx', ((.5 - y) * 6).toFixed(2) + 'deg'); c.style.setProperty('--ry', ((x - .5) * 7).toFixed(2) + 'deg'); tilted = c; }
  }, {passive: true});
}

/* barra do topo ganha fundo ao rolar */
ST.create({start: 24, onToggle: s => document.querySelector('.top')?.classList.toggle('scrolled', s.isActive)});
addEventListener('load', () => ST.refresh());
document.fonts && document.fonts.ready.then(() => ST.refresh());
// rede de segurança: nada fica invisível se um gatilho se perder
function rescue(){
  document.querySelectorAll('section.view:not([hidden]) [style*="opacity: 0"]').forEach(el => {
    if (el.closest('.story') || el.closest('.hero')) return;
    if (el.getBoundingClientRect().top < innerHeight * .95) G.to(el, {opacity: 1, y: 0, yPercent: 0, duration: .6, clearProps: 'transform,opacity'});
  });
}
let rt = 0; addEventListener('scroll', () => { clearTimeout(rt); rt = setTimeout(rescue, 450); }, {passive: true});
})();
