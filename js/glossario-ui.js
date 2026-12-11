/* Glossário: busca por nome, sinônimo e definição, filtro por assunto e letras de A a Z.
   O HTML já vem pronto do servidor; aqui só escondemos o que não bate com a busca. */
(() => {
  const list = document.getElementById('gl-list');
  if (!list) return;
  const q = document.getElementById('gl-q'), chips = document.getElementById('gl-chips');
  const count = document.getElementById('gl-count'), empty = document.getElementById('gl-empty');
  const items = [...list.querySelectorAll('li')], groups = [...list.querySelectorAll('.gl-group')];
  const az = [...document.querySelectorAll('.gl-az a')];
  const norm = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const params = new URLSearchParams(location.search);
  let cat = '';
  const pick = c => { cat = [...chips.children].some(b => b.dataset.c === c) ? c : ''; for (const b of chips.children) b.setAttribute('aria-pressed', b.dataset.c === cat); };
  pick(params.get('assunto') || '');
  if (params.get('q')) q.value = params.get('q');

  function render(){
    const term = norm(q.value.trim());
    let n = 0;
    for (const li of items) { const ok = (!cat || li.dataset.c === cat) && (!term || li.dataset.q.includes(term)); li.hidden = !ok; n += ok; }
    for (const g of groups) g.hidden = !g.querySelector('li:not([hidden])');
    for (const a of az) a.classList.toggle('off', !!list.querySelector(`.gl-group[data-l="${a.dataset.l}"]`).hidden);
    count.textContent = n === items.length ? `${n} termos` : `${n} de ${items.length} termos`;
    empty.hidden = n > 0;
    const u = new URLSearchParams(); if (cat) u.set('assunto', cat); if (term) u.set('q', q.value.trim());
    history.replaceState(null, '', location.pathname + (u.toString() ? '?' + u : '') + location.hash);
  }
  chips.addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) { pick(b.dataset.c); render(); } });
  q.addEventListener('input', render);
  document.getElementById('gl-clear').addEventListener('click', () => { q.value = ''; pick(''); render(); q.focus(); });
  // letra apagada: limpa a busca antes de pular para ela
  for (const a of az) a.addEventListener('click', () => { if (a.classList.contains('off')) { q.value = ''; pick(''); render(); } });
  render();
})();
