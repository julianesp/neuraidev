import { NextResponse } from "next/server";
import { leerAjustes } from "@/lib/ajustesSitio";

export const dynamic = "force-dynamic";

// Ajustes públicos del sitio (p. ej. si el giro de 360° está activo).
export async function GET() {
  const ajustes = await leerAjustes();
  return NextResponse.json(ajustes, { headers: { "Cache-Control": "public, max-age=30, s-maxage=60" } });
}
