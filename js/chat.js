/* "Falar com a Fóton": todo botão de conversa abre este mini formulário.
   A pessoa diz o nome e o interesse; o contato fica salvo no painel (Contatos) e a conversa
   abre no WhatsApp com a mensagem pronta. Sem número em js/config.js (whatsapp: ''), pedimos o
   telefone e a equipe chama a pessoa. */
(() => {
  const d = document, CFG = window.FOTON || {};
  const dlg = d.getElementById('chat'), form = d.getElementById('chat-form');
  if (!dlg || !form || typeof dlg.showModal !== 'function') return; // navegador antigo: o link do WhatsApp segue valendo
  if (CFG.atendimento === 'instagram' && CFG.instagram) return; // os botões abrem o Instagram direto; este formulário volta com o WhatsApp
  const num = String(CFG.whatsapp || '').replace(/\D/g, '');
  const nome = form.nome, int = form.interesse, tel = form.tel, prev = d.getElementById('chat-msg'), note = d.getElementById('chat-note');
  const btn = form.querySelector('button[type="submit"]');
  const opened = Date.now();
  let last = null;

  if (!num) { form.querySelector('.c-tel').hidden = false; tel.required = true; btn.textContent = 'Quero que me chamem'; }
  else form.querySelector('.chat-sub').textContent = 'Diga seu nome e o que te interessa. A conversa abre já com a sua mensagem pronta.';

  const texto = () => {
    const n = nome.value.trim() || '(seu nome)';
    const i = int.value;
    const quer = !i ? 'quero ajuda para escolher o plano certo' : /^Plano /.test(i) ? `tenho interesse no ${i}` : `tenho interesse em ${i}`;
    return `Oi! Meu nome é ${n}, cheguei pela página da Fóton e ${quer}.`;
  };
  const paint = () => { prev.textContent = texto(); };
  nome.addEventListener('input', paint); int.addEventListener('change', paint);

  // qualquer botão "Falar com a Fóton" (links com data-wa) abre o mini formulário
  d.addEventListener('click', e => {
    const a = e.target.closest('a[data-wa]');
    if (!a) return;
    // botão de plano: vai direto para a conversa com a mensagem do plano (só quando há número cadastrado)
    if (num && a.hasAttribute('data-direct')) return;
    e.preventDefault();
    last = a;
    const v = a.dataset.interesse || '';
    int.value = [...int.options].some(o => o.value === v || o.text === v) ? v : '';
    note.textContent = ''; note.className = 'chat-note';
    paint();
    dlg.showModal();
    d.body.classList.add('lock');
    setTimeout(() => nome.focus(), 50);
  });
  const close = () => dlg.close();
  dlg.addEventListener('close', () => { d.body.classList.remove('lock'); last && last.focus({preventScroll: true}); });
  form.querySelector('[data-close]').addEventListener('click', close);
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); }); // toque fora do cartão fecha

  form.addEventListener('submit', e => {
    e.preventDefault();
    const bad = [nome, ...(tel.required ? [tel] : [])].filter(el => !el.value.trim());
    [nome, tel].forEach(el => el.classList.toggle('invalid', bad.includes(el)));
    if (bad.length) { note.className = 'chat-note err'; note.textContent = num ? 'Diga seu nome para começar.' : 'Preencha seu nome e telefone.'; bad[0].focus(); return; }
    const msg = texto();
    // abre a conversa já no clique (sem esperar a rede, senão o navegador bloqueia a janela)
    if (num) window.open(`https://wa.me/${num}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
    // guarda o contato no painel; keepalive deixa o envio terminar mesmo se a página mudar
    const body = JSON.stringify({canal: 'conversa', nome: nome.value.trim(), tel: tel.value.trim(), assunto: int.value || 'Quero conversar',
      msg, website: form.website.value, el: Date.now() - opened, page: location.pathname + location.search});
    const sent = fetch('/api/leads', {method: 'POST', headers: {'Content-Type': 'application/json'}, body, keepalive: true}).catch(() => null);
    if (num) { note.className = 'chat-note ok'; note.textContent = 'Conversa aberta em outra aba. Se não abriu, toque de novo em "Começar conversa".'; return; }
    btn.disabled = true; note.className = 'chat-note'; note.textContent = 'Enviando…';
    sent.then(r => {
      btn.disabled = false;
      if (r && r.ok) { note.className = 'chat-note ok'; note.textContent = 'Pronto! Vamos chamar você em até um dia útil.'; form.reset(); paint(); }
      else { note.className = 'chat-note err'; note.textContent = 'Não deu para enviar agora. Tente de novo em instantes.'; }
    });
  });
  paint();
})();
