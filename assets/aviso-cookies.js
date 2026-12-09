/* Feehund · aviso de cookies y Google Analytics (9 dic 2026).
   Lo añade functions/_middleware.js a todas las páginas, salvo las del lector de extractos y el chat de pago,
   que no cargan nada de fuera. Google Analytics solo se carga si la persona pulsa «Aceptar»; sin respuesta o con
   «Rechazar» no se carga nada de Google. La respuesta se guarda un año (localStorage «ck-analitica»).
   En la política de cookies, cualquier botón con data-ck-cambiar vuelve a abrir el aviso. */
(function () {
  if (window.__fhCk) return; window.__fhCk = 1;
  const ID = 'G-6YWYQKF5XQ', K = 'ck-analitica', UN_ANO = 365 * 864e5;
  const L = /^\/ca(\/|$)/.test(location.pathname) ? 'ca' : /^\/en(\/|$)/.test(location.pathname) ? 'en' : 'es';
  const T = {
    es: { t: 'Usamos cookies de Google Analytics para saber qué páginas se visitan. Solo si aceptas.', mas: 'Más información', url: '/cookies/', si: 'Aceptar', no: 'Rechazar' },
    ca: { t: 'Fem servir galetes de Google Analytics per saber quines pàgines es visiten. Només si acceptes.', mas: 'Més informació', url: '/ca/galetes/', si: 'Acceptar', no: 'Rebutjar' },
    en: { t: 'We use Google Analytics cookies to see which pages are visited. Only if you accept.', mas: 'More information', url: '/en/cookies/', si: 'Accept', no: 'Reject' },
  }[L];

  let resp = null;
  try { const o = JSON.parse(localStorage.getItem(K) || 'null'); if (o && Date.now() - o.t < UN_ANO) resp = o.v; } catch (e) {}
  const guardar = (v) => { try { localStorage.setItem(K, JSON.stringify({ v, t: Date.now() })); } catch (e) {} };

  function cargar() {
    if (window.__fhGa) return; window.__fhGa = 1;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date()); window.gtag('config', ID);
    const s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID; document.head.appendChild(s);
    const c = document.createElement('script'); c.async = true; c.src = 'https://cerebro.caceresg-natasha.workers.dev/c.js'; c.setAttribute('data-w', 'feehund'); document.head.appendChild(c);
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a, button, [role="button"]'); if (!a || a.closest('.fh-ck')) return;
      const txt = (a.getAttribute('aria-label') || a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      window.gtag('event', 'clic', { link_text: txt, link_url: a.href || '', pagina: location.pathname });
    }, { capture: true, passive: true });
  }
  function borrar() {
    try { localStorage.removeItem('cb-v'); sessionStorage.removeItem('cb-s'); } catch (e) {}
    document.cookie.split(';').forEach((c) => { const n = c.split('=')[0].trim(); if (/^_ga/.test(n)) ['', '; domain=.feehund.com', '; domain=' + location.hostname].forEach((d) => { document.cookie = n + '=; Max-Age=0; path=/' + d; }); });
  }

  const CSS = `
.fh-ck{position:fixed;z-index:2147483000;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));width:min(560px,calc(100vw - 24px));box-sizing:border-box;
  transform:translate(-50%,12px);opacity:0;transition:opacity .25s ease,transform .25s ease;
  padding:20px;border-radius:16px;background:#fff;color:var(--ink,#14213D);border:1px solid var(--line,#E9DFCC);
  box-shadow:0 1px 2px rgba(20,33,61,.06),0 10px 28px rgba(20,33,61,.1);
  font:400 17px/1.5 var(--f-text,"Atkinson Hyperlegible Next",system-ui,sans-serif);text-align:left}
.fh-ck.on{opacity:1;transform:translate(-50%,0)}
.fh-ck p{margin:0 0 16px;font:inherit;color:inherit}
.fh-ck a{color:var(--brand,#0E5E6F);text-decoration:underline;text-underline-offset:3px}
.fh-ck .fh-ck-b{display:flex;gap:8px}
.fh-ck button{flex:1 1 0;min-height:50px;padding:8px 16px;border-radius:12px;font:700 17px/1.2 var(--f-text,"Atkinson Hyperlegible Next",system-ui,sans-serif);cursor:pointer;
  border:1px solid var(--field,#8A8270);background:transparent;color:var(--ink,#14213D);transition:background .15s ease}
.fh-ck button:hover{background:var(--paper,#FFF8EC)}
.fh-ck button[data-v="si"]{background:var(--brand,#0E5E6F);border-color:var(--brand,#0E5E6F);color:#fff}
.fh-ck button[data-v="si"]:hover{background:var(--brand-dark,#0A4654)}
.fh-ck button:focus-visible{outline:3px solid var(--amber,#FFB238);outline-offset:2px}
@media (min-width:768px){.fh-ck{bottom:24px;width:min(1180px,calc(100vw - 48px));display:flex;align-items:center;gap:24px;padding:18px 20px 18px 28px}.fh-ck p{margin:0;flex:1 1 auto;max-width:none}.fh-ck .fh-ck-b{flex:0 0 auto}.fh-ck button{flex:0 0 140px}}
@media (prefers-reduced-motion:reduce){.fh-ck{transition:none}}`;

  let caja = null;
  function mostrar() {
    if (caja) { caja.classList.add('on'); return; }
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    caja = document.createElement('div'); caja.className = 'fh-ck'; caja.setAttribute('role', 'dialog'); caja.setAttribute('aria-label', 'Cookies');
    caja.innerHTML = '<p>' + T.t + ' <a href="' + T.url + '">' + T.mas + '</a></p><div class="fh-ck-b"><button type="button" data-v="no">' + T.no + '</button><button type="button" data-v="si">' + T.si + '</button></div>';
    document.body.appendChild(caja);
    caja.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) elegir(b.dataset.v); });
    requestAnimationFrame(() => requestAnimationFrame(() => caja.classList.add('on')));
  }
  function elegir(v) {
    const antes = resp; resp = v; guardar(v); if (caja) caja.classList.remove('on');
    if (v === 'si') cargar();
    else if (antes === 'si' || window.__fhGa) { borrar(); location.reload(); }
  }
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-ck-cambiar]')) { e.preventDefault(); mostrar(); } });

  if (resp === 'si') cargar();
  else if (resp === null) {
    const ir = () => { if (!document.body) return setTimeout(ir, 100); setTimeout(mostrar, 600); };
    ir();
  }
})();
