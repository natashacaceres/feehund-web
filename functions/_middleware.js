// Una sola dirección: www.feehund.com y feehund-web.pages.dev redirigen a https://feehund.com
// (las vistas previas <hash>.feehund-web.pages.dev no se tocan).
// /es/ ya no es una página: redirige a la portada. La vuelta del pago de Stripe (/es/?pago=ok) sigue yendo a la
// calculadora, como antes. /es/ca/ y /es/en/ van a la portada en catalán e inglés (o a su calculadora tras el pago).
const VIEJAS = {
  "/es": ["/", "/datafono/"],
  "/es/ca": ["/ca/", "/ca/datafon/"],
  "/es/en": ["/en/", "/en/card-machine/"],
};

// La página genérica del gimnasio de Design nunca se rellenó («[VERIFICAR]»): lleva a la sección de gimnasios de
// la lista de bajas, en el mismo idioma.
const SIN_RELLENAR = {
  "/baja/gimnasio": "/baja/#bj-gimnasios",
  "/ca/baixa/gimnasio": "/ca/baixa/#bj-gimnasios",
  "/en/cancel/gimnasio": "/en/cancel/#bj-gimnasios",
};

// Aviso de cookies (9 dic 2026): se añade a todas las páginas desde aquí, así no depende de lo que traiga Design.
// No entra en las páginas con candado (lector de extractos y chat de pago), que no cargan nada de fuera.
const SIN_AVISO = /^\/(extracto|ca\/extracte|en\/statement|pregunta\/chat|ca\/pregunta\/xat|en\/ask\/chat)(\/|$)/;
const AVISO = '<script src="/assets/aviso-cookies.js?v=0d9de6ce" defer></script>';

export async function onRequest(context) {
  const res = await ruta(context);
  const ct = res.headers.get("Content-Type") || "";
  if (res.status !== 200 || !ct.includes("text/html") || SIN_AVISO.test(new URL(context.request.url).pathname)) return res;
  const rw = new HTMLRewriter().on("head", { element(e) { e.append(AVISO, { html: true }); } });
  // En inglés y catalán manda el <title> de la página (ya traducido): así un data-title en español de Design no lo pisa.
  if (/^\/(en|ca)(\/|$)/.test(new URL(context.request.url).pathname)) rw.on("html", { element(e) { e.setAttribute("data-title-fijo", ""); } });
  return rw.transform(res);
}

async function ruta(context) {
  const url = new URL(context.request.url);
  if (url.hostname === "www.feehund.com" || url.hostname === "feehund-web.pages.dev") {
    url.hostname = "feehund.com";
    url.protocol = "https:";
    return Response.redirect(url.toString(), 301);
  }
  // Código que vive en el repositorio pero no es de la web: el Worker de la tarea diaria y las pruebas
  if (/^\/(workers|pruebas)(\/|$)/.test(url.pathname)) return new Response("Not found", { status: 404 });
  const ruta = url.pathname.replace(/\/(index\.html)?$/, "");
  if (SIN_RELLENAR[ruta]) return Response.redirect(url.origin + SIN_RELLENAR[ruta], 301);
  const vieja = VIEJAS[ruta];
  if (vieja) {
    if (url.searchParams.has("pago")) {
      // 302: es la vuelta de un pago, no una dirección que Google deba recordar
      return Response.redirect(url.origin + vieja[1] + url.search + url.hash, 302);
    }
    return Response.redirect(url.origin + vieja[0], 301);
  }
  return idiomaDelMovil(context, url);
}

// Idioma del móvil. Quien llega de fuera (WhatsApp, Instagram, un buscador) a una página en español que tiene
// traducción y lleva el móvil en catalán o inglés va a esa página en su idioma (302). El destino sale del hreflang
// de la propia página y antes se comprueba que existe. Nunca a robots ni con parámetros que no estén en PARAM_OK
// (así la vuelta del pago, ?pregunta=ok y similares no se tocan). Lo que se elige con el selector se guarda un año
// en la cookie nc-lang y siempre manda: solo se escribe cuando se pasa de una página a otra de distinto idioma.
const ROBOT = /(?<!cu)bot|crawl|spider|slurp|facebookexternalhit|whatsapp|discord|lighthouse|inspectiontool|headless/i;
const PARAM_OK = /^(utm_[a-z]+|fbclid|gclid|igshid|amigo)$/;
const lenguaRuta = (p) => (/^\/ca(\/|$)/.test(p) ? "ca" : /^\/en(\/|$)/.test(p) ? "en" : "es");

async function idiomaDelMovil(context, url) {
  const req = context.request, h = req.headers;
  if (req.method !== "GET" || (h.get("Sec-Fetch-Mode") || "navigate") !== "navigate" || /^\/(api|assets|data|vendor)\//.test(url.pathname)) return context.next();
  let refRuta = null;
  try { const r = new URL(h.get("Referer")); if (r.hostname === url.hostname) refRuta = r.pathname; } catch {}
  const sfs = h.get("Sec-Fetch-Site");
  const aqui = lenguaRuta(url.pathname);
  if (refRuta !== null || sfs === "same-origin" || sfs === "same-site") {
    const res = await context.next();
    if (refRuta === null || lenguaRuta(refRuta) === aqui || (res.status !== 200 && res.status !== 304) || (res.status === 200 && !(res.headers.get("Content-Type") || "").includes("text/html"))) return res;
    const out = new Response(res.body, res);
    out.headers.append("Set-Cookie", "nc-lang=" + aqui + "; Path=/; Max-Age=31536000; SameSite=Lax; Secure; HttpOnly");
    return out;
  }
  if (aqui !== "es" || ROBOT.test(h.get("User-Agent") || "")) return context.next();
  for (const k of url.searchParams.keys()) if (!PARAM_OK.test(k)) return context.next();
  const elegido = ((h.get("Cookie") || "").match(/(?:^|;\s*)nc-lang=(es|ca|en)(?:;|$)/) || [])[1];
  const lengua = elegido || (h.get("Accept-Language") || "").split(",")[0].split(";")[0].trim().toLowerCase().split("-")[0];
  if (lengua !== "ca" && lengua !== "en") return context.next();
  const pagina = await context.env.ASSETS.fetch(new URL(url.pathname, url.origin));
  if (pagina.status !== 200 || !(pagina.headers.get("Content-Type") || "").includes("text/html")) return context.next();
  const m = (await pagina.text()).match(new RegExp('<link rel="alternate" hreflang="' + lengua + '-ES" href="([^"]+)"'));
  let destino = null;
  try { destino = m && new URL(m[1], url.origin).pathname; } catch {}
  if (!destino || lenguaRuta(destino) !== lengua) return context.next();
  const existe = await context.env.ASSETS.fetch(new URL(destino, url.origin)).then((r) => r.status === 200, () => false);
  if (!existe) return context.next();
  return new Response(null, { status: 302, headers: { Location: destino + url.search, "Cache-Control": "private, no-store", Vary: "Accept-Language, Cookie" } });
}
