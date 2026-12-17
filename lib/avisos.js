// Avisos de la comunidad: reportes que publican entidades autorizadas (p. ej. el
// acueducto de Colón) y que deben verse al instante en la app y en la web.
// Tablas en migrations/add-avisos.sql.
import { d1Select, d1SelectOne } from "@/lib/db-d1";
import { enviarPushExpo, todosLosTokens } from "@/lib/pushService";
import { enviarWebPush } from "@/lib/webPush";
import { telegram } from "@/lib/avisosPublicacion";
import { PUEBLOS } from "@/lib/pueblos";

export const CATEGORIAS_AVISO = {
  dano: "Daño / emergencia",
  corte: "Corte programado",
  restablecido: "Servicio restablecido",
  aviso: "Aviso",
};

export const esCategoriaValida = (c) => Object.hasOwn(CATEGORIAS_AVISO, c);

export function nombrePueblo(slug) {
  return PUEBLOS.find((p) => p.slug === slug)?.nombre || slug;
}

/** Todos los correos (en minúsculas) de un usuario de Clerk. */
export function correosDeUsuario(user) {
  const lista = (user?.emailAddresses || []).map((e) => e?.emailAddress);
  if (user?.primaryEmailAddress?.emailAddress) lista.push(user.primaryEmailAddress.emailAddress);
  return [...new Set(lista.filter(Boolean).map((e) => e.trim().toLowerCase()))];
}

/**
 * Entidades a cuyo nombre puede publicar el usuario.
 * Admin: todas. Resto: las que tengan alguno de sus correos como publicador.
 */
export async function entidadesPermitidas(user, isAdmin) {
  if (isAdmin) {
    return d1Select("SELECT id, nombre, pueblo FROM avisos_entidades ORDER BY nombre");
  }
  const correos = correosDeUsuario(user);
  if (correos.length === 0) return [];
  const marcas = correos.map(() => "?").join(",");
  return d1Select(
    `SELECT DISTINCT e.id, e.nombre, e.pueblo
     FROM avisos_entidades e JOIN avisos_publicadores p ON p.entidad_id = e.id
     WHERE p.email IN (${marcas}) ORDER BY e.nombre`,
    correos
  );
}

export async function puedePublicarEn(user, isAdmin, entidadId) {
  const entidades = await entidadesPermitidas(user, isAdmin);
  return entidades.find((e) => e.id === entidadId) || null;
}

const COLUMNAS = `a.id, a.entidad_id, e.nombre AS entidad_nombre, a.pueblo, a.categoria,
  a.titulo, a.contenido, a.imagen_url, a.urgente, a.created_at`;

export async function listarAvisos({ pueblo, limite = 30 } = {}) {
  const lim = Math.min(Math.max(parseInt(limite, 10) || 30, 1), 100);
  const filas = pueblo
    ? await d1Select(
        `SELECT ${COLUMNAS} FROM avisos a LEFT JOIN avisos_entidades e ON e.id = a.entidad_id
         WHERE a.pueblo = ? ORDER BY a.created_at DESC LIMIT ?`,
        [pueblo, lim]
      )
    : await d1Select(
        `SELECT ${COLUMNAS} FROM avisos a LEFT JOIN avisos_entidades e ON e.id = a.entidad_id
         ORDER BY a.created_at DESC LIMIT ?`,
        [lim]
      );
  return filas.map(normalizar);
}

export async function obtenerAviso(id) {
  const fila = await d1SelectOne(
    `SELECT ${COLUMNAS} FROM avisos a LEFT JOIN avisos_entidades e ON e.id = a.entidad_id WHERE a.id = ?`,
    [id]
  );
  return fila ? normalizar(fila) : null;
}

function normalizar(f) {
  return {
    ...f,
    urgente: !!f.urgente,
    categoria_nombre: CATEGORIAS_AVISO[f.categoria] || "Aviso",
    pueblo_nombre: nombrePueblo(f.pueblo),
  };
}

const ICONO = { dano: "🚨", corte: "🚱", restablecido: "✅", aviso: "📢" };

/**
 * Notifica un aviso recién publicado: push a la app (Expo), push web y
 * Telegram al admin. Nunca lanza: si un canal falla, los demás siguen.
 */
export async function notificarAviso(aviso) {
  const resultado = { app: 0, web: 0, telegram: false };
  const icono = ICONO[aviso.categoria] || "📢";
  const titulo = `${icono} ${aviso.entidad_nombre || "Aviso"} · ${aviso.pueblo_nombre}`;
  const cuerpo = `${aviso.titulo} — ${aviso.contenido}`.slice(0, 220);
  const url = "/noticias";

  try {
    const tokens = await todosLosTokens();
    if (tokens.length) {
      const r = await enviarPushExpo(tokens, {
        title: titulo,
        body: cuerpo,
        data: { tipo: "aviso", ruta: "/noticias", avisoId: aviso.id },
      });
      resultado.app = r.enviados;
    }
  } catch (e) {
    console.error("[avisos] Expo:", e?.message);
  }

  try {
    const r = await enviarWebPush({ tipo: "aviso", titulo, cuerpo, url });
    resultado.web = r.enviados;
  } catch (e) {
    console.error("[avisos] Web push:", e?.message);
  }

  try {
    const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    resultado.telegram = await telegram(
      `${icono} NUEVO AVISO (${esc(aviso.entidad_nombre)})\n\n<b>${esc(aviso.titulo)}</b>\n${esc(aviso.contenido)}`
    );
  } catch (e) {
    console.error("[avisos] Telegram:", e?.message);
  }

  return resultado;
}
