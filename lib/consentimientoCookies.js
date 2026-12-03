// Consentimiento de cookies (lado del navegador).
//
// Categorías:
//   necesarias   → siempre activas: sesión (Clerk), carrito, seguridad.
//   preferencias → recordar tema claro/oscuro y otras elecciones.
//   estadisticas → Google Analytics + copia del carrito para el panel.
//   publicidad   → anuncios y remarketing (Google Ads / TikTok Pixel).
//
// La elección se guarda en la cookie `neurai_cc` con formato compacto
// "p1e1a0" (la lee también el script inline del <head> de app/layout.js
// para aplicar Google Consent Mode y TikTok antes de que carguen).
// `neurai_vid` es un id anónimo del navegador (cookie necesaria).

export const COOKIE_CONSENT = "neurai_cc";
export const COOKIE_VID = "neurai_vid";
export const EVENTO_CONSENT = "neurai:consentimiento";
export const EVENTO_ABRIR = "neurai:abrir-cookies";
const UN_ANIO = 60 * 60 * 24 * 365;

export const CATEGORIAS = [
  {
    id: "necesarias",
    titulo: "Necesarias",
    fija: true,
    texto:
      "Mantienen tu sesión abierta al cambiar de página o volver a entrar, recuerdan los productos de tu carrito mientras sigues navegando y protegen el sitio.",
  },
  {
    id: "preferencias",
    titulo: "Preferencias",
    texto: "Recuerdan detalles como el tema visual (claro u oscuro), el idioma o el país.",
  },
  {
    id: "estadisticas",
    titulo: "Estadísticas",
    texto:
      "Nos ayudan a ver cuánta gente entra, qué secciones visita más y dónde se queda atascada, para mejorar el contenido.",
  },
  {
    id: "publicidad",
    titulo: "Publicidad y remarketing",
    texto:
      "Permiten mostrarte anuncios más relevantes según lo que viste en nuestra web o en otras páginas.",
  },
];

function leerCookie(nombre) {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp("(?:^|; )" + nombre + "=([^;]*)"));
  return m ? decodeURIComponent(m[1]) : null;
}

function escribirCookie(nombre, valor) {
  const seguro = typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${nombre}=${encodeURIComponent(valor)}; Max-Age=${UN_ANIO}; Path=/; SameSite=Lax${seguro}`;
}

export function obtenerVisitanteId() {
  let vid = leerCookie(COOKIE_VID);
  if (!vid || !/^[a-z0-9-]{16,64}$/i.test(vid)) {
    vid =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
    escribirCookie(COOKIE_VID, vid);
  }
  return vid;
}

/** Devuelve { preferencias, estadisticas, publicidad } o null si aún no decidió. */
export function leerConsentimiento() {
  const v = leerCookie(COOKIE_CONSENT);
  const m = v && v.match(/^p([01])e([01])a([01])$/);
  if (!m) return null;
  return {
    necesarias: true,
    preferencias: m[1] === "1",
    estadisticas: m[2] === "1",
    publicidad: m[3] === "1",
  };
}

export function tieneConsentimiento(categoria) {
  if (categoria === "necesarias") return true;
  return !!leerConsentimiento()?.[categoria];
}

/** Aplica la elección a Google (Consent Mode v2) y a TikTok Pixel. */
export function aplicarConsentimiento(c) {
  if (typeof window === "undefined") return;
  const g = (v) => (v ? "granted" : "denied");
  try {
    window.dataLayer = window.dataLayer || [];
    const gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    gtag("consent", "update", {
      analytics_storage: g(c.estadisticas),
      ad_storage: g(c.publicidad),
      ad_user_data: g(c.publicidad),
      ad_personalization: g(c.publicidad),
      functionality_storage: "granted",
      personalization_storage: g(c.preferencias),
      security_storage: "granted",
    });
  } catch {}
  try {
    if (window.ttq) {
      if (c.publicidad) window.ttq.grantConsent();
      else window.ttq.revokeConsent();
    }
  } catch {}
}

/** Guarda la elección, la aplica y la registra en el servidor (para el panel). */
export function guardarConsentimiento(eleccion, accion = "personalizado") {
  const c = {
    necesarias: true,
    preferencias: !!eleccion.preferencias,
    estadisticas: !!eleccion.estadisticas,
    publicidad: !!eleccion.publicidad,
  };
  escribirCookie(
    COOKIE_CONSENT,
    `p${c.preferencias ? 1 : 0}e${c.estadisticas ? 1 : 0}a${c.publicidad ? 1 : 0}`
  );
  aplicarConsentimiento(c);

  let tema = null;
  if (c.preferencias) {
    try {
      tema = localStorage.getItem("neurai-tema-modo") || "auto";
    } catch {}
  }
  fetch("/api/cookies/consentimiento", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      vid: obtenerVisitanteId(),
      ...c,
      accion,
      tema,
      pagina: location.pathname,
    }),
    keepalive: true,
  }).catch(() => {});

  window.dispatchEvent(new CustomEvent(EVENTO_CONSENT, { detail: c }));
  return c;
}

export function abrirConfiguracionCookies() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO_ABRIR));
}
