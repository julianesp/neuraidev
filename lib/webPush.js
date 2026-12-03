// Web Push para navegadores, sin la librería `web-push` (no corre en Workers).
// Solo hace falta firmar el JWT de VAPID (ES256) con WebCrypto. Los avisos se
// envían SIN carga cifrada: el service worker consulta /api/notifications/web/ultima
// para saber qué mostrar.
import { d1Select, d1Execute, d1SelectOne } from "@/lib/db-d1";

const b64u = {
  enc: (buf) => {
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let s = "";
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  },
  dec: (str) => {
    const s = str.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(s + "=".repeat((4 - (s.length % 4)) % 4));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  },
};

export function claveVapidPublica() {
  return process.env.VAPID_PUBLIC_KEY || "";
}

async function jwtVapid(endpoint) {
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) throw new Error("Faltan VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY");
  const p = b64u.dec(pub); // 65 bytes: 0x04 | X | Y
  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x: b64u.enc(p.slice(1, 33)), y: b64u.enc(p.slice(33, 65)), d: priv, ext: true },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
  const enc = new TextEncoder();
  const header = b64u.enc(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u.enc(
    enc.encode(
      JSON.stringify({
        aud: new URL(endpoint).origin,
        exp: Math.floor(Date.now() / 1000) + 12 * 3600,
        sub: "mailto:" + (process.env.SUPER_ADMIN_EMAIL || "julii1295@gmail.com"),
      })
    )
  );
  const firma = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${header}.${claims}`));
  return `${header}.${claims}.${b64u.enc(firma)}`;
}

async function enviarUno(sub) {
  try {
    const jwt = await jwtVapid(sub.endpoint);
    const res = await fetch(sub.endpoint, {
      method: "POST",
      headers: {
        Authorization: `vapid t=${jwt}, k=${process.env.VAPID_PUBLIC_KEY}`,
        TTL: String(60 * 60 * 24),
        Urgency: "normal",
        "Content-Length": "0",
      },
    });
    if (res.status === 404 || res.status === 410) {
      await d1Execute("DELETE FROM web_push_suscripciones WHERE endpoint = ?", [sub.endpoint]).catch(() => {});
      return false;
    }
    return res.ok;
  } catch (e) {
    console.error("[webPush]", e?.message);
    return false;
  }
}

/** Guarda el aviso y lo empuja a todos los navegadores suscritos. */
export async function enviarWebPush({ tipo, titulo, cuerpo, url = "/" }) {
  const subs = await d1Select("SELECT endpoint FROM web_push_suscripciones LIMIT 500");
  await d1Execute(
    "INSERT INTO web_push_mensajes (tipo, titulo, cuerpo, url, created_at) VALUES (?, ?, ?, ?, ?)",
    [tipo, String(titulo).slice(0, 120), String(cuerpo).slice(0, 240), url, new Date().toISOString()]
  );
  let enviados = 0;
  // Lotes de 20 para no pasar el límite de subpeticiones del Worker
  for (let i = 0; i < subs.length; i += 20) {
    const r = await Promise.all(subs.slice(i, i + 20).map(enviarUno));
    enviados += r.filter(Boolean).length;
  }
  return { total: subs.length, enviados };
}

/** ¿Se envió ya un aviso de este tipo en los últimos `minutos`? (anti-spam en cargas masivas) */
export async function avisoReciente(tipo, minutos) {
  const desde = new Date(Date.now() - minutos * 60000).toISOString();
  const fila = await d1SelectOne(
    "SELECT id FROM web_push_mensajes WHERE tipo = ? AND created_at >= ? LIMIT 1",
    [tipo, desde]
  ).catch(() => null);
  return !!fila;
}

/** Aviso dirigido a un usuario con sesión (todas sus suscripciones de navegador). */
export async function enviarWebPushAUsuario(clerkUserId, { titulo, cuerpo, url = "/" }) {
  const subs = await d1Select("SELECT endpoint FROM web_push_suscripciones WHERE clerk_user_id = ? LIMIT 10", [clerkUserId]);
  if (!subs.length) return { total: 0, enviados: 0 };
  // tipo "usuario:<id>": el service worker solo lo muestra a ese usuario
  await d1Execute(
    "INSERT INTO web_push_mensajes (tipo, titulo, cuerpo, url, created_at) VALUES (?, ?, ?, ?, ?)",
    [`usuario:${clerkUserId}`, String(titulo).slice(0, 120), String(cuerpo).slice(0, 240), url, new Date().toISOString()]
  );
  const r = await Promise.all(subs.map(enviarUno));
  return { total: subs.length, enviados: r.filter(Boolean).length };
}
