import { NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth/api-auth";
import { d1Execute, d1SelectOne } from "@/lib/db-d1";
import { asegurarTablasRadio, crearEmisora, listarTodasLasEmisoras } from "@/lib/radio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function soloAdmin(request) {
  const { userId, isAdmin } = await authenticateRequest(request);
  if (!userId) return { respuesta: NextResponse.json({ error: "No autenticado" }, { status: 401 }) };
  if (!isAdmin) return { respuesta: NextResponse.json({ error: "No autorizado" }, { status: 403 }) };
  return { userId };
}

const esEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

/** GET /api/radio/admin — todas las emisoras (pendientes primero) con sus operadores. */
export async function GET(request) {
  const { respuesta } = await soloAdmin(request);
  if (respuesta) return respuesta;
  try {
    return NextResponse.json(
      { emisoras: await listarTodasLasEmisoras() },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[GET /api/radio/admin]", error?.message);
    return NextResponse.json({ error: "No se pudieron leer las emisoras" }, { status: 500 });
  }
}

/**
 * POST /api/radio/admin
 *   { accion: "crear", nombre, pueblo, stream_url, ..., email_operador? } → queda aprobada
 *   { accion: "estado", emisora_id, estado: "aprobada"|"pausada"|"pendiente" }
 *   { accion: "orden", emisora_id, orden }
 *   { accion: "agregar-operador", emisora_id, email }
 *   { accion: "quitar-operador", emisora_id, email }
 *   { accion: "eliminar", emisora_id }
 */
export async function POST(request) {
  const { respuesta, userId } = await soloAdmin(request);
  if (respuesta) return respuesta;

  try {
    await asegurarTablasRadio();
    const body = await request.json().catch(() => ({}));
    const ahora = new Date().toISOString();
    const existe = async () =>
      !!(await d1SelectOne("SELECT id FROM radio_emisoras WHERE id = ?", [String(body.emisora_id || "")]));

    switch (body.accion) {
      case "crear": {
        const email = String(body.email_operador || "").trim().toLowerCase();
        if (email && !esEmail(email)) return NextResponse.json({ error: "Correo no válido" }, { status: 400 });
        const r = await crearEmisora({ body, estado: "aprobada", creadoPor: userId, operadores: email ? [email] : [] });
        if (r.error) return NextResponse.json({ error: r.error }, { status: r.status || 400 });
        return NextResponse.json({ success: true, emisora: r.emisora }, { status: 201 });
      }

      case "estado": {
        if (!["aprobada", "pausada", "pendiente"].includes(body.estado)) {
          return NextResponse.json({ error: "Estado no válido" }, { status: 400 });
        }
        if (!(await existe())) return NextResponse.json({ error: "Emisora no encontrada" }, { status: 404 });
        await d1Execute("UPDATE radio_emisoras SET estado = ?, updated_at = ? WHERE id = ?", [
          body.estado,
          ahora,
          body.emisora_id,
        ]);
        return NextResponse.json({ success: true });
      }

      case "orden": {
        const orden = Math.max(-100, Math.min(100, parseInt(body.orden, 10) || 0));
        await d1Execute("UPDATE radio_emisoras SET orden = ?, updated_at = ? WHERE id = ?", [
          orden,
          ahora,
          body.emisora_id,
        ]);
        return NextResponse.json({ success: true });
      }

      case "agregar-operador": {
        const email = String(body.email || "").trim().toLowerCase();
        if (!esEmail(email)) return NextResponse.json({ error: "Correo no válido" }, { status: 400 });
        if (!(await existe())) return NextResponse.json({ error: "Emisora no encontrada" }, { status: 404 });
        await d1Execute(
          "INSERT OR IGNORE INTO radio_operadores (email, emisora_id, created_at) VALUES (?, ?, ?)",
          [email, body.emisora_id, ahora]
        );
        return NextResponse.json({ success: true });
      }

      case "quitar-operador": {
        await d1Execute("DELETE FROM radio_operadores WHERE email = ? AND emisora_id = ?", [
          String(body.email || "").trim().toLowerCase(),
          body.emisora_id,
        ]);
        return NextResponse.json({ success: true });
      }

      case "eliminar": {
        await d1Execute("DELETE FROM radio_operadores WHERE emisora_id = ?", [body.emisora_id]);
        await d1Execute("DELETE FROM radio_emisoras WHERE id = ?", [body.emisora_id]);
        return NextResponse.json({ success: true });
      }

      default:
        return NextResponse.json({ error: "Acción no válida" }, { status: 400 });
    }
  } catch (error) {
    console.error("[POST /api/radio/admin]", error);
    return NextResponse.json({ error: "Error al guardar" }, { status: 500 });
  }
}
