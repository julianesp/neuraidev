import { NextResponse } from 'next/server';
import { currentUser } from '@clerk/nextjs/server';
import { d1Select, d1SelectOne, d1Execute } from '@/lib/db-d1';
import { isAdminServer } from '@/lib/auth/server-roles';
import { esPuebloValido } from '@/lib/pueblos';
import {
  ErrorMedia,
  aplicarImagenPueblo,
  borrarClavesR2,
  lugarExiste,
  presignarSubida,
  procesarFoto,
  registrarVideo,
} from '@/lib/colonMedia';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Las fotos originales del celular pueden ser de 200 MP: procesarlas toma tiempo.
export const maxDuration = 300;

async function requireAdmin() {
  const user = await currentUser();
  if (!user || !isAdminServer(user)) return null;
  return user;
}

const slug = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

const err = (msg, status = 400) => NextResponse.json({ error: msg }, { status });

// POST /api/admin/colon/lugares — según body.accion:
//   'crear_lugar'  { titulo, descripcion?, pueblo? }
//   'presign'      { lugar_id, fileName, contentType } → URL para subir directo a R2
//   'foto'         { lugar_id, key } → genera 2400/900 px con marca y la registra
//   'video'        { lugar_id, key } → registra el vídeo ya subido
// Lo que sube el admin se publica al instante.
export async function POST(request) {
  try {
    if (!(await requireAdmin())) return err('No autorizado', 403);
    const body = await request.json();
    const ahora = new Date().toISOString();

    if (body.accion === 'crear_lugar') {
      const titulo = (body.titulo || '').trim();
      if (!titulo) return err('El nombre del lugar es requerido');
      const pueblo = esPuebloValido(body.pueblo) ? body.pueblo : 'colon';
      let id = slug(titulo) || `lugar-${Date.now()}`;
      if (await lugarExiste(id)) id = `${id}-${Date.now().toString(36)}`;
      const max = await d1SelectOne(`SELECT COALESCE(MAX(orden), 0) AS m FROM colon_lugares`);
      const desc = (body.descripcion || '').trim() || null;
      try {
        await d1Execute(
          `INSERT INTO colon_lugares (id, titulo, descripcion, orden, created_at, pueblo) VALUES (?, ?, ?, ?, ?, ?)`,
          [id, titulo, desc, (max?.m || 0) + 1, ahora, pueblo]
        );
      } catch (e) {
        // Sin la migración add-pueblos.sql solo se pueden crear lugares de Colón
        if (pueblo !== 'colon' || !/no column named|no such column/i.test(String(e?.message))) {
          if (pueblo !== 'colon') return err('Falta aplicar la migración add-pueblos.sql', 503);
          throw e;
        }
        await d1Execute(
          `INSERT INTO colon_lugares (id, titulo, descripcion, orden, created_at) VALUES (?, ?, ?, ?, ?)`,
          [id, titulo, desc, (max?.m || 0) + 1, ahora]
        );
      }
      return NextResponse.json({ lugar: { id, titulo, descripcion: body.descripcion || '', pueblo } });
    }

    const lugarId = body.lugar_id;
    if (!(await lugarExiste(lugarId))) return err('Lugar no encontrado', 404);

    if (body.accion === 'presign') {
      return NextResponse.json(
        await presignarSubida({ lugarId, fileName: body.fileName, contentType: body.contentType })
      );
    }

    const key = String(body.key || '');
    if (!key.startsWith(`myTown/${lugarId}/`) || key.includes('..')) return err('Archivo inválido');

    if (body.accion === 'video') {
      return NextResponse.json({ media: await registrarVideo({ lugarId, key, fechaArchivo: body.fecha_archivo }) });
    }
    if (body.accion === 'foto') {
      return NextResponse.json({ media: await procesarFoto({ lugarId, key, fechaArchivo: body.fecha_archivo }) });
    }

    return err('Acción no válida');
  } catch (error) {
    if (error instanceof ErrorMedia) return err(error.message, error.status);
    console.error('Error en POST /api/admin/colon/lugares:', error);
    return err('Error al procesar la solicitud', 500);
  }
}

// Intercambia la posición de una fila con su vecina (dir -1 sube, +1 baja)
// y deja el orden numerado 1..n.
async function mover(tabla, filtro, params, id, dir) {
  const filas = await d1Select(
    `SELECT id FROM ${tabla} ${filtro} ORDER BY orden ASC, created_at ASC`,
    params
  );
  const i = filas.findIndex((f) => f.id === id);
  const j = i + (dir < 0 ? -1 : 1);
  if (i < 0 || j < 0 || j >= filas.length) return;
  [filas[i], filas[j]] = [filas[j], filas[i]];
  for (const [n, f] of filas.entries()) {
    await d1Execute(`UPDATE ${tabla} SET orden = ? WHERE id = ?`, [n + 1, f.id]);
  }
}

// PATCH /api/admin/colon/lugares — según body.accion:
//   'editar_lugar' { id, titulo, descripcion? }
//   'mover_lugar'  { id, dir: -1 | 1 }
//   'mover_media'  { id, dir: -1 | 1 }   (la primera foto es la portada)
//   'portada'      { id }                → pasa esa foto/vídeo al primer lugar
export async function PATCH(request) {
  try {
    if (!(await requireAdmin())) return err('No autorizado', 403);
    const body = await request.json();
    const id = String(body.id || '');
    if (!id) return err('Falta id');

    if (body.accion === 'editar_lugar') {
      const titulo = (body.titulo || '').trim();
      if (!titulo) return err('El nombre del lugar es requerido');
      await d1Execute(`UPDATE colon_lugares SET titulo = ?, descripcion = ? WHERE id = ?`, [
        titulo.slice(0, 80),
        (body.descripcion || '').trim().slice(0, 600) || null,
        id,
      ]);
      return NextResponse.json({ ok: true });
    }

    // Deja una imagen ya subida como portada o foto de perfil del pueblo
    if (body.accion === 'imagen_pueblo') {
      const r = await aplicarImagenPueblo(id);
      return r ? NextResponse.json({ ok: true, ...r }) : err('No es una imagen de portada o perfil', 400);
    }

    if (body.accion === 'mover_lugar') {
      await mover('colon_lugares', '', [], id, Number(body.dir));
      return NextResponse.json({ ok: true });
    }

    if (body.accion === 'mover_media' || body.accion === 'portada') {
      const fila = await d1SelectOne(`SELECT lugar_id FROM colon_lugar_media WHERE id = ?`, [id]);
      if (!fila) return err('No encontrado', 404);
      if (body.accion === 'mover_media') {
        await mover('colon_lugar_media', 'WHERE lugar_id = ?', [fila.lugar_id], id, Number(body.dir));
      } else {
        await d1Execute(
          `UPDATE colon_lugar_media SET orden = (SELECT COALESCE(MIN(orden), 0) - 1 FROM colon_lugar_media WHERE lugar_id = ?) WHERE id = ?`,
          [fila.lugar_id, id]
        );
      }
      return NextResponse.json({ ok: true });
    }

    return err('Acción no válida');
  } catch (error) {
    console.error('Error en PATCH /api/admin/colon/lugares:', error);
    return err('Error al guardar', 500);
  }
}

// DELETE /api/admin/colon/lugares?media_id=…  → borra una foto/vídeo
// DELETE /api/admin/colon/lugares?lugar_id=…  → borra un lugar creado desde la página
export async function DELETE(request) {
  try {
    if (!(await requireAdmin())) return err('No autorizado', 403);
    const { searchParams } = new URL(request.url);
    const mediaId = searchParams.get('media_id');
    const lugarId = searchParams.get('lugar_id');

    let filas = [];
    if (mediaId) {
      filas = await d1Select(`SELECT id, claves FROM colon_lugar_media WHERE id = ?`, [mediaId]);
      if (filas.length === 0) return err('No encontrado', 404);
      await d1Execute(`DELETE FROM colon_lugar_media WHERE id = ?`, [mediaId]);
    } else if (lugarId) {
      filas = await d1Select(`SELECT id, claves FROM colon_lugar_media WHERE lugar_id = ?`, [lugarId]);
      await d1Execute(`DELETE FROM colon_lugar_media WHERE lugar_id = ?`, [lugarId]);
      await d1Execute(`DELETE FROM colon_lugares WHERE id = ?`, [lugarId]);
    } else {
      return err('Falta media_id o lugar_id');
    }

    await borrarClavesR2(filas);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error en DELETE /api/admin/colon/lugares:', error);
    return err('Error al borrar', 500);
  }
}
