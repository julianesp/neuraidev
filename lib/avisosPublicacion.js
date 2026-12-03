// Avisos al publicar contenido (producto, entrada del blog, anuncio):
//   - Telegram al admin (siempre)
//   - Push a la app móvil (Expo) y a los navegadores que aceptaron el modal
// Nunca lanza: si un canal falla, los demás siguen.
import { enviarPushExpo, todosLosTokens } from "@/lib/pushService";
import { enviarWebPush, avisoReciente } from "@/lib/webPush";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function telegram(texto) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!botToken || !chatId) return false;
  const r = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: texto, parse_mode: "HTML" }),
  });
  return r.ok;
}

const ETIQUETA = { producto: "🛍️ NUEVO PRODUCTO", blog: "📰 NUEVA ENTRADA DEL BLOG", anuncio: "📢 NUEVO ANUNCIO" };
// Minutos mínimos entre avisos PÚBLICOS del mismo tipo (evita spam en cargas masivas
// de productos). Telegram al admin se manda siempre.
const ENTRE_AVISOS = { producto: 10, blog: 0, anuncio: 0 };

/**
 * @param {{tipo:'producto'|'blog'|'anuncio', titulo:string, detalle?:string, url?:string, publico?:boolean}} a
 *   publico=false → solo Telegram (p. ej. borrador o anuncio de un usuario no admin).
 */
export async function avisarPublicacion({ tipo, titulo, detalle = "", url = "/", publico = true }) {
  const resultado = { telegram: false, app: 0, web: 0, omitidoPorFrecuencia: false };
  const sitio = process.env.NEXT_PUBLIC_SITE_URL || "https://neurai.dev";

  try {
    resultado.telegram = await telegram(
      `${ETIQUETA[tipo] || "PUBLICACIÓN"}\n\n<b>${esc(titulo)}</b>${detalle ? `\n${esc(detalle)}` : ""}\n\n🔗 ${sitio}${url}`
    );
  } catch (e) {
    console.error("[avisos] Telegram:", e?.message);
  }

  if (!publico) return resultado;

  try {
    if (ENTRE_AVISOS[tipo] > 0 && (await avisoReciente(tipo, ENTRE_AVISOS[tipo]))) {
      resultado.omitidoPorFrecuencia = true;
      return resultado;
    }
  } catch {
    // Si la tabla aún no existe, seguimos solo con la app
  }

  const cuerpoPush = detalle ? `${titulo} — ${detalle}` : titulo;
  const tituloPush =
    tipo === "producto" ? "Nuevo producto en neurai.dev" : tipo === "blog" ? "Nueva entrada en el blog" : "Novedad en neurai.dev";

  try {
    const tokens = await todosLosTokens();
    if (tokens.length) {
      const r = await enviarPushExpo(tokens, { title: tituloPush, body: cuerpoPush, data: { tipo, url } });
      resultado.app = r.enviados;
    }
  } catch (e) {
    console.error("[avisos] Expo:", e?.message);
  }

  try {
    const r = await enviarWebPush({ tipo, titulo: tituloPush, cuerpo: cuerpoPush, url });
    resultado.web = r.enviados;
  } catch (e) {
    console.error("[avisos] Web push:", e?.message);
  }

  return resultado;
}
