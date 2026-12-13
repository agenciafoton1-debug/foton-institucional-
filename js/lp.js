/* Landing Page Fóton: movimento e cabeçalho.
   Só transform/opacity/cor; tudo desligado em prefers-reduced-motion. O app.js cuida de formulário, planos e menu (classe .open). */
(() => {
  const d = document, root = d.documentElement;
  root.classList.add('js');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hero = d.querySelector('.hero');

  // 1. topo: as mensagens do celular chegam uma a uma
  if (hero) requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add('go')));

  // 2. barra de progresso de leitura no cabeçalho
  const prog = d.getElementById('prog');
  let tick = 0;
  const upd = () => {
    tick = 0;
    const max = root.scrollHeight - innerHeight;
    if (prog) prog.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
  };
  addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(upd); }, {passive: true});
  addEventListener('resize', upd); upd();

  // 3. frase de efeito: cada palavra acende conforme a rolagem
  const rv = d.getElementById('reveal');
  if (rv) {
    rv.setAttribute('aria-label', rv.textContent.trim());
    rv.innerHTML = rv.textContent.trim().split(/\s+/).map(w => `<span class="w" aria-hidden="true">${w}</span> `).join('');
    const ws = [...rv.querySelectorAll('.w')];
    if (calm) ws.forEach(w => w.classList.add('on'));
    else {
      let t2 = 0;
      const paint = () => {
        t2 = 0;
        const r = rv.getBoundingClientRect();
        // começa quando a frase entra em 85% da tela e termina em 35%
        const p = (innerHeight * .85 - r.top) / (innerHeight * .5 + r.height);
        const n = Math.round(Math.max(0, Math.min(1, p)) * ws.length);
        ws.forEach((w, i) => w.classList.toggle('on', i < n));
      };
      addEventListener('scroll', () => { if (!t2) t2 = requestAnimationFrame(paint); }, {passive: true});
      addEventListener('resize', paint); paint();
    }
  }

  // 4. menu do celular: trava a rolagem e devolve o foco ao fechar
  const nav = d.getElementById('nav'), top = d.getElementById('top'), burger = d.getElementById('burger');
  if (nav && top && burger) {
    new MutationObserver(() => {
      const open = nav.classList.contains('open');
      top.classList.toggle('menu-open', open);
      d.body.classList.toggle('lock', open);
      burger.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
      if (open) { const a = nav.querySelector('a'); a && a.focus({preventScroll: true}); }
    }).observe(nav, {attributes: true, attributeFilter: ['class']});
    addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) burger.focus(); }, true);
    matchMedia('(min-width: 961px)').addEventListener('change', e => { if (e.matches && nav.classList.contains('open')) burger.click(); });
  }

  // 5. barra de WhatsApp do celular só depois que o topo sai da tela (e some no formulário final)
  const end = d.getElementById('contato');
  if (hero && 'IntersectionObserver' in window) {
    let pastHero = false, atEnd = false;
    const set = () => d.body.classList.toggle('show-bar', pastHero && !atEnd);
    new IntersectionObserver(([e]) => { pastHero = !e.isIntersecting && e.boundingClientRect.top < 0; set(); }).observe(hero);
    if (end) new IntersectionObserver(([e]) => { atEnd = e.isIntersecting; set(); }, {rootMargin: '0px 0px -20% 0px'}).observe(end);
  }
})();
