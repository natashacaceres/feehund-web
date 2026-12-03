// Las tiendas que Feehund va aprendiendo, en la base D1 «APRENDE» (diciembre 2026).
// Antes iba todo en KV, que tiene 1.000 escrituras al día para toda la web: con unas 70 personas al día se llenaba y
// dejaba sin pagos ni bajas (pasó el 19 nov 2026). D1 tiene 100.000 escrituras al día y se puede consultar.
// Mientras no exista el enlace, todo sigue como antes (KV, aprende.js).
//   Workers & Pages › feehund-web › Settings › Bindings › Add › D1 database: variable APRENDE, base feehund-aprende.
//
// Qué se guarda: solo el nombre del comercio tal y como sale en el extracto (sin importes, fechas ni quién) y lo que es.
// estado: 'nueva' (aún sin buscar) · 'encontrada' (fuente fiable: pasa al diccionario de todos) · 'dudosa' (algo
//         encontró, sin seguridad: vale para quien la tiene, no para todos) · 'sin_encontrar' · 'persona' (no se guarda el nombre)
// votos: lo que contesta la gente en «¿Qué es esto?». Solo es una pista para la revisión diaria: nunca pasa a todos.
// nose: cuántas veces alguien ha dicho «No lo sé» (sube su prioridad en la revisión).

let preparada = null;

export const hayBase = (env) => Boolean(env && env.APRENDE);

export async function base(env) {
  const db = env.APRENDE;
  if (!preparada) {
    preparada = db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS tiendas (
        nombre TEXT PRIMARY KEY, sector TEXT, que TEXT, confianza TEXT, fuente TEXT,
        estado TEXT NOT NULL DEFAULT 'nueva', vistos INTEGER NOT NULL DEFAULT 0, nose INTEGER NOT NULL DEFAULT 0,
        votos TEXT, buscada TEXT, intentos INTEGER NOT NULL DEFAULT 0, primero TEXT, ultimo TEXT)`),
      db.prepare('CREATE INDEX IF NOT EXISTS tiendas_estado ON tiendas (estado)'),
      db.prepare('CREATE TABLE IF NOT EXISTS cuotas (clave TEXT PRIMARY KEY, n INTEGER NOT NULL)'),
    ]).catch((e) => { preparada = null; throw e; });
  }
  await preparada;
  return db;
}

const hoyEs = () => new Date().toISOString().slice(0, 10);
// El nombre de una persona particular nunca se guarda: solo su huella, para no volver a buscarlo
const huella = async (n) => 'persona:' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('feehund-tiendas:' + n)))].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
/** Los nombres que ya se sabe que son de personas (por su huella). */
export async function personas(env, nombres) {
  if (!nombres.length) return new Set();
  const db = await base(env), h = await Promise.all(nombres.map(huella)), out = new Set();
  for (let i = 0; i < h.length; i += 50) {
    const trozo = h.slice(i, i + 50);
    const r = await db.prepare(`SELECT nombre FROM tiendas WHERE nombre IN (${trozo.map(() => '?').join(',')})`).bind(...trozo).all();
    const ya = new Set((r.results || []).map((f) => f.nombre));
    trozo.forEach((x, j) => { if (ya.has(x)) out.add(nombres[i + j]); });
  }
  return out;
}

/** Las filas de esos nombres: { NOMBRE: fila }. */
export async function ver(env, nombres) {
  const db = await base(env), out = {};
  for (let i = 0; i < nombres.length; i += 50) {
    const trozo = nombres.slice(i, i + 50);
    const r = await db.prepare(`SELECT * FROM tiendas WHERE nombre IN (${trozo.map(() => '?').join(',')})`).bind(...trozo).all();
    for (const f of r.results || []) out[f.nombre] = f;
  }
  return out;
}

/** Cada extracto cuenta: cuántas veces se ha visto cada nombre (las nuevas entran como 'nueva'). */
export async function apuntar(env, nombres) {
  if (!nombres.length) return;
  const db = await base(env), hoy = hoyEs();
  await db.batch(nombres.map((n) => db.prepare(
    `INSERT INTO tiendas (nombre, estado, vistos, primero, ultimo) VALUES (?1, 'nueva', 1, ?2, ?2)
     ON CONFLICT (nombre) DO UPDATE SET vistos = vistos + 1, ultimo = ?2`).bind(n, hoy)));
}

/** Lo que dice una búsqueda (en internet o en el mapa de locales). */
export async function guardar(env, nombre, r) {
  const db = await base(env), hoy = hoyEs();
  if (r.persona) { // fuera el nombre; queda solo la huella
    await db.batch([db.prepare('DELETE FROM tiendas WHERE nombre = ?').bind(nombre),
      db.prepare(`INSERT INTO tiendas (nombre, estado, buscada, intentos, primero, ultimo) VALUES (?1, 'persona', ?2, 1, ?2, ?2) ON CONFLICT (nombre) DO NOTHING`).bind(await huella(nombre), hoy)]);
    return 'persona';
  }
  const estado = r.persona ? 'persona' : r.sector && r.confianza === 'alta' && r.fuente ? 'encontrada' : r.sector && r.confianza === 'media' ? 'dudosa' : 'sin_encontrar';
  await db.prepare(
    `INSERT INTO tiendas (nombre, sector, que, confianza, fuente, estado, buscada, intentos, primero, ultimo)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, ?7, ?7)
     ON CONFLICT (nombre) DO UPDATE SET sector = ?2, que = ?3, confianza = ?4, fuente = ?5, estado = ?6, buscada = ?7, intentos = intentos + 1`)
    .bind(nombre, r.persona ? null : r.sector || null, r.persona ? null : r.que || null, r.confianza || null, r.persona ? null : r.fuente || null, estado, hoy).run();
  return estado;
}

/** Suma n a una cuota y dice si cabe dentro del tope. */
export async function cuota(env, clave, n, tope) {
  const db = await base(env);
  const f = await db.prepare('SELECT n FROM cuotas WHERE clave = ?').bind(clave).first();
  const ya = f ? f.n : 0;
  if (ya + n > tope) return Math.max(0, tope - ya);
  await db.prepare('INSERT INTO cuotas (clave, n) VALUES (?1, ?2) ON CONFLICT (clave) DO UPDATE SET n = n + ?2').bind(clave, n).run();
  return n;
}

/** «¿Qué es esto?»: lo que contesta la gente es una pista, nunca pasa al diccionario de todos. «nose» sube la prioridad. */
export async function votar(env, nombre, sector) {
  const db = await base(env), hoy = hoyEs();
  await db.prepare(`INSERT INTO tiendas (nombre, estado, primero, ultimo) VALUES (?1, 'nueva', ?2, ?2) ON CONFLICT (nombre) DO NOTHING`).bind(nombre, hoy).run();
  if (sector === 'nose') { await db.prepare('UPDATE tiendas SET nose = nose + 1 WHERE nombre = ?').bind(nombre).run(); return; }
  const f = await db.prepare('SELECT votos FROM tiendas WHERE nombre = ?').bind(nombre).first();
  let v = {}; try { v = JSON.parse((f && f.votos) || '{}') || {}; } catch (e) { v = {}; }
  v[sector] = (v[sector] || 0) + 1;
  await db.prepare('UPDATE tiendas SET votos = ? WHERE nombre = ?').bind(JSON.stringify(v), nombre).run();
}

/** Lo que pasa al diccionario de todos: solo lo encontrado con fuente fiable. */
export async function encontradas(env) {
  const db = await base(env);
  const r = await db.prepare("SELECT nombre, sector FROM tiendas WHERE estado = 'encontrada' AND sector IS NOT NULL LIMIT 50000").all();
  const out = {}; for (const f of r.results || []) out[f.nombre] = f.sector;
  return out;
}

/** Lo que toca revisar a fondo (los lunes): primero lo que la gente no sabe («No lo sé») y lo que más se ve. Cada una, como mucho 4 veces. */
export async function pendientes(env, cuantas) {
  const db = await base(env);
  const r = await db.prepare(`SELECT nombre, votos, nose, vistos, intentos FROM tiendas
    WHERE estado IN ('nueva', 'dudosa', 'sin_encontrar') AND intentos < 4 AND (buscada IS NULL OR buscada <= date('now', '-6 days'))
    ORDER BY nose DESC, vistos DESC LIMIT ?`).bind(cuantas).all();
  return r.results || [];
}

/** Cómo va el aprendizaje (para revisar el diccionario oficial cuando se pida). */
export async function resumen(env, desde) {
  const db = await base(env);
  const cuenta = await db.prepare('SELECT estado, COUNT(*) AS n FROM tiendas GROUP BY estado').all();
  const nuevas = await db.prepare("SELECT nombre, sector, que, fuente FROM tiendas WHERE estado = 'encontrada' AND buscada >= ? ORDER BY vistos DESC LIMIT 100").bind(desde).all();
  const faltan = await db.prepare("SELECT nombre, vistos, nose, votos, intentos FROM tiendas WHERE estado IN ('sin_encontrar', 'dudosa', 'nueva') ORDER BY nose DESC, vistos DESC LIMIT 100").all();
  const estados = {}; for (const f of cuenta.results || []) estados[f.estado] = f.n;
  return { estados, nuevas: nuevas.results || [], faltan: faltan.results || [] };
}

/** Lo que no se ha encontrado y lleva 120 días sin aparecer se borra (lo dice Privacidad). Lo encontrado se queda: es el diccionario. */
export async function limpiar(env) {
  const db = await base(env);
  await db.prepare("DELETE FROM tiendas WHERE estado IN ('nueva', 'dudosa', 'sin_encontrar') AND ultimo < date('now', '-120 days')").run();
  await db.prepare("DELETE FROM cuotas WHERE substr(clave, -10) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' AND substr(clave, -10) < date('now', '-3 days')").run(); // las cuotas acaban en la fecha
}

/** Las encontradas con su fuente (las más vistas primero): lo que se pasa cada semana al diccionario oficial. */
export async function aprendidas(env) {
  const db = await base(env);
  const r = await db.prepare("SELECT nombre, sector, que, fuente, vistos, buscada FROM tiendas WHERE estado = 'encontrada' ORDER BY vistos DESC LIMIT 2000").all();
  return r.results || [];
}
