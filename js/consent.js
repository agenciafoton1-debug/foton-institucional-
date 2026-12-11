/* Google Analytics 4 com consentimento (LGPD): nada é carregado até o visitante aceitar.
   O ID vem do painel (Configurações) no atributo data-ga deste script. */
(() => {
  const me = document.currentScript, id = me && me.dataset.ga;
  if (!id || !/^G-[A-Z0-9]+$/.test(id)) return;
  const KEY = 'foton-cookies';
  const load = () => {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function(){ dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('config', id, {anonymize_ip: true});
    const s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.append(s);
  };
  let choice = null;
  try { choice = localStorage.getItem(KEY); } catch {}
  if (choice === 'sim') return load();
  if (choice === 'nao') return;
  const box = document.createElement('div');
  box.className = 'consent'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Cookies de medição');
  box.innerHTML = '<p>Usamos cookies do Google Analytics só para saber quantas pessoas visitam o site e quais páginas leem. Nada é vendido nem usado para anúncios.</p><div><button type="button" class="no">Recusar</button><button type="button" class="ok">Aceitar</button></div>';
  const done = v => { try { localStorage.setItem(KEY, v); } catch {} box.remove(); if (v === 'sim') load(); };
  box.querySelector('.ok').onclick = () => done('sim');
  box.querySelector('.no').onclick = () => done('nao');
  document.body.append(box);
})();
