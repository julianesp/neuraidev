import { NextResponse } from "next/server";
import { d1SelectOne } from "@/lib/db-d1";

export const dynamic = "force-dynamic";

// Último aviso enviado: lo lee el service worker cuando llega un push sin carga.
export async function GET() {
  const fila = await d1SelectOne(
    "SELECT tipo, titulo, cuerpo, url, created_at FROM web_push_mensajes ORDER BY id DESC LIMIT 1"
  ).catch(() => null);
  return NextResponse.json(
    fila || { titulo: "neurai.dev", cuerpo: "Hay novedades en neurai.dev", url: "/" },
    { headers: { "Cache-Control": "no-store" } }
  );
}
