import { NextResponse } from "next/server";
import { currentUser } from "@clerk/nextjs/server";
import { isAdminServer } from "@/lib/auth/server-roles";
import { guardarAjustes, leerAjustes } from "@/lib/ajustesSitio";

export const dynamic = "force-dynamic";

async function requireAdmin() {
  const user = await currentUser();
  return user && isAdminServer(user);
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  return NextResponse.json(await leerAjustes());
}

// PATCH { giro360: true|false }
export async function PATCH(request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  try {
    const cuerpo = await request.json();
    return NextResponse.json(await guardarAjustes(cuerpo));
  } catch (e) {
    console.error("[admin/ajustes]", e);
    return NextResponse.json({ error: "No se pudo guardar" }, { status: 500 });
  }
}
