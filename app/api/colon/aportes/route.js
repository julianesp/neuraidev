import { NextResponse } from 'next/server';
import { auth, currentUser } from '@clerk/nextjs/server';
import { HeadObjectCommand, DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { d1SelectOne } from '@/lib/db-d1';
import { telegram } from '@/lib/avisosPublicacion';
import {
  BUCKET,
  ErrorMedia,
  lugarExiste,
  presignarSubida,
  procesarFoto,
  r2,
  registrarVideo,
} from '@/lib/colonMedia';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Aportes de habitantes: cualquier persona con sesión puede proponer fotos y
// vídeos a un lugar. Quedan «pendiente» y solo se publican cuando el admin los
// aprueba (/dashboard/colon).
const MAX_PENDIENTES = 12; // por persona
const MAX_FOTO = 40 * 1024 * 1024;
const MAX_VIDEO = 300 * 1024 * 1024;

const err = (msg, status = 400) => NextResponse.json({ error: msg }, { status });

async function pendientesDe(userId) {
  try {
    const r = await d1SelectOne(
      `SELECT COUNT(*) AS n FROM colon_lugar_media WHERE autor_id = ? AND estado LIKE 'pendiente%'`,
      [userId]
    );
    return Number(r?.n) || 0;
  } catch {
    return 0;
  }
}

// POST /api/colon/aportes — body.accion: 'presign' | 'foto' | 'video'
// Con body.portada = true (solo foto) es una PROPUESTA DE PORTADA del lugar: estado
// 'pendiente_portada'; al aprobarla el admin pasa a ser la primera foto.
export async function POST(request) {
  try {
    const { userId } = await auth();
    if (!userId) return err('Inicia sesión para compartir fotos y vídeos', 401);
    const body = await request.json();
    const lugarId = body.lugar_id;
    if (!(await lugarExiste(lugarId))) return err('Lugar no encontrado', 404);

    if ((await pendientesDe(userId)) >= MAX_PENDIENTES) {
      return err('Tienes varios aportes esperando aprobación. Cuando se revisen podrás enviar más.', 429);
    }

    if (body.accion === 'presign') {
      return NextResponse.json(
        await presignarSubida({ lugarId, fileName: body.fileName, contentType: body.contentType })
      );
    }

    const key = String(body.key || '');
    if (!key.startsWith(`myTown/${lugarId}/`) || key.includes('..')) return err('Archivo inválido');

    // El tamaño real lo conoce R2: se revisa antes de procesar
    let tam = 0;
    try {
      const h = await r2.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
      tam = h.ContentLength || 0;
    } catch {
      return err('No se encontró el archivo subido', 404);
    }
    const limite = body.accion === 'video' ? MAX_VIDEO : MAX_FOTO;
    if (tam > limite) {
      await r2.send(new DeleteObjectsCommand({ Bucket: BUCKET, Delete: { Objects: [{ Key: key }] } })).catch(() => {});
      return err(`El archivo es muy pesado (máximo ${Math.round(limite / 1048576)} MB)`);
    }

    const user = await currentUser();
    const autor = {
      id: userId,
      nombre: user?.fullName || user?.firstName || user?.emailAddresses?.[0]?.emailAddress || 'Habitante',
    };

    const esPortada = body.portada === true;
    let media;
    if (body.accion === 'video') {
      if (esPortada) return err('La portada debe ser una foto');
      media = await registrarVideo({ lugarId, key, fechaArchivo: body.fecha_archivo, autor, estado: 'pendiente' });
    } else if (body.accion === 'foto') {
      media = await procesarFoto({
        lugarId,
        key,
        fechaArchivo: body.fecha_archivo,
        autor,
        estado: esPortada ? 'pendiente_portada' : 'pendiente',
      });
    } else {
      return err('Acción no válida');
    }

    // Aviso al admin (best effort)
    const lugar = await d1SelectOne(`SELECT titulo FROM colon_lugares WHERE id = ?`, [lugarId]).catch(() => null);
    telegram(
      `📸 <b>${esPortada ? 'PROPUESTA DE PORTADA' : 'NUEVO APORTE'} POR APROBAR</b>\n\n${autor.nombre} ${esPortada ? 'propone una nueva portada para' : `subió ${media.tipo === 'video' ? 'un vídeo' : 'una foto'} a`} «${lugar?.titulo || lugarId}».\n\nRevísalo en https://neurai.dev/dashboard/colon`
    ).catch(() => {});

    return NextResponse.json({ media });
  } catch (error) {
    if (error instanceof ErrorMedia) return err(error.message, error.status);
    console.error('Error en POST /api/colon/aportes:', error);
    return err('No se pudo procesar el aporte', 500);
  }
}
