/* «¿Cómo lo descargo de mi banco?»: buscador de bancos con los pasos comprobados de cada uno.
   Datos: /data/bancos-descarga.json (lo genera investigacion/descargas/herramientas/comprobar.py; solo pasos cuyos
   botones aparecen tal cual en la ayuda oficial del banco). Sin pasos comprobados, se remite a la guía general.
   El JSON trae los pasos en castellano (pasos) y en catalán e inglés (ca, en), y también nota_ca, nota_en, n_ca y n_en:
   cada página usa los de su idioma, con los botones entre «» igual que en castellano. */
(function () {
  "use strict";
  const caja = document.getElementById("xBk"); if (!caja) return;
  const L = ["es", "ca", "en"].indexOf(document.documentElement.lang) >= 0 ? document.documentElement.lang : "es";
  const TX = {
    es: { app: "En la app", web: "En la web", fmt: (f) => "Se descarga en " + f + ".", meses: (n) => n === 1 ? "Cada archivo es de un mes. Descarga los 3 últimos y añádelos." : "Hasta " + n + " meses.", rev: (b, f) => "Comprobado el " + f + " con la ayuda oficial de " + b + ".", sin: (b) => "Todavía no tenemos comprobados los pasos de " + b + ".", otro: "Cambiar de banco", cerrarX: "Borrar y cerrar", nada: "No lo tenemos todavía.", o: " o ", sinApp: "No tenemos los pasos de la app.", sinWeb: "No tenemos los pasos de la web." },
    ca: { app: "A l'app", web: "Al web", fmt: (f) => "Es descarrega en " + f + ".", meses: (n) => n === 1 ? "Cada fitxer és d'un mes. Descarrega els 3 últims i afegeix-los." : "Fins a " + n + " mesos.", rev: (b, f) => "Comprovat el " + f + " amb l'ajuda oficial de " + b + ".", sin: (b) => "Encara no tenim comprovats els passos de " + b + ".", otro: "Canviar de banc", cerrarX: "Esborrar i tancar", nada: "Encara no el tenim.", o: " o ", sinApp: "No tenim els passos de l'app.", sinWeb: "No tenim els passos del web." },
    en: { app: "In the app", web: "On the website", fmt: (f) => "Downloads as " + f + ".", meses: (n) => n === 1 ? "Each file covers one month. Download the last 3 and add them." : "Up to " + n + " months.", rev: (b, f) => "Checked on " + f + " against " + b + "'s official help.", sin: (b) => "We have not checked the steps for " + b + " yet.", otro: "Change bank", cerrarX: "Clear and close", nada: "Not available yet.", o: " or ", sinApp: "We don't have the app steps.", sinWeb: "We don't have the website steps." },
  }[L];
  const general = document.getElementById("xBkGeneral"), etiqueta = caja.querySelector(".bk-l"), q = document.getElementById("xBkQ"), lista = document.getElementById("xBkLista"), pasos = document.getElementById("xBkPasos");
  const raiz = (document.currentScript && document.currentScript.dataset.root) || "../";
  const plano = (t) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const el = (tag, cls, txt) => { const x = document.createElement(tag); if (cls) x.className = cls; if (txt !== undefined) x.textContent = txt; return x; };
  const fecha = (iso) => iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4) : "";
  let bancos = [];
  // logo oficial del banco (bajado de su web, en assets/logos/bancos/); sin logo, la inicial
  const letra = (b, cls) => { const x = el("span", cls + " bk-ico--letra", b.n.charAt(0).toUpperCase()); x.setAttribute("aria-hidden", "true"); return x; };
  const icono = (b, cls) => {
    if (!b.logo) return letra(b, cls);
    const i = el("img", cls); i.alt = ""; i.width = 28; i.height = 28; i.decoding = "async";
    i.addEventListener("error", () => i.replaceWith(letra(b, cls)), { once: true }); // sin conexión o sin el archivo: la inicial
    i.src = raiz + "assets/logos/bancos/" + b.id + ".png";
    return i;
  };
  // el logo del banco elegido, dentro del buscador a la izquierda del nombre (una imagen encima del campo, sin estilos
  // en línea: la CSP no los deja en Safari)
  let logoQ = null, botonX = null;
  const montar = () => {
    if (logoQ) return;
    const envoltorio = el("span", "bk-q-w"); q.parentNode.insertBefore(envoltorio, q); envoltorio.appendChild(q);
    logoQ = el("img", "bk-q-logo"); logoQ.alt = ""; logoQ.width = 26; logoQ.height = 26; logoQ.hidden = true; envoltorio.appendChild(logoQ);
    logoQ.addEventListener("error", () => { logoQ.hidden = true; q.classList.remove("bk-q--logo"); });
    // X siempre a mano (lista abierta o algo escrito): borra, olvida el banco y cierra todo
    botonX = el("button", "bk-qx"); botonX.type = "button"; botonX.setAttribute("aria-label", TX.cerrarX); botonX.hidden = true;
    botonX.addEventListener("mousedown", (e) => e.preventDefault());
    botonX.addEventListener("click", () => {
      q.value = ""; vaciar(); cerrar(); q.blur();
      if (q.hidden) { q.hidden = false; if (etiqueta) etiqueta.hidden = false; }
      ponerX();
    });
    envoltorio.appendChild(botonX);
  };
  // la X se ve si hay algo escrito o la lista está abierta; si no, la flecha del desplegable
  const ponerX = () => {
    if (!botonX) return;
    const ver = q.value !== "" || !lista.hidden;
    botonX.hidden = !ver; q.classList.toggle("bk-q--x", ver);
  };
  const logoEnBuscador = (b) => {
    montar();
    const con = Boolean(b && b.logo);
    if (con) logoQ.src = raiz + "assets/logos/bancos/" + b.id + ".png";
    logoQ.hidden = !con; q.classList.toggle("bk-q--logo", con);
  };

  function pintarLista() {
    // si el buscador aún muestra el banco elegido, se enseña la lista entera para poder cambiarlo
    const t = q.dataset.elegido && q.value === q.dataset.elegido ? "" : plano(q.value.trim());
    lista.textContent = "";
    q.setAttribute("aria-expanded", "true");
    const vis = bancos.filter((b) => !t || plano(b.n + " " + b.id.replace(/_/g, " ")).indexOf(t) >= 0);
    for (const b of vis) {
      const li = el("li"), btn = el("button", "bk-b");
      btn.appendChild(icono(b, "bk-ico")); btn.appendChild(el("span", "", b.n));
      btn.type = "button"; btn.setAttribute("role", "option");
      // mousedown: elige antes de que el buscador pierda el foco y cierre la lista
      btn.addEventListener("mousedown", (e) => e.preventDefault());
      btn.addEventListener("click", () => elegir(b));
      li.appendChild(btn); lista.appendChild(li);
    }
    if (!vis.length) lista.appendChild(el("li", "bk-nada", TX.nada + (general ? " " + general.textContent : "")));
    lista.hidden = false;
    ponerX();
  }

  // buscador vacío (la X o borrar a mano): se olvida el banco elegido y se cierran sus pasos
  function vaciar() {
    if (q.value !== "" || q.hidden) return;
    delete q.dataset.elegido; pasos.hidden = true; pasos.textContent = ""; logoEnBuscador(null);
    try { localStorage.removeItem("feehund-banco"); } catch (e) {}
  }

  function cerrar() { if (!q.hidden) { lista.hidden = true; q.setAttribute("aria-expanded", "false"); } ponerX(); }

  function elegir(b) {
    try { localStorage.setItem("feehund-banco", b.id); } catch (e) {}
    pasos.textContent = "";
    const h = el("h3", "bk-h"); h.appendChild(icono(b, "bk-ico")); h.appendChild(el("span", "", b.n)); pasos.appendChild(h);
    let alguno = false;
    for (const canal of ["app", "web"]) {
      const c = b[canal]; const lp = c && (L === "es" ? c.pasos : c[L]); if (!lp) continue;
      alguno = true;
      pasos.appendChild(el("h4", "bk-c", TX[canal]));
      const ol = el("ol", "bk-ol");
      for (const p of lp) ol.appendChild(el("li", "", p));
      pasos.appendChild(ol);
      const extra = [];
      if (c.formatos && c.formatos.length) extra.push(TX.fmt(c.formatos.join(TX.o)));
      if (c.meses) extra.push(TX.meses(c.meses));
      if (extra.length) pasos.appendChild(el("p", "bk-x", extra.join(" ")));
    }
    // En el móvil, si solo hay pasos de la web, se dice que no tenemos los de la app (se apaga sola cuando existan)
    if (b.web && !b.app) pasos.appendChild(el("p", "bk-x x-mov", TX.sinApp));
    // y al revés en pantallas grandes: si solo hay pasos de la app, se dice que no tenemos los de la web
    if (b.app && !b.web) pasos.appendChild(el("p", "bk-x x-desk", TX.sinWeb));
    // Lo que el banco no permite o su límite importante (comprobado en su fuente oficial)
    const nota = L === "es" ? b.nota : b["nota_" + L];
    if (nota) pasos.appendChild(el("p", "bk-nota", nota));
    if (alguno || nota) pasos.appendChild(el("p", "bk-rev", TX.rev(b.n, fecha(b.revisado))));
    else { pasos.appendChild(el("p", "bk-x", TX.sin(b.n))); if (general) pasos.appendChild(el("p", "bk-x", general.textContent)); }
    const otro = el("button", "bk-otro", TX.otro); otro.type = "button";
    otro.addEventListener("click", () => { q.value = ""; delete q.dataset.elegido; logoEnBuscador(null); q.hidden = false; if (etiqueta) etiqueta.hidden = false; pasos.hidden = true; q.focus(); pintarLista(); });
    pasos.appendChild(otro);
    // el banco elegido se queda escrito en el buscador; el botón «Elegir extracto» sigue justo debajo y los pasos, después
    q.value = b.n; q.dataset.elegido = b.n; logoEnBuscador(b);
    lista.hidden = true; q.setAttribute("aria-expanded", "false"); pasos.hidden = false;
    ponerX();
  }

  // se pide desde el <head> (preload) para que el buscador esté listo nada más abrir la página
  fetch(raiz + "data/bancos-descarga.json").then((r) => r.ok ? r.json() : []).then((d) => {
    bancos = d || []; if (!bancos.length) { caja.hidden = true; return; }
    // el nombre en el idioma de la página (lista, buscador, título y «Comprovat»), si lo tiene
    if (L !== "es") for (const x of bancos) if (x["n_" + L]) x.n = x["n_" + L];
    montar();
    q.setAttribute("role", "combobox"); q.setAttribute("aria-controls", "xBkLista"); q.setAttribute("aria-expanded", "false");
    lista.setAttribute("role", "listbox");
    // al escribir otro nombre, el logo del banco elegido se quita (vuelve si se deja el nombre como estaba)
    q.addEventListener("input", () => { vaciar(); if (q.value !== q.dataset.elegido) logoEnBuscador(null); else logoEnBuscador(bancos.find((x) => x.n === q.value)); pintarLista(); });
    q.addEventListener("search", vaciar);
    q.addEventListener("focus", () => { if (q.dataset.elegido && q.value === q.dataset.elegido) q.select(); pintarLista(); });
    q.addEventListener("click", pintarLista);
    q.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrar(); if (e.key === "Enter") { e.preventDefault(); const p = lista.querySelector(".bk-b"); if (p) p.click(); } });
    q.addEventListener("blur", () => setTimeout(cerrar, 150));
    let guardado = null; try { guardado = localStorage.getItem("feehund-banco"); } catch (e) {}
    const b = bancos.find((x) => x.id === guardado);
    if (b) elegir(b); else cerrar();
  }).catch(() => { caja.hidden = true; });
})();
