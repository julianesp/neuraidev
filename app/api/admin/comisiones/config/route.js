import { NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth/api-auth";
import { guardarConfigComisiones, leerConfigComisiones } from "@/lib/comisiones";

export const dynamic = "force-dynamic";

async function esAdmin(request) {
  const { userId, isAdmin } = await authenticateRequest(request);
  return Boolean(userId && isAdmin);
}

// GET /api/admin/comisiones/config → { porcentaje, concepto }
export async function GET(request) {
  if (!(await esAdmin(request))) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  return NextResponse.json(await leerConfigComisiones());
}

// PATCH { porcentaje?: number (0-100), concepto?: string }
export async function PATCH(request) {
  if (!(await esAdmin(request))) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  try {
    return NextResponse.json(await guardarConfigComisiones(await request.json()));
  } catch (e) {
    if (e?.message === "PORCENTAJE_INVALIDO") {
      return NextResponse.json({ error: "El porcentaje debe estar entre 0 y 100" }, { status: 400 });
    }
    console.error("[admin/comisiones/config]", e);
    return NextResponse.json({ error: "No se pudo guardar" }, { status: 500 });
  }
}
