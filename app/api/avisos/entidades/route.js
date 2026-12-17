import { NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth/api-auth";
import { d1Execute, d1Select, d1SelectOne } from "@/lib/db-d1";
import { esPuebloValido } from "@/lib/pueblos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function soloAdmin(request) {
  const { userId, isAdmin } = await authenticateRequest(request);
  if (!userId) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  if (!isAdmin) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  return null;
}

const slug = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

const esEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

/** GET /api/avisos/entidades — admin: entidades con sus correos publicadores. */
export async function GET(request) {
  const denegado = await soloAdmin(request);
  if (denegado) return denegado;
  try {
    const [entidades, publicadores] = await Promise.all([
      d1Select("SELECT id, nombre, pueblo, created_at FROM avisos_entidades ORDER BY nombre"),
      d1Select("SELECT email, entidad_id FROM avisos_publicadores ORDER BY email"),
    ]);
    return NextResponse.json({
      entidades: entidades.map((e) => ({
        ...e,
        publicadores: publicadores.filter((p) => p.entidad_id === e.id).map((p) => p.email),
      })),
    });
  } catch (error) {
    console.error("[GET /api/avisos/entidades]", error?.message);
    return NextResponse.json(
      { error: "No se pudieron leer las entidades. ¿Aplicaste migrations/add-avisos.sql?" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/avisos/entidades — admin.
 *   { accion: "crear", nombre, pueblo }            → nueva entidad
 *   { accion: "agregar-publicador", entidad_id, email }
 *   { accion: "quitar-publicador", entidad_id, email }
 *   { accion: "eliminar", entidad_id }             → borra entidad, publicadores y sus avisos
 */
export async function POST(request) {
  const denegado = await soloAdmin(request);
  if (denegado) return denegado;

  try {
    const body = await request.json().catch(() => ({}));
    const ahora = new Date().toISOString();

    switch (body.accion) {
      case "crear": {
        const nombre = String(body.nombre || "").trim().slice(0, 100);
        const pueblo = esPuebloValido(body.pueblo) ? body.pueblo : "colon";
        const id = slug(`${nombre}-${pueblo}`);
        if (!nombre || !id) {
          return NextResponse.json({ error: "Escribe el nombre de la entidad" }, { status: 400 });
        }
        if (await d1SelectOne("SELECT id FROM avisos_entidades WHERE id = ?", [id])) {
          return NextResponse.json({ error: "Ya existe una entidad con ese nombre en ese pueblo" }, { status: 409 });
        }
        await d1Execute(
          "INSERT INTO avisos_entidades (id, nombre, pueblo, created_at) VALUES (?, ?, ?, ?)",
          [id, nombre, pueblo, ahora]
        );
        return NextResponse.json({ success: true, id }, { status: 201 });
      }

      case "agregar-publicador": {
        const email = String(body.email || "").trim().toLowerCase();
        if (!esEmail(email)) return NextResponse.json({ error: "Correo no válido" }, { status: 400 });
        if (!(await d1SelectOne("SELECT id FROM avisos_entidades WHERE id = ?", [body.entidad_id]))) {
          return NextResponse.json({ error: "Entidad no encontrada" }, { status: 404 });
        }
        await d1Execute(
          "INSERT OR IGNORE INTO avisos_publicadores (email, entidad_id, created_at) VALUES (?, ?, ?)",
          [email, body.entidad_id, ahora]
        );
        return NextResponse.json({ success: true });
      }

      case "quitar-publicador": {
        await d1Execute("DELETE FROM avisos_publicadores WHERE email = ? AND entidad_id = ?", [
          String(body.email || "").trim().toLowerCase(),
          body.entidad_id,
        ]);
        return NextResponse.json({ success: true });
      }

      case "eliminar": {
        await d1Execute("DELETE FROM avisos_publicadores WHERE entidad_id = ?", [body.entidad_id]);
        await d1Execute("DELETE FROM avisos WHERE entidad_id = ?", [body.entidad_id]);
        await d1Execute("DELETE FROM avisos_entidades WHERE id = ?", [body.entidad_id]);
        return NextResponse.json({ success: true });
      }

      default:
        return NextResponse.json({ error: "Acción no válida" }, { status: 400 });
    }
  } catch (error) {
    console.error("[POST /api/avisos/entidades]", error?.message);
    return NextResponse.json({ error: "Error al guardar" }, { status: 500 });
  }
}
