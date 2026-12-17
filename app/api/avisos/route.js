import { NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth/api-auth";
import { d1Execute } from "@/lib/db-d1";
import {
  correosDeUsuario,
  esCategoriaValida,
  listarAvisos,
  notificarAviso,
  obtenerAviso,
  puedePublicarEn,
} from "@/lib/avisos";
import { esPuebloValido } from "@/lib/pueblos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SIN_CACHE = { "Cache-Control": "no-store, max-age=0" };

/**
 * GET /api/avisos[?pueblo=colon&limite=30]
 * Público. Avisos más recientes primero. Sin caché para que lo recién
 * publicado aparezca al instante.
 */
export async function GET(request) {
  try {
    const params = new URL(request.url).searchParams;
    const q = params.get("pueblo");
    const pueblo = esPuebloValido(q) ? q : null;
    const avisos = await listarAvisos({ pueblo, limite: params.get("limite") });
    return NextResponse.json({ avisos }, { headers: SIN_CACHE });
  } catch (error) {
    console.error("[GET /api/avisos]", error?.message);
    // Si la tabla aún no existe, la app y la web muestran "sin avisos".
    return NextResponse.json({ avisos: [] }, { headers: SIN_CACHE });
  }
}

/**
 * POST /api/avisos
 * Body: { entidad_id, titulo, contenido, categoria?, imagen_url?, urgente?, notificar? }
 * Solo admin o publicadores autorizados de esa entidad.
 */
export async function POST(request) {
  try {
    const { userId, user, isAdmin } = await authenticateRequest(request);
    if (!userId) {
      return NextResponse.json({ error: "Inicia sesión para publicar" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const entidadId = String(body.entidad_id || "").trim();
    const titulo = String(body.titulo || "").trim().slice(0, 140);
    const contenido = String(body.contenido || "").trim().slice(0, 3000);
    const categoria = esCategoriaValida(body.categoria) ? body.categoria : "aviso";
    const imagen = typeof body.imagen_url === "string" && /^https:\/\//.test(body.imagen_url)
      ? body.imagen_url.slice(0, 500)
      : null;
    const urgente = body.urgente ? 1 : 0;
    const notificar = body.notificar !== false;

    if (!titulo || !contenido) {
      return NextResponse.json({ error: "Escribe un título y el detalle del aviso" }, { status: 400 });
    }

    const entidad = await puedePublicarEn(user, isAdmin, entidadId);
    if (!entidad) {
      return NextResponse.json(
        { error: "No estás autorizado para publicar a nombre de esta entidad" },
        { status: 403 }
      );
    }

    const meta = await d1Execute(
      `INSERT INTO avisos (entidad_id, pueblo, categoria, titulo, contenido, imagen_url, urgente,
         autor_clerk_id, autor_email, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entidad.id,
        entidad.pueblo,
        categoria,
        titulo,
        contenido,
        imagen,
        urgente,
        userId,
        correosDeUsuario(user)[0] || null,
        new Date().toISOString(),
      ]
    );

    const aviso = await obtenerAviso(meta.last_row_id);
    const notificaciones = notificar && aviso ? await notificarAviso(aviso) : null;

    return NextResponse.json({ success: true, aviso, notificaciones }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/avisos]", error);
    return NextResponse.json({ error: "No se pudo publicar el aviso" }, { status: 500 });
  }
}
