import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { d1Execute, d1SelectOne } from "@/lib/db-d1";

// Copia del carrito de un visitante que aceptó cookies de estadísticas.
// El carrito real sigue en localStorage; esto es solo para verlo en el panel
// (/dashboard/cookies) y detectar carritos abandonados.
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
  if (!/^[a-z0-9-]{16,64}$/i.test(vid) || !Array.isArray(body.items)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  // Solo si el visitante dio consentimiento de estadísticas
  const consent = await d1SelectOne(
    "SELECT estadisticas FROM cookie_consentimientos WHERE vid = ?",
    [vid]
  ).catch(() => null);
  if (!consent?.estadisticas) {
    return NextResponse.json({ ok: false, motivo: "sin_consentimiento" }, { status: 403 });
  }

  const items = body.items.slice(0, 50).map((it) => ({
    id: String(it?.id ?? "").slice(0, 64),
    nombre: String(it?.nombre ?? "").slice(0, 160),
    cantidad: Math.max(0, Math.min(999, parseInt(it?.cantidad, 10) || 0)),
    precio: Math.max(0, Number(it?.precio) || 0),
    variacion: it?.variacion ? String(it.variacion).slice(0, 60) : null,
  }));
  const itemsCount = items.reduce((s, it) => s + it.cantidad, 0);
  const total = items.reduce((s, it) => s + it.cantidad * it.precio, 0);

  let clerkUserId = null;
  try {
    clerkUserId = (await auth())?.userId || null;
  } catch {}
  const now = new Date().toISOString();

  try {
    await d1Execute(
      `INSERT INTO cookie_carritos (vid, clerk_user_id, items_json, items_count, total, dispositivo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(vid) DO UPDATE SET
         clerk_user_id = COALESCE(excluded.clerk_user_id, cookie_carritos.clerk_user_id),
         items_json = excluded.items_json,
         items_count = excluded.items_count,
         total = excluded.total,
         dispositivo = excluded.dispositivo,
         updated_at = excluded.updated_at`,
      [
        vid,
        clerkUserId,
        JSON.stringify(items),
        itemsCount,
        total,
        dispositivo(request.headers.get("user-agent") || ""),
        now,
        now,
      ]
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[cookies/carrito]", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
