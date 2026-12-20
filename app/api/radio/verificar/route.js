import { NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth/api-auth";
import { verificarStream } from "@/lib/radio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/radio/verificar  { url }
 * Con sesión iniciada. Comprueba que el enlace entregue audio en vivo antes
 * de guardarlo. Responde { ok, url, tipo, formato, https } o { ok:false, error }.
 */
export async function POST(request) {
  const { userId } = await authenticateRequest(request);
  if (!userId) return NextResponse.json({ ok: false, error: "Inicia sesión" }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const resultado = await verificarStream(body.url);
  return NextResponse.json(resultado, { headers: { "Cache-Control": "no-store" } });
}
