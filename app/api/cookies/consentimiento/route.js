import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { d1Execute } from "@/lib/db-d1";

// Registra la última elección de cookies de un visitante (anónimo o con sesión).
const ACCIONES = ["aceptar_todo", "solo_necesarias", "personalizado"];
const TEMAS = ["auto", "light", "dark"];

function dispositivo(ua = "") {
  if (/ipad|tablet/i.test(ua)) return "tablet";
  if (/mobile|android|iphone|ipod/i.test(ua)) return "mobile";
  return "desktop";
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const vid = String(body?.vid || "");
  if (!/^[a-z0-9-]{16,64}$/i.test(vid)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  let clerkUserId = null;
  try {
    clerkUserId = (await auth())?.userId || null;
  } catch {}

  const accion = ACCIONES.includes(body.accion) ? body.accion : "personalizado";
  const tema = TEMAS.includes(body.tema) ? body.tema : null;
  const pagina = typeof body.pagina === "string" ? body.pagina.slice(0, 200) : null;
  const h = request.headers;
  const pais = h.get("x-vercel-ip-country") || h.get("cf-ipcountry") || null;
  const now = new Date().toISOString();

  try {
    await d1Execute(
      `INSERT INTO cookie_consentimientos
         (vid, preferencias, estadisticas, publicidad, accion, tema, dispositivo, pais, pagina, clerk_user_id, cambios, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
       ON CONFLICT(vid) DO UPDATE SET
         preferencias = excluded.preferencias,
         estadisticas = excluded.estadisticas,
         publicidad = excluded.publicidad,
         accion = excluded.accion,
         tema = excluded.tema,
         dispositivo = excluded.dispositivo,
         pais = excluded.pais,
         clerk_user_id = COALESCE(excluded.clerk_user_id, cookie_consentimientos.clerk_user_id),
         cambios = cookie_consentimientos.cambios + 1,
         updated_at = excluded.updated_at`,
      [
        vid,
        body.preferencias ? 1 : 0,
        body.estadisticas ? 1 : 0,
        body.publicidad ? 1 : 0,
        accion,
        tema,
        dispositivo(h.get("user-agent") || ""),
        pais,
        pagina,
        clerkUserId,
        now,
        now,
      ]
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[cookies/consentimiento]", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
