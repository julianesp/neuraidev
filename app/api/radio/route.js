import { NextResponse } from "next/server";
import { listarEmisorasPublicas } from "@/lib/radio";
import { esPuebloValido } from "@/lib/pueblos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/radio[?pueblo=sibundoy]
 * Público. Emisoras aprobadas con el enlace que deben usar los reproductores
 * (`reproducir_url`, siempre https). Lo consume /radio y la app Neurai.
 */
export async function GET(request) {
  try {
    const q = new URL(request.url).searchParams.get("pueblo");
    const emisoras = await listarEmisorasPublicas({ pueblo: esPuebloValido(q) ? q : null });
    return NextResponse.json(
      { emisoras },
      { headers: { "Cache-Control": "public, max-age=60, s-maxage=60", "Access-Control-Allow-Origin": "*" } }
    );
  } catch (error) {
    console.error("[GET /api/radio]", error?.message);
    return NextResponse.json({ emisoras: [] }, { headers: { "Cache-Control": "no-store" } });
  }
}
