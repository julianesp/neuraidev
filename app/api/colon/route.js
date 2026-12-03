import { NextResponse } from 'next/server';
import { d1Select, d1SelectOne } from '@/lib/db-d1';
import { esPuebloValido } from '@/lib/pueblos';
import { asegurarLugarPueblo } from '@/lib/colonMedia';

export const dynamic = 'force-dynamic';

// GET /api/colon[?pueblo=sibundoy]
// Datos públicos: lugares y fotos/vídeos APROBADOS del pueblo (por defecto
// Colón). Para Colón también devuelve configuración (banner + foto de perfil)
// y los eventos del grid.
export async function GET(request) {
  try {
    const q = new URL(request.url).searchParams.get('pueblo');
    const pueblo = esPuebloValido(q) ? q : 'colon';
    const esColon = pueblo === 'colon';

    // Portada y foto de perfil de cada pueblo (id = slug en colon_config)
    const config = await d1SelectOne(
      `SELECT id, banner_url, perfil_url, titulo, descripcion FROM colon_config WHERE id = ?`,
      [pueblo]
    ).catch(() => null);

    // Cada pueblo siempre tiene «Fotos de <pueblo>» para poder subir contenido
    if (!esColon) await asegurarLugarPueblo(pueblo).catch(() => {});

    const eventos = esColon
      ? await d1Select(
          `SELECT id, titulo, descripcion, portada_url, fecha_evento, destacado, orden
           FROM colon_eventos ORDER BY orden ASC, created_at DESC`
        )
      : [];

    // Lugares y medios. Con la migración add-pueblos.sql se filtra por pueblo y
    // solo se muestra lo aprobado; sin ella (Colón) se usan las consultas de siempre.
    // Si fallan, lugares = null y la página usa app/colon/lugares.js de respaldo.
    let lugares;
    let media;
    try {
      [lugares, media] = await Promise.all([
        d1Select(
          `SELECT id, titulo, descripcion FROM colon_lugares WHERE pueblo = ? ORDER BY orden ASC, created_at ASC`,
          [pueblo]
        ),
        d1Select(
          `SELECT m.id, m.lugar_id, m.tipo, m.url, m.thumb_url, m.full_url, m.fecha_toma
           FROM colon_lugar_media m JOIN colon_lugares l ON l.id = m.lugar_id
           WHERE l.pueblo = ? AND m.estado = 'aprobado'
           ORDER BY m.orden ASC, m.created_at ASC`,
          [pueblo]
        ),
      ]);
    } catch {
      if (esColon) {
        [lugares, media] = await Promise.all([
          d1Select(`SELECT id, titulo, descripcion FROM colon_lugares ORDER BY orden ASC, created_at ASC`).catch(() => null),
          d1Select(
            `SELECT id, lugar_id, tipo, url, thumb_url, full_url, fecha_toma FROM colon_lugar_media
             ORDER BY orden ASC, created_at ASC`
          ).catch(() => []),
        ]);
      } else {
        lugares = [];
        media = [];
      }
    }

    return NextResponse.json({
      config: config || { titulo: esColon ? 'Colón, Putumayo' : null },
      eventos,
      lugares,
      media,
    });
  } catch (error) {
    console.error('Error en GET /api/colon:', error);
    return NextResponse.json({ error: 'Error al obtener los datos' }, { status: 500 });
  }
}
