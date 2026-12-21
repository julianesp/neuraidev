import { NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth/api-auth";
import { telegram } from "@/lib/avisosPublicacion";
import { actualizarEmisora, normalizarEmisora, obtenerEmisora, puedeEditarEmisora } from "@/lib/radio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** GET /api/radio/emisoras/:id — público, solo si está aprobada. */
export async function GET(_request, { params }) {
  const { id } = await params;
  try {
    const fila = await obtenerEmisora(id);
    if (!fila || fila.estado !== "aprobada") {
      return NextResponse.json({ error: "Emisora no encontrada" }, { status: 404 });
    }
    return NextResponse.json({ emisora: normalizarEmisora(fila) });
  } catch (error) {
    console.error("[GET /api/radio/emisoras/:id]", error?.message);
    return NextResponse.json({ error: "Emisora no encontrada" }, { status: 404 });
  }
}

/**
 * PATCH /api/radio/emisoras/:id
 * Body (cualquiera): { nombre, pueblo, frecuencia, descripcion, logo_url, sitio_web, stream_url }
 * Admin u operador de la emisora. Si cambia el enlace, se verifica otra vez.
 */
export async function PATCH(request, { params }) {
  const { id } = await params;
  try {
    const { userId, user, isAdmin } = await authenticateRequest(request);
    if (!userId) return NextResponse.json({ error: "Inicia sesión" }, { status: 401 });
    if (!(await puedeEditarEmisora(user, isAdmin, id))) {
      return NextResponse.json({ error: "No puedes editar esta emisora" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const r = await actualizarEmisora(id, body);
    if (r.error) return NextResponse.json({ error: r.error }, { status: r.status || 400 });

    if (r.cambioStream && !isAdmin) {
      try {
        await telegram(
          `📻 EMISORA CAMBIÓ SU TRANSMISIÓN\n\n<b>${esc(r.emisora.nombre)}</b>\nNuevo enlace: ${esc(r.emisora.stream_url)}`
        );
      } catch (e) {
        console.error("[radio] Telegram:", e?.message);
      }
    }
    return NextResponse.json({ success: true, emisora: r.emisora });
  } catch (error) {
    console.error("[PATCH /api/radio/emisoras/:id]", error);
    return NextResponse.json({ error: "No se pudo guardar" }, { status: 500 });
  }
}
