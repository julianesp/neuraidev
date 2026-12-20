// Radio en vivo de las emisoras del Valle de Sibundoy.
// Cada emisora ya tiene su propia transmisión (Zeno.fm, Shoutcast, Icecast,
// su proveedor de streaming…). Aquí solo se guarda el ENLACE de esa
// transmisión: neurai.dev y la app lo reproducen, no alojan audio.
//
// Flujo:
//   1. La emisora crea su cuenta en neurai.dev y registra su emisora en
//      /radio/mi-emisora (queda «pendiente»).
//   2. El admin la aprueba en /dashboard/radio (o la crea él mismo y autoriza
//      el correo de la emisora).
//   3. Aparece en /radio y en la app (GET /api/radio).
//
// Esquema en migrations/d1/0002_radio.sql (las tablas también se crean solas
// la primera vez que se usa la API, como en lib/comisiones.js).
import { d1Execute, d1Select, d1SelectOne } from "@/lib/db-d1";
import { PUEBLOS, esPuebloValido } from "@/lib/pueblos";
import { correosDeUsuario } from "@/lib/avisos";

export const ESTADOS_EMISORA = {
  pendiente: "Pendiente de aprobación",
  aprobada: "Al aire en Neurai",
  pausada: "Pausada",
};

const ESQUEMA = [
  `CREATE TABLE IF NOT EXISTS radio_emisoras (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    pueblo TEXT NOT NULL,
    frecuencia TEXT,
    descripcion TEXT,
    logo_url TEXT,
    stream_url TEXT NOT NULL,
    stream_tipo TEXT NOT NULL DEFAULT 'directo',
    sitio_web TEXT,
    estado TEXT NOT NULL DEFAULT 'pendiente',
    orden INTEGER NOT NULL DEFAULT 0,
    creado_por TEXT,
    verificado_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_radio_emisoras_estado ON radio_emisoras (estado, pueblo)`,
  `CREATE TABLE IF NOT EXISTS radio_operadores (
    email TEXT NOT NULL,
    emisora_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (email, emisora_id)
  )`,
];

let tablasListas = false;
export async function asegurarTablasRadio() {
  if (tablasListas) return;
  for (const sql of ESQUEMA) await d1Execute(sql);
  tablasListas = true;
}

const SITIO = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://neurai.dev").replace(/\/+$/, "");

export const slugEmisora = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

export function nombrePueblo(slug) {
  return PUEBLOS.find((p) => p.slug === slug)?.nombre || slug;
}

// ---------------------------------------------------------------------------
// Forma pública de una emisora (lo que consumen la web y la app)
// ---------------------------------------------------------------------------

/**
 * `reproducir_url` es la URL que deben usar los reproductores:
 *  - si la transmisión es https, es la misma URL de la emisora;
 *  - si es http, pasa por /api/radio/emisoras/<id>/stream (https), porque el
 *    navegador y Android bloquean audio http dentro de una app/sitio https.
 */
export function normalizarEmisora(f, { privada = false } = {}) {
  const esHttps = /^https:\/\//i.test(f.stream_url || "");
  const publica = {
    id: f.id,
    nombre: f.nombre,
    pueblo: f.pueblo,
    pueblo_nombre: nombrePueblo(f.pueblo),
    frecuencia: f.frecuencia || null,
    descripcion: f.descripcion || null,
    logo_url: f.logo_url || null,
    sitio_web: f.sitio_web || null,
    stream_url: f.stream_url,
    stream_tipo: f.stream_tipo || "directo",
    reproducir_url: esHttps ? f.stream_url : `${SITIO()}/api/radio/emisoras/${encodeURIComponent(f.id)}/stream`,
    updated_at: f.updated_at,
  };
  if (!privada) return publica;
  return {
    ...publica,
    estado: f.estado,
    estado_nombre: ESTADOS_EMISORA[f.estado] || f.estado,
    orden: f.orden ?? 0,
    verificado_at: f.verificado_at || null,
    created_at: f.created_at,
  };
}

const COLUMNAS = `id, nombre, pueblo, frecuencia, descripcion, logo_url, stream_url, stream_tipo,
  sitio_web, estado, orden, creado_por, verificado_at, created_at, updated_at`;

/** Emisoras aprobadas (públicas), opcionalmente de un pueblo. */
export async function listarEmisorasPublicas({ pueblo } = {}) {
  await asegurarTablasRadio();
  const filas = pueblo
    ? await d1Select(
        `SELECT ${COLUMNAS} FROM radio_emisoras WHERE estado = 'aprobada' AND pueblo = ?
         ORDER BY orden DESC, nombre`,
        [pueblo]
      )
    : await d1Select(
        `SELECT ${COLUMNAS} FROM radio_emisoras WHERE estado = 'aprobada' ORDER BY orden DESC, nombre`
      );
  return filas.map((f) => normalizarEmisora(f));
}

export async function obtenerEmisora(id) {
  await asegurarTablasRadio();
  return d1SelectOne(`SELECT ${COLUMNAS} FROM radio_emisoras WHERE id = ?`, [id]);
}

/** Todas las emisoras con sus operadores (para el admin). */
export async function listarTodasLasEmisoras() {
  await asegurarTablasRadio();
  const [filas, operadores] = await Promise.all([
    d1Select(
      `SELECT ${COLUMNAS} FROM radio_emisoras
       ORDER BY CASE estado WHEN 'pendiente' THEN 0 WHEN 'aprobada' THEN 1 ELSE 2 END, nombre`
    ),
    d1Select("SELECT email, emisora_id FROM radio_operadores ORDER BY email"),
  ]);
  return filas.map((f) => ({
    ...normalizarEmisora(f, { privada: true }),
    operadores: operadores.filter((o) => o.emisora_id === f.id).map((o) => o.email),
  }));
}

/** Emisoras que el usuario puede editar (admin: todas). */
export async function emisorasDelUsuario(user, isAdmin) {
  await asegurarTablasRadio();
  if (isAdmin) {
    const filas = await d1Select(`SELECT ${COLUMNAS} FROM radio_emisoras ORDER BY nombre`);
    return filas.map((f) => normalizarEmisora(f, { privada: true }));
  }
  const correos = correosDeUsuario(user);
  if (correos.length === 0) return [];
  const marcas = correos.map(() => "?").join(",");
  const filas = await d1Select(
    `SELECT DISTINCT ${COLUMNAS.split(",").map((c) => `e.${c.trim()}`).join(", ")}
     FROM radio_emisoras e JOIN radio_operadores o ON o.emisora_id = e.id
     WHERE o.email IN (${marcas}) ORDER BY e.nombre`,
    correos
  );
  return filas.map((f) => normalizarEmisora(f, { privada: true }));
}

export async function puedeEditarEmisora(user, isAdmin, emisoraId) {
  if (isAdmin) return true;
  const correos = correosDeUsuario(user);
  if (correos.length === 0) return false;
  await asegurarTablasRadio();
  const marcas = correos.map(() => "?").join(",");
  const fila = await d1SelectOne(
    `SELECT emisora_id FROM radio_operadores WHERE emisora_id = ? AND email IN (${marcas})`,
    [emisoraId, ...correos]
  );
  return !!fila;
}

// ---------------------------------------------------------------------------
// Validación de los datos que escribe la emisora
// ---------------------------------------------------------------------------

const textoCorto = (v, max) => {
  const s = String(v ?? "").trim().slice(0, max);
  return s || null;
};

const urlHttps = (v) => {
  const s = String(v ?? "").trim();
  if (!s) return null;
  return /^https:\/\/[^\s]+$/i.test(s) ? s.slice(0, 500) : undefined; // undefined = inválida
};

/**
 * Limpia los campos editables. No verifica la transmisión (eso lo hace
 * verificarStream). Devuelve { campos } o { error }.
 * @param {object} body
 * @param {{ parcial?: boolean }} opciones parcial=true para ediciones (solo lo que venga).
 */
export function limpiarCampos(body, { parcial = false } = {}) {
  const campos = {};
  const viene = (k) => !parcial || Object.hasOwn(body, k);

  if (viene("nombre")) {
    campos.nombre = textoCorto(body.nombre, 80);
    if (!campos.nombre) return { error: "Escribe el nombre de la emisora" };
  }
  if (viene("pueblo")) {
    if (!esPuebloValido(body.pueblo)) return { error: "Elige el municipio de la emisora" };
    campos.pueblo = body.pueblo;
  }
  if (viene("frecuencia")) campos.frecuencia = textoCorto(body.frecuencia, 30);
  if (viene("descripcion")) campos.descripcion = textoCorto(body.descripcion, 400);
  if (viene("logo_url")) {
    const u = urlHttps(body.logo_url);
    if (u === undefined) return { error: "El logo debe ser una imagen con enlace https" };
    campos.logo_url = u;
  }
  if (viene("sitio_web")) {
    const u = urlHttps(body.sitio_web);
    if (u === undefined) return { error: "El sitio web debe empezar por https://" };
    campos.sitio_web = u;
  }
  if (viene("stream_url")) {
    const s = String(body.stream_url ?? "").trim();
    if (!s) return { error: "Pega el enlace de tu transmisión en vivo" };
    if (s.length > 500) return { error: "El enlace de la transmisión es demasiado largo" };
    campos.stream_url = s;
  }
  return { campos };
}

// ---------------------------------------------------------------------------
// Verificación de la transmisión
// ---------------------------------------------------------------------------

const TIEMPO_MAXIMO_MS = 9000;

/** Evita que el servidor se conecte a direcciones internas. */
function hostPermitido(hostname) {
  const h = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!h || h === "localhost" || /\.(localhost|local|internal|lan|home)$/.test(h)) return false;
  if (h.includes(":")) return false; // IPv6 literal
  const ip = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ip) {
    const [a, b] = [Number(ip[1]), Number(ip[2])];
    if (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) return false;
  }
  return true;
}

export function parsearUrlStream(texto) {
  let url;
  try {
    url = new URL(String(texto || "").trim());
  } catch {
    return { error: "El enlace no es válido. Debe empezar por http:// o https://" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { error: "El enlace debe empezar por http:// o https://" };
  }
  if (url.username || url.password) return { error: "El enlace no puede llevar usuario ni contraseña" };
  if (!hostPermitido(url.hostname)) return { error: "Ese enlace no apunta a un servidor público" };
  return { url };
}

/** Pide la URL siguiendo hasta 5 redirecciones y revisando cada salto. */
export async function pedirStream(urlInicial, { signal } = {}) {
  let actual = urlInicial;
  for (let salto = 0; salto < 6; salto++) {
    const r = await fetch(actual.toString(), {
      method: "GET",
      redirect: "manual",
      signal,
      headers: {
        "User-Agent": "NeuraiRadio/1.0 (+https://neurai.dev/radio)",
        Accept: "audio/*, application/ogg, application/vnd.apple.mpegurl, */*;q=0.5",
        "Icy-MetaData": "0",
      },
    });
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) {
      try { await r.body?.cancel(); } catch {}
      const siguiente = parsearUrlStream(new URL(r.headers.get("location"), actual).toString());
      if (siguiente.error) throw new Error("La transmisión redirige a un enlace no permitido");
      actual = siguiente.url;
      continue;
    }
    return r;
  }
  throw new Error("La transmisión tiene demasiadas redirecciones");
}

async function leerTexto(respuesta, max = 65536) {
  const lector = respuesta.body?.getReader();
  if (!lector) return "";
  const partes = [];
  let total = 0;
  while (total < max) {
    const { done, value } = await lector.read();
    if (done) break;
    partes.push(value);
    total += value.length;
  }
  try { await lector.cancel(); } catch {}
  const unido = new Uint8Array(Math.min(total, max));
  let pos = 0;
  for (const p of partes) {
    const trozo = p.subarray(0, Math.max(0, unido.length - pos));
    unido.set(trozo, pos);
    pos += trozo.length;
  }
  return new TextDecoder().decode(unido);
}

async function primerosBytes(respuesta) {
  const lector = respuesta.body?.getReader();
  if (!lector) return new Uint8Array();
  try {
    const { value } = await lector.read();
    return value || new Uint8Array();
  } finally {
    try { await lector.cancel(); } catch {}
  }
}

/** MP3 (ID3 o trama), AAC ADTS u Ogg por sus primeros bytes. */
function pareceAudio(b) {
  if (b.length < 4) return false;
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) return true; // "ID3"
  if (b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53) return true; // "OggS"
  for (let i = 0; i < Math.min(b.length - 1, 4096); i++) {
    if (b[i] === 0xff && (b[i + 1] & 0xe0) === 0xe0) return true; // trama MP3 / ADTS
  }
  return false;
}

/** Primer enlace de una lista .pls o .m3u. */
function primerEnlaceDeLista(texto) {
  const pls = texto.match(/^\s*File\d+\s*=\s*(https?:\/\/\S+)/im);
  if (pls) return pls[1];
  const linea = texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => /^https?:\/\//i.test(l));
  return linea || null;
}

const AYUDA_HTML =
  "Ese enlace abre una página web, no el audio. Pega el enlace directo de la transmisión " +
  "(en Zeno.fm está en Configuración › «Stream URL»; en Shoutcast o Icecast suele terminar en /stream o /;).";

/**
 * Comprueba que el enlace entregue audio en vivo reproducible.
 * Devuelve { ok: true, url, tipo: 'directo'|'hls', formato, https }
 *       o { ok: false, error }.
 * `url` es el enlace que se debe guardar (si pegaron una lista .pls/.m3u,
 * es el enlace de audio que hay dentro).
 */
export async function verificarStream(texto, { profundidad = 0 } = {}) {
  const p = parsearUrlStream(texto);
  if (p.error) return { ok: false, error: p.error };

  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), TIEMPO_MAXIMO_MS);
  try {
    const r = await pedirStream(p.url, { signal: control.signal });
    if (!r.ok) {
      try { await r.body?.cancel(); } catch {}
      return {
        ok: false,
        error: `El servidor de la transmisión respondió con error ${r.status}. Revisa que la emisora esté al aire y que el enlace sea el correcto.`,
      };
    }

    const tipo = (r.headers.get("content-type") || "").toLowerCase().split(";")[0].trim();
    const ruta = p.url.pathname.toLowerCase();
    const https = p.url.protocol === "https:";

    // HLS (.m3u8)
    if (tipo.includes("mpegurl") || ruta.endsWith(".m3u8") || ruta.endsWith(".m3u") || tipo === "audio/x-scpls" || ruta.endsWith(".pls")) {
      const contenido = await leerTexto(r);
      if (/#EXT-X-(TARGETDURATION|STREAM-INF|MEDIA-SEQUENCE)/i.test(contenido)) {
        if (!https) {
          return { ok: false, error: "Las transmisiones HLS (.m3u8) deben tener enlace https://" };
        }
        return { ok: true, url: p.url.toString(), tipo: "hls", formato: "HLS", https };
      }
      // Lista .pls / .m3u: usar el primer enlace de audio que contenga.
      const interno = primerEnlaceDeLista(contenido);
      if (interno && profundidad === 0) return verificarStream(interno, { profundidad: 1 });
      return { ok: false, error: "La lista de reproducción no tiene ningún enlace de audio" };
    }

    if (tipo.startsWith("text/html")) {
      try { await r.body?.cancel(); } catch {}
      return { ok: false, error: AYUDA_HTML };
    }

    if (tipo.startsWith("audio/") || tipo === "application/ogg" || tipo === "video/mp2t") {
      try { await r.body?.cancel(); } catch {}
      return { ok: true, url: p.url.toString(), tipo: "directo", formato: tipo, https };
    }

    // Sin tipo o genérico: revisar los primeros bytes.
    const bytes = await primerosBytes(r);
    if (pareceAudio(bytes)) {
      return { ok: true, url: p.url.toString(), tipo: "directo", formato: tipo || "audio", https };
    }
    return {
      ok: false,
      error: tipo.startsWith("text/") || tipo.includes("json") ? AYUDA_HTML : "Ese enlace no entrega audio en vivo.",
    };
  } catch (e) {
    if (e?.name === "AbortError") {
      return { ok: false, error: "La transmisión no respondió a tiempo. Revisa que la emisora esté al aire." };
    }
    return {
      ok: false,
      error: e?.message?.startsWith("La transmisión")
        ? e.message
        : "No pudimos conectarnos a la transmisión. Revisa que la emisora esté al aire y que el enlace sea el correcto.",
    };
  } finally {
    clearTimeout(reloj);
  }
}

// ---------------------------------------------------------------------------
// Guardar
// ---------------------------------------------------------------------------

/**
 * Crea una emisora. Verifica la transmisión antes de guardar.
 * @returns {Promise<{ emisora?: object, error?: string, status?: number }>}
 */
export async function crearEmisora({ body, estado = "pendiente", creadoPor = null, operadores = [] }) {
  const { campos, error } = limpiarCampos(body);
  if (error) return { error, status: 400 };

  await asegurarTablasRadio();
  const id = slugEmisora(`${campos.nombre}-${campos.pueblo}`);
  if (!id) return { error: "Escribe el nombre de la emisora", status: 400 };
  if (await d1SelectOne("SELECT id FROM radio_emisoras WHERE id = ?", [id])) {
    return { error: "Ya hay una emisora registrada con ese nombre en ese municipio", status: 409 };
  }

  const prueba = await verificarStream(campos.stream_url);
  if (!prueba.ok) return { error: prueba.error, status: 422 };

  const ahora = new Date().toISOString();
  await d1Execute(
    `INSERT INTO radio_emisoras (id, nombre, pueblo, frecuencia, descripcion, logo_url, stream_url,
       stream_tipo, sitio_web, estado, orden, creado_por, verificado_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
    [
      id,
      campos.nombre,
      campos.pueblo,
      campos.frecuencia,
      campos.descripcion,
      campos.logo_url,
      prueba.url,
      prueba.tipo,
      campos.sitio_web,
      estado,
      creadoPor,
      ahora,
      ahora,
      ahora,
    ]
  );
  for (const email of new Set(operadores.filter(Boolean))) {
    await d1Execute(
      "INSERT OR IGNORE INTO radio_operadores (email, emisora_id, created_at) VALUES (?, ?, ?)",
      [email, id, ahora]
    );
  }
  return { emisora: normalizarEmisora(await obtenerEmisora(id), { privada: true }) };
}

/**
 * Edita una emisora (solo los campos que vengan). Si cambia el enlace de la
 * transmisión, lo verifica otra vez. Nombre y municipio no cambian el id.
 * @returns {Promise<{ emisora?: object, cambioStream?: boolean, error?: string, status?: number }>}
 */
export async function actualizarEmisora(id, body) {
  const actual = await obtenerEmisora(id);
  if (!actual) return { error: "Emisora no encontrada", status: 404 };

  const { campos, error } = limpiarCampos(body, { parcial: true });
  if (error) return { error, status: 400 };

  let cambioStream = false;
  if (campos.stream_url !== undefined) {
    if (campos.stream_url !== actual.stream_url) {
      const prueba = await verificarStream(campos.stream_url);
      if (!prueba.ok) return { error: prueba.error, status: 422 };
      campos.stream_url = prueba.url;
      campos.stream_tipo = prueba.tipo;
      campos.verificado_at = new Date().toISOString();
      cambioStream = campos.stream_url !== actual.stream_url;
    } else {
      delete campos.stream_url;
    }
  }

  const claves = Object.keys(campos);
  if (claves.length) {
    campos.updated_at = new Date().toISOString();
    const todas = Object.keys(campos);
    await d1Execute(
      `UPDATE radio_emisoras SET ${todas.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`,
      [...todas.map((k) => campos[k]), id]
    );
  }
  return { emisora: normalizarEmisora(await obtenerEmisora(id), { privada: true }), cambioStream };
}
