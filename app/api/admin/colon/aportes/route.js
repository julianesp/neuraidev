import { NextResponse } from 'next/server';
import { currentUser } from '@clerk/nextjs/server';
import { d1Select, d1SelectOne, d1Execute } from '@/lib/db-d1';
import { isAdminServer } from '@/lib/auth/server-roles';
import { aplicarImagenPueblo, borrarClavesR2 } from '@/lib/colonMedia';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const err = (msg, status = 400) => NextResponse.json({ error: msg }, { status });

async function requireAdmin() {
  const user = await currentUser();
  return user && isAdminServer(user) ? user : null;
}

// GET → aportes de habitantes por aprobar
export async function GET() {
  if (!(await requireAdmin())) return err('No autorizado', 403);
  try {
    const aportes = await d1Select(
      `SELECT m.id, m.lugar_id, m.tipo, m.url, m.thumb_url, m.fecha_toma, m.created_at, m.autor_nombre, m.estado,
              l.titulo AS lugar, l.pueblo
       FROM colon_lugar_media m JOIN colon_lugares l ON l.id = m.lugar_id
       WHERE m.estado IN ('pendiente', 'pendiente_portada') ORDER BY m.created_at ASC LIMIT 200`
    );
    return NextResponse.json({ aportes });
  } catch (e) {
    // Sin la migración add-pueblos.sql no hay columna estado
    if (/no such column|no column named/i.test(String(e?.message))) {
      return NextResponse.json({ aportes: [], sinMigracion: true });
    }
    console.error('[admin/colon/aportes] GET', e);
    return err('Error al cargar', 500);
  }
}

// PATCH { id, accion: 'aprobar' | 'rechazar' }
export async function PATCH(request) {
  if (!(await requireAdmin())) return err('No autorizado', 403);
  try {
    const { id, accion } = await request.json();
    const fila = await d1SelectOne(
      `SELECT id, lugar_id, claves, estado FROM colon_lugar_media WHERE id = ? AND estado IN ('pendiente', 'pendiente_portada')`,
      [String(id || '')]
    );
    if (!fila) return err('Aporte no encontrado', 404);

    if (accion === 'aprobar') {
      // Propuesta de portada: pasa a ser la primera foto del lugar; el resto, al final
      const esPortada = fila.estado === 'pendiente_portada';
      const r = await d1SelectOne(
        esPortada
          ? `SELECT COALESCE(MIN(orden), 0) - 1 AS o FROM colon_lugar_media WHERE lugar_id = ? AND estado = 'aprobado'`
          : `SELECT COALESCE(MAX(orden), 0) + 1 AS o FROM colon_lugar_media WHERE lugar_id = ? AND estado = 'aprobado'`,
        [fila.lugar_id]
      );
      await d1Execute(`UPDATE colon_lugar_media SET estado = 'aprobado', orden = ? WHERE id = ?`, [
        r?.o ?? 1,
        fila.id,
      ]);
      // Si era la portada o la foto de perfil de un pueblo, pasa a ser la actual
      await aplicarImagenPueblo(fila.id);
      return NextResponse.json({ ok: true });
    }
    if (accion === 'rechazar') {
      await d1Execute(`DELETE FROM colon_lugar_media WHERE id = ?`, [fila.id]);
      await borrarClavesR2([fila]);
      return NextResponse.json({ ok: true });
    }
    return err('Acción no válida');
  } catch (e) {
    console.error('[admin/colon/aportes] PATCH', e);
    return err('Error al guardar', 500);
  }
}
