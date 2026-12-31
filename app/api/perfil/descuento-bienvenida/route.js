import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import { activarDescuentoRegistro } from "@/lib/descuento-cliente-server";

export const dynamic = "force-dynamic";

/**
 * POST /api/perfil/descuento-bienvenida
 * Activa (o sube de 7% a 15%) el descuento de bienvenida de la cuenta que
 * inicia sesión. Todo se decide en el servidor con los datos verificados de
 * Clerk; el cuerpo de la petición no se usa.
 */
export async function POST() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const user = await currentUser();
  const r = await activarDescuentoRegistro(user);
  if (r.estado === "error") return NextResponse.json(r, { status: 500 });
  return NextResponse.json(r);
}
