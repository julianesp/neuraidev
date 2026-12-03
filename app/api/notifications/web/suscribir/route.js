import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { d1Execute } from "@/lib/db-d1";

export const dynamic = "force-dynamic";

// Guarda (o actualiza) la suscripción push de un navegador.
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const endpoint = String(body?.endpoint || "");
  const p256dh = String(body?.keys?.p256dh || "");
  const authKey = String(body?.keys?.auth || "");
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !p256dh || !authKey) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  let userId = null;
  try {
    userId = (await auth())?.userId || null;
  } catch {}
  const now = new Date().toISOString();
  try {
    await d1Execute(
      `INSERT INTO web_push_suscripciones (endpoint, p256dh, auth, clerk_user_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth,
         clerk_user_id = COALESCE(excluded.clerk_user_id, web_push_suscripciones.clerk_user_id),
         updated_at = excluded.updated_at`,
      [endpoint, p256dh, authKey, userId, now, now]
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[web/suscribir]", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

// Baja: el navegador dejó de estar suscrito.
export async function DELETE(request) {
  try {
    const { endpoint } = await request.json();
    if (endpoint) await d1Execute("DELETE FROM web_push_suscripciones WHERE endpoint = ?", [String(endpoint)]);
  } catch {}
  return NextResponse.json({ ok: true });
}
