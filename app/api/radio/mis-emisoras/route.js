import { NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth/api-auth";
import { correosDeUsuario } from "@/lib/avisos";
import { telegram } from "@/lib/avisosPublicacion";
import { crearEmisora, emisorasDelUsuario, nombrePueblo } from "@/lib/radio";
import { d1SelectOne } from "@/lib/db-d1";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SIN_CACHE = { "Cache-Control": "no-store" };
const MAX_PENDIENTES = 2;
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * GET /api/radio/mis-emisoras
 * Emisoras que el usuario puede editar (vacío si no administra ninguna).
 */
export async function GET(request) {
  try {
    const { userId, user, isAdmin } = await authenticateRequest(request);
    if (!userId) return NextResponse.json({ emisoras: [], isAdmin: false }, { headers: SIN_CACHE });
    const emisoras = await emisorasDelUsuario(user, isAdmin);
    return NextResponse.json({ emisoras, isAdmin }, { headers: SIN_CACHE });
  } catch (error) {
    console.error("[GET /api/radio/mis-emisoras]", error?.message);
    return NextResponse.json({ emisoras: [], isAdmin: false }, { headers: SIN_CACHE });
  }
}

/**
 * POST /api/radio/mis-emisoras
 * Body: { nombre, pueblo, stream_url, frecuencia?, descripcion?, logo_url?, sitio_web? }
 * Una emisora registra su transmisión. Queda «pendiente» hasta que el admin
 * la apruebe en /dashboard/radio. Quien la registra queda como operador.
 */
export async function POST(request) {
  try {
    const { userId, user, isAdmin } = await authenticateRequest(request);
    if (!userId) return NextResponse.json({ error: "Inicia sesión para registrar tu emisora" }, { status: 401 });

    const correos = correosDeUsuario(user);
    if (correos.length === 0) {
      return NextResponse.json({ error: "Tu cuenta necesita un correo para registrar una emisora" }, { status: 400 });
    }

    if (!isAdmin) {
      const pendientes = await d1SelectOne(
        "SELECT COUNT(*) AS n FROM radio_emisoras WHERE creado_por = ? AND estado = 'pendiente'",
        [userId]
      ).catch(() => null);
      if ((pendientes?.n || 0) >= MAX_PENDIENTES) {
        return NextResponse.json(
          { error: "Ya tienes emisoras esperando aprobación. Te avisaremos cuando estén al aire." },
          { status: 429 }
        );
      }
    }

    const body = await request.json().catch(() => ({}));
    const r = await crearEmisora({
      body,
      estado: isAdmin ? "aprobada" : "pendiente",
      creadoPor: userId,
      operadores: [correos[0]],
    });
    if (r.error) return NextResponse.json({ error: r.error }, { status: r.status || 400 });

    if (!isAdmin) {
      try {
        await telegram(
          `📻 NUEVA EMISORA POR APROBAR\n\n<b>${esc(r.emisora.nombre)}</b> · ${esc(nombrePueblo(r.emisora.pueblo))}\n` +
            `Registrada por ${esc(correos[0])}\n\nApruébala en /dashboard/radio`
        );
      } catch (e) {
        console.error("[radio] Telegram:", e?.message);
      }
    }

    return NextResponse.json({ success: true, emisora: r.emisora }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/radio/mis-emisoras]", error);
    return NextResponse.json({ error: "No se pudo registrar la emisora" }, { status: 500 });
  }
}
