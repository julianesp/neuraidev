import { NextResponse } from "next/server";
import { d1SelectOne } from "@/lib/db-d1";

// Contador público de visitas de /colon. Solo devuelve el número cuando supera
// el mínimo (MIN_VISIBLE); mientras tanto responde null para no mostrar cifras
// bajas. Cuenta las visitas que registra VisitasTracker (una por pestaña/sesión).
export const dynamic = "force-dynamic";

const MIN_VISIBLE = 50;

export async function GET() {
  try {
    const fila = await d1SelectOne(
      "SELECT COUNT(*) AS n FROM visit_details WHERE page IN ('/colon', '/colon/')"
    );
    const n = Number(fila?.n) || 0;
    return NextResponse.json(
      { visitas: n > MIN_VISIBLE ? n : null },
      { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } }
    );
  } catch (e) {
    console.error("[colon/visitas]", e);
    return NextResponse.json({ visitas: null });
  }
}
