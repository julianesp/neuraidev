import { NextResponse } from "next/server";
import { d1SelectOne } from "@/lib/db-d1";

export const dynamic = "force-dynamic";

// Aviso que debe mostrar el service worker cuando llega un push sin carga.
// Los avisos dirigidos (tipo "usuario:<id>") solo los ve ese usuario, y tienen
// prioridad durante los 5 minutos siguientes a enviarse.
export async function GET(request) {
  const endpoint = new URL(request.url).searchParams.get("endpoint") || "";
  let objetivo = "";
  if (endpoint) {
    const sub = await d1SelectOne(
      "SELECT clerk_user_id FROM web_push_suscripciones WHERE endpoint = ?",
      [endpoint]
    ).catch(() => null);
    if (sub?.clerk_user_id) objetivo = `usuario:${sub.clerk_user_id}`;
  }
  const desde = new Date(Date.now() - 5 * 60000).toISOString();
  const fila = await d1SelectOne(
    `SELECT tipo, titulo, cuerpo, url, created_at FROM web_push_mensajes
     WHERE tipo NOT LIKE 'usuario:%' OR tipo = ?
     ORDER BY CASE WHEN tipo = ? AND created_at >= ? THEN 0 ELSE 1 END, id DESC LIMIT 1`,
    [objetivo, objetivo, desde]
  ).catch(() => null);
  return NextResponse.json(
    fila || { titulo: "neurai.dev", cuerpo: "Hay novedades en neurai.dev", url: "/" },
    { headers: { "Cache-Control": "no-store" } }
  );
}
