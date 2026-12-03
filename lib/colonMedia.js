// Subida de fotos y vídeos de los lugares de los pueblos (Colón y demás).
// Compartido por el panel del admin (se publica al instante) y por el aporte de
// habitantes con sesión (queda «pendiente» hasta que el admin lo apruebe).
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { d1Select, d1SelectOne, d1Execute } from '@/lib/db-d1';
import { pueblosPorSlug } from '@/lib/pueblos';

export const BUCKET = process.env.CLOUDFLARE_R2_BUCKET_NAME;
export const CDN = process.env.NEXT_PUBLIC_CLOUDFLARE_R2_PUBLIC_URL || 'https://images.neurai.dev';

export const r2 = new S3Client({
  region: 'auto',
  endpoint: process.env.CLOUDFLARE_R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.CLOUDFLARE_R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY,
  },
  // Sin esto el SDK firma un checksum del cuerpo vacío en la URL prefirmada.
  requestChecksumCalculation: 'WHEN_REQUIRED',
});

const EXT_FOTO = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'];
const EXT_VIDEO = ['mp4', 'webm', 'mov', 'mkv', '3gp'];

// Error con mensaje para el usuario y código HTTP
export class ErrorMedia extends Error {
  constructor(mensaje, status = 400) {
    super(mensaje);
    this.status = status;
  }
}

// Lugares «de sistema» de cada pueblo, creados al primer uso:
//   <pueblo>--pueblo  → «Fotos de <pueblo>»: galería general (visible; no existe para Colón)
//   <pueblo>--banner  → imágenes propuestas/subidas como portada del pueblo (oculto)
//   <pueblo>--perfil  → imágenes propuestas/subidas como foto de perfil (oculto)
const SISTEMA_RE = /^(colon|sibundoy|santiago|san-francisco)--(banner|perfil|pueblo)$/;

async function asegurarLugarSistema(id) {
  const m = id.match(SISTEMA_RE);
  if (!m) return false;
  const [, slug, tipo] = m;
  if (tipo === 'pueblo' && slug === 'colon') return false;
  const nombre = pueblosPorSlug[slug]?.nombre || slug;
  const titulo =
    tipo === 'pueblo' ? `Fotos de ${nombre}` : tipo === 'banner' ? `Portada de ${nombre}` : `Foto de perfil de ${nombre}`;
  await d1Execute(
    `INSERT OR IGNORE INTO colon_lugares (id, titulo, descripcion, orden, created_at, pueblo) VALUES (?, ?, ?, ?, ?, ?)`,
    [id, titulo, null, tipo === 'pueblo' ? 0 : 999, new Date().toISOString(), tipo === 'pueblo' ? slug : '_sistema']
  );
  return true;
}

export async function lugarExiste(id) {
  if (!id || !/^[a-z0-9-]{1,40}$/.test(id)) return false;
  if (SISTEMA_RE.test(id)) return asegurarLugarSistema(id);
  return !!(await d1SelectOne(`SELECT id FROM colon_lugares WHERE id = ?`, [id]));
}

/** Crea (si falta) «Fotos de <pueblo>» para que siempre haya dónde subir. */
export async function asegurarLugarPueblo(slug) {
  if (slug === 'colon') return;
  await asegurarLugarSistema(`${slug}--pueblo`);
}

/**
 * Si el medio es una imagen de portada o de perfil de un pueblo, la deja como la
 * actual en colon_config (id = slug del pueblo). Devuelve { pueblo, tipo } o null.
 */
export async function aplicarImagenPueblo(mediaId) {
  const fila = await d1SelectOne(`SELECT lugar_id, url FROM colon_lugar_media WHERE id = ?`, [mediaId]);
  const m = fila?.lugar_id?.match(SISTEMA_RE);
  if (!m || (m[2] !== 'banner' && m[2] !== 'perfil')) return null;
  const [, pueblo, tipo] = m;
  const col = tipo === 'banner' ? 'banner' : 'perfil';
  const ahora = new Date().toISOString();
  await d1Execute(
    `INSERT INTO colon_config (id, ${col}_url, ${col}_path, updated_at) VALUES (?, ?, NULL, ?)
     ON CONFLICT(id) DO UPDATE SET ${col}_url = excluded.${col}_url, ${col}_path = NULL, updated_at = excluded.updated_at`,
    [pueblo, fila.url, ahora]
  );
  return { pueblo, tipo };
}

async function siguienteOrden(lugarId) {
  const r = await d1SelectOne(
    `SELECT COALESCE(MAX(orden), 0) AS m FROM colon_lugar_media WHERE lugar_id = ?`,
    [lugarId]
  );
  return (r?.m || 0) + 1;
}

// Fecha en que se tomó: EXIF de la foto (hora local del celular) o, si no
// hay, la fecha del archivo que manda el navegador. Formato 'YYYY-MM-DD HH:MM'.
const FECHA_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;
export const fechaCliente = (v) => (typeof v === 'string' && FECHA_RE.test(v) ? v : null);

async function fechaExif(buffer) {
  try {
    const exifr = (await import('exifr')).default;
    const e = await exifr.parse(buffer, { pick: ['DateTimeOriginal', 'CreateDate'], reviveValues: false });
    const v = e?.DateTimeOriginal || e?.CreateDate;
    const m = typeof v === 'string' && v.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2})/);
    return m ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}` : null;
  } catch {
    return null;
  }
}

/** URL prefirmada para que el navegador suba directo a R2. */
export async function presignarSubida({ lugarId, fileName, contentType }) {
  const ext = String(fileName || '').split('.').pop()?.toLowerCase() || '';
  const ct = String(contentType || '');
  const esVideo = ct.startsWith('video/') || EXT_VIDEO.includes(ext);
  const esFoto = !esVideo && (ct.startsWith('image/') || EXT_FOTO.includes(ext));
  if (!esVideo && !esFoto) throw new ErrorMedia('Solo se aceptan fotos o vídeos');

  const extSegura = esVideo
    ? (EXT_VIDEO.includes(ext) ? ext : 'mp4')
    : (EXT_FOTO.includes(ext) ? ext : 'jpg');
  const nombre = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extSegura}`;
  const key = esVideo ? `myTown/${lugarId}/videos/${nombre}` : `myTown/${lugarId}/originales/${nombre}`;
  const tipoMime = ct || (esVideo ? 'video/mp4' : 'image/jpeg');
  const uploadUrl = await getSignedUrl(
    r2,
    new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: tipoMime }),
    { expiresIn: 3600 }
  );
  return { uploadUrl, key, contentType: tipoMime, tipo: esVideo ? 'video' : 'foto' };
}

// Inserta la fila. Sin autor y aprobado usa las columnas de siempre (funciona
// aunque la migración add-pueblos.sql no esté aplicada).
async function insertarMedia({ id, lugarId, tipo, url, thumb, full, claves, fecha, autor, estado }) {
  const ahora = new Date().toISOString();
  const orden = await siguienteOrden(lugarId);
  if (!autor && estado === 'aprobado') {
    await d1Execute(
      `INSERT INTO colon_lugar_media (id, lugar_id, tipo, url, thumb_url, full_url, claves, orden, created_at, fecha_toma)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, lugarId, tipo, url, thumb, full, JSON.stringify(claves), orden, ahora, fecha]
    );
    return;
  }
  try {
    await d1Execute(
      `INSERT INTO colon_lugar_media (id, lugar_id, tipo, url, thumb_url, full_url, claves, orden, created_at, fecha_toma, estado, autor_id, autor_nombre)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, lugarId, tipo, url, thumb, full, JSON.stringify(claves), orden, ahora, fecha, estado, autor?.id || null, autor?.nombre || null]
    );
  } catch (e) {
    if (/no column named|no such column/i.test(String(e?.message))) {
      throw new ErrorMedia('Falta aplicar la migración add-pueblos.sql', 503);
    }
    throw e;
  }
}

export async function registrarVideo({ lugarId, key, fechaArchivo, autor = null, estado = 'aprobado' }) {
  const id = crypto.randomUUID();
  const url = `${CDN}/${key}`;
  const fecha = fechaCliente(fechaArchivo);
  await insertarMedia({ id, lugarId, tipo: 'video', url, thumb: null, full: null, claves: [key], fecha, autor, estado });
  return { id, tipo: 'video', url, fecha_toma: fecha, estado };
}

export async function procesarFoto({ lugarId, key, fechaArchivo, autor = null, estado = 'aprobado' }) {
  const obj = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
  const original = Buffer.from(await obj.Body.transformToByteArray());
  const fecha = (await fechaExif(original)) || fechaCliente(fechaArchivo);
  // Cloudflare Workers: el binding IMAGES reemplaza a sharp
  const { fotoConMarca, aJpeg } = await import('@/lib/imagenesCloudflare');

  // Se decodifica el original (puede ser enorme) una sola vez y de esa copia de
  // 2400 px salen las dos versiones con la marca.
  let base;
  try {
    base = await aJpeg(original, { width: 2400, height: 2400, fit: 'scale-down', quality: 95 });
  } catch (e) {
    console.error('Colón: no se pudo leer la foto', key, e);
    throw new ErrorMedia('No se pudo leer la foto. Usa JPG, PNG o WebP.', 422);
  }

  const nombre = key.split('/').pop().replace(/\.[^.]+$/, '');
  const grande = `myTown/${lugarId}/${nombre}.jpg`;
  const chica = `myTown/${lugarId}/${nombre}-sm.jpg`;
  const completa = `myTown/${lugarId}/${nombre}-full.jpg`;
  // [destino, origen, lado, calidad]: la completa sale del original sin reducir
  // (resolución del celular); las otras dos de la copia de 2400 px.
  for (const [destino, origen, lado, calidad] of [
    [completa, original, 100000, 90],
    [grande, base, 2400, 82],
    [chica, base, 900, 78],
  ]) {
    let buf;
    try {
      buf = await fotoConMarca(origen, { lado, calidad });
    } catch (e) {
      // IMAGES acepta hasta 20 MB / ~100 MP: si el original es más grande, la
      // versión «completa» sale de la copia de 2400 px.
      if (destino !== completa) throw e;
      console.warn('Colón: original muy grande para la versión completa', key, e?.message);
      buf = await fotoConMarca(base, { lado: 2400, calidad });
    }
    await r2.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: destino,
        Body: buf,
        ContentType: 'image/jpeg',
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );
  }

  const id = crypto.randomUUID();
  const url = `${CDN}/${grande}`;
  const thumb = `${CDN}/${chica}`;
  const full = `${CDN}/${completa}`;
  await insertarMedia({ id, lugarId, tipo: 'foto', url, thumb, full, claves: [grande, chica, completa, key], fecha, autor, estado });
  return { id, tipo: 'foto', url, thumb_url: thumb, full_url: full, fecha_toma: fecha, estado };
}

/** Borra de R2 las claves de una o varias filas (best effort). */
export async function borrarClavesR2(filas) {
  const claves = filas.flatMap((f) => {
    try {
      return JSON.parse(f.claves || '[]');
    } catch {
      return [];
    }
  });
  if (claves.length === 0) return;
  await r2
    .send(new DeleteObjectsCommand({ Bucket: BUCKET, Delete: { Objects: claves.map((Key) => ({ Key })) } }))
    .catch((e) => console.error('Colón: no se pudieron borrar de R2', e));
}

export { d1Select };
