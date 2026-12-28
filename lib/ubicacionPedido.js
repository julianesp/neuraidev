/**
 * Ubicación de entrega opcional que el cliente agrega al comprar.
 *
 * Se guarda en orders.metadata.ubicacion como:
 *   { lat, lng, enlace }   (cualquiera de los dos puede faltar)
 * y se muestra como un enlace que abre Google Maps. No necesita clave de API:
 * el enlace usa el formato público https://www.google.com/maps/search/?api=1.
 *
 * Funciona en el navegador y en el servidor (sin dependencias).
 */

// Dominios de Google Maps aceptados para un enlace pegado por el cliente.
const HOSTS_GOOGLE = new Set([
  "google.com",
  "www.google.com",
  "google.com.co",
  "www.google.com.co",
  "maps.google.com",
  "maps.google.com.co",
  "goo.gl",
  "maps.app.goo.gl",
]);

const LARGO_MAXIMO_ENLACE = 600;

function numeroValido(valor, min, max) {
  const n = typeof valor === "string" ? Number(valor.trim()) : valor;
  return typeof n === "number" && Number.isFinite(n) && n >= min && n <= max ? n : null;
}

/** Redondea a 6 decimales (unos 10 cm): suficiente para una entrega. */
function redondear(n) {
  return Math.round(n * 1e6) / 1e6;
}

/**
 * Devuelve el enlace si es de Google Maps (https y dominio de Google),
 * o null si no lo es.
 */
export function enlaceGoogleMapsValido(texto) {
  if (typeof texto !== "string") return null;
  const limpio = texto.trim();
  if (!limpio || limpio.length > LARGO_MAXIMO_ENLACE) return null;
  let url;
  try {
    url = new URL(limpio);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase();
  if (!HOSTS_GOOGLE.has(host)) return null;
  if ((host.endsWith("google.com") || host.endsWith("google.com.co")) && !host.startsWith("maps.")) {
    if (!url.pathname.startsWith("/maps")) return null;
  }
  if (host === "goo.gl" && !url.pathname.startsWith("/maps")) return null;
  return url.toString();
}

/**
 * Intenta sacar las coordenadas de un enlace largo de Google Maps
 * (?q=1.2,-76.9 o !3d1.2!4d-76.9). Los enlaces cortos
 * (maps.app.goo.gl) no traen coordenadas: se guardan solo como enlace.
 */
export function coordenadasDeEnlace(texto) {
  if (typeof texto !== "string") return null;
  let decodificado = texto;
  try {
    decodificado = decodeURIComponent(texto);
  } catch {
    /* se usa tal cual */
  }
  // No se usa el "@lat,lng" de la dirección: es el centro de la vista del
  // mapa, no el punto marcado, y podría mandar al domiciliario a otro lado.
  const patrones = [
    /!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/,
    /[?&](?:q|query|ll|destination|center)=(-?\d{1,2}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)/,
  ];
  for (const patron of patrones) {
    const m = decodificado.match(patron);
    if (m) {
      const lat = numeroValido(m[1], -90, 90);
      const lng = numeroValido(m[2], -180, 180);
      if (lat !== null && lng !== null) return { lat: redondear(lat), lng: redondear(lng) };
    }
  }
  return null;
}

/**
 * Limpia la ubicación que manda el navegador. Devuelve null si no hay nada
 * útil (la ubicación es opcional: nunca bloquea la compra).
 */
export function normalizarUbicacion(entrada) {
  if (!entrada || typeof entrada !== "object") return null;
  let lat = numeroValido(entrada.lat, -90, 90);
  let lng = numeroValido(entrada.lng, -180, 180);
  if (lat === null || lng === null) {
    lat = null;
    lng = null;
  }
  const enlace = enlaceGoogleMapsValido(entrada.enlace);
  if (lat === null && enlace) {
    const desdeEnlace = coordenadasDeEnlace(enlace);
    if (desdeEnlace) ({ lat, lng } = desdeEnlace);
  }
  if (lat === null && !enlace) return null;
  return {
    ...(lat !== null && { lat: redondear(lat), lng: redondear(lng) }),
    ...(enlace && { enlace }),
  };
}

/** metadata puede llegar como texto JSON (D1) o como objeto. */
export function leerMetadata(metadata) {
  if (!metadata) return null;
  if (typeof metadata === "string") {
    try {
      return JSON.parse(metadata);
    } catch {
      return null;
    }
  }
  return typeof metadata === "object" ? metadata : null;
}

/** Enlace que abre Google Maps para una ubicación ya normalizada. */
export function urlGoogleMaps(ubicacion) {
  if (!ubicacion) return null;
  const lat = numeroValido(ubicacion.lat, -90, 90);
  const lng = numeroValido(ubicacion.lng, -180, 180);
  if (lat !== null && lng !== null) {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  return enlaceGoogleMapsValido(ubicacion.enlace);
}

/** Ubicación guardada en un pedido (o null si el cliente no la agregó). */
export function ubicacionDePedido(pedido) {
  const metadata = leerMetadata(pedido?.metadata);
  const ubicacion = metadata?.ubicacion;
  const url = urlGoogleMaps(ubicacion);
  return url ? { ...ubicacion, url } : null;
}
