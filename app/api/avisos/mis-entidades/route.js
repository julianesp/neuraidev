import { NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth/api-auth";
import { entidadesPermitidas } from "@/lib/avisos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/avisos/mis-entidades
 * Entidades a cuyo nombre puede publicar el usuario (vacío si no es publicador).
 * La app y la web lo usan para mostrar u ocultar el botón «Publicar aviso».
 */
export async function GET(request) {
  try {
    const { userId, user, isAdmin } = await authenticateRequest(request);
    if (!userId) return NextResponse.json({ entidades: [], isAdmin: false });
    const entidades = await entidadesPermitidas(user, isAdmin);
    return NextResponse.json({ entidades, isAdmin }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[GET /api/avisos/mis-entidades]", error?.message);
    return NextResponse.json({ entidades: [], isAdmin: false });
  }
}
