import { NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth/api-auth";
import { d1Execute } from "@/lib/db-d1";
import { obtenerAviso, puedePublicarEn } from "@/lib/avisos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/avisos/[id] — público. */
export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    const aviso = await obtenerAviso(id);
    if (!aviso) return NextResponse.json({ error: "Aviso no encontrado" }, { status: 404 });
    return NextResponse.json({ aviso }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[GET /api/avisos/id]", error?.message);
    return NextResponse.json({ error: "Error al obtener el aviso" }, { status: 500 });
  }
}

/** DELETE /api/avisos/[id] — admin o publicador de la entidad del aviso. */
export async function DELETE(request, { params }) {
  try {
    const { userId, user, isAdmin } = await authenticateRequest(request);
    if (!userId) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

    const { id } = await params;
    const aviso = await obtenerAviso(id);
    if (!aviso) return NextResponse.json({ error: "Aviso no encontrado" }, { status: 404 });

    if (!(await puedePublicarEn(user, isAdmin, aviso.entidad_id))) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    await d1Execute("DELETE FROM avisos WHERE id = ?", [aviso.id]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/avisos/id]", error?.message);
    return NextResponse.json({ error: "No se pudo eliminar el aviso" }, { status: 500 });
  }
}
