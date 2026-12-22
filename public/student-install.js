(() => {
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isSafari = /^((?!CriOS|FxiOS|EdgiOS|OPiOS).)*Safari/i.test(ua);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (standalone || (!isIOS && !isAndroid) || location.pathname.startsWith('/admin-app')) return;

  let deferredPrompt = null;
  let card = null;
  let detailsOpen = false;
  const dismissedKey = 'vectorbase-install-dismissed-v1';
  try { if (localStorage.getItem(dismissedKey) === '1') return; } catch (_) {}

  const style = document.createElement('style');
  style.textContent = `
    #vectorbase-install-card{position:fixed;z-index:99999;left:16px;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));max-width:520px;margin:0 auto;padding:16px 17px;background:#07152d;color:#f4f8ff;border:1px solid rgba(62,213,231,.45);border-radius:18px;box-shadow:0 16px 48px rgba(0,0,0,.34);font:14px/1.45 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    #vectorbase-install-card .vb-head{display:flex;align-items:center;gap:11px}
    #vectorbase-install-card img{width:42px;height:42px;border-radius:11px}
    #vectorbase-install-card .vb-title{font-size:15px;font-weight:750;letter-spacing:.1px}
    #vectorbase-install-card .vb-sub{font-size:12px;color:#b7c8dc;margin-top:2px}
    #vectorbase-install-card .vb-close{margin-left:auto;border:0;background:transparent;color:#b7c8dc;font-size:23px;line-height:1;padding:4px 7px}
    #vectorbase-install-card .vb-action{display:block;width:100%;margin-top:13px;padding:11px 14px;border:0;border-radius:11px;background:linear-gradient(100deg,#18d9ee,#b8f36b);color:#061329;font-weight:800;font-size:14px}
    #vectorbase-install-card .vb-steps{margin:12px 0 0;padding:11px 12px;border-radius:11px;background:rgba(255,255,255,.07);color:#e5edf7;font-size:13px}
    #vectorbase-install-card .vb-steps ol{margin:7px 0 0;padding-left:19px}
    #vectorbase-install-card .vb-steps li{margin:4px 0}
    @media(min-width:700px){#vectorbase-install-card{left:auto;right:22px;bottom:22px}}
  `;
  document.head.appendChild(style);

  function show() {
    if (card || standalone) return;
    card = document.createElement('section');
    card.id = 'vectorbase-install-card';
    card.setAttribute('aria-label', 'Instalo Vectorbase');
    const title = isIOS ? (isSafari ? 'Instalo Vectorbase në iPhone' : 'Hape Vectorbase në Safari') : 'Instalo Vectorbase në telefon';
    const subtitle = isIOS && !isSafari
      ? 'Për instalim, hape këtë adresë në Safari.'
      : 'Shtoje në ekranin kryesor dhe hape si aplikacion.';
    card.innerHTML = `
      <div class="vb-head">
        <img src="/student-icon.svg" alt="" />
        <div><div class="vb-title">${title}</div><div class="vb-sub">${subtitle}</div></div>
        <button class="vb-close" type="button" aria-label="Mbyll">×</button>
      </div>
      <div class="vb-steps" id="vb-install-steps"></div>
      <button class="vb-action" id="vb-install-action" type="button"></button>
    `;
    document.body.appendChild(card);
    card.querySelector('.vb-close').addEventListener('click', dismiss);
    const steps = card.querySelector('#vb-install-steps');
    const action = card.querySelector('#vb-install-action');
    if (isIOS) {
      steps.innerHTML = isSafari
        ? 'Në Safari ndiq këto hapa:<ol><li>Prek butonin <b>Share</b> (ikona e ndarjes).</li><li>Zgjidh <b>Add to Home Screen</b> / <b>Shto në ekranin kryesor</b>.</li><li>Prek <b>Add</b>. Ikona Vectorbase do të shfaqet në telefon.</li></ol>'
        : 'Hape fillimisht faqen Vectorbase në Safari, pastaj përdor Share → Add to Home Screen.';
      action.textContent = 'Në rregull';
      action.addEventListener('click', dismiss);
    } else {
      steps.textContent = 'Nëse nuk hapet instalimi automatikisht, përdor menynë e shfletuesit dhe zgjidh “Install app” ose “Add to Home screen”.';
      action.textContent = deferredPrompt ? 'Instalo aplikacionin' : 'Mbyll';
      action.addEventListener('click', async () => {
        if (!deferredPrompt) return dismiss();
        deferredPrompt.prompt();
        try { await deferredPrompt.userChoice; } catch (_) {}
        deferredPrompt = null;
        dismiss();
      });
    }
  }
  function dismiss() {
    if (card) card.remove();
    card = null;
    try { localStorage.setItem(dismissedKey, '1'); } catch (_) {}
  }
  window.addEventListener('beforeinstallprompt', event => {
    if (!isAndroid || standalone) return;
    event.preventDefault();
    deferredPrompt = event;
    if (card) {
      const action = card.querySelector('#vb-install-action');
      if (action) action.textContent = 'Instalo aplikacionin';
    } else show();
  });
  window.addEventListener('appinstalled', () => { dismiss(); });
  window.addEventListener('load', () => { if (isIOS) show(); }, { once: true });
  if (isAndroid) setTimeout(() => { if (!card && !standalone) show(); }, 1800);
})();