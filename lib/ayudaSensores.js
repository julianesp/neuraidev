// Pasos para permitir los sensores de movimiento según el navegador.
// Una página web no puede abrir la configuración del navegador por sí
// misma, así que mostramos el camino exacto para llegar.

const PERMISOS_DESDE_BARRA =
  "Toca el ícono a la izquierda de neurai.dev, en la barra de direcciones, y entra a Permisos.";

export function detectarNavegador() {
  if (typeof navigator === "undefined") return "otro";
  const ua = navigator.userAgent || "";
  const esIOS =
    /iPhone|iPad|iPod/.test(ua) ||
    (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (esIOS) return "ios";
  if (navigator.brave) return "brave";
  if (/SamsungBrowser/.test(ua)) return "samsung";
  if (/EdgA?\//.test(ua)) return "edge";
  if (/OPR\/|Opera/.test(ua)) return "opera";
  if (/Firefox\//.test(ua)) return "firefox";
  if (/Chrome\//.test(ua)) return "chrome";
  return "otro";
}

export function ayudaSensores(navegador = detectarNavegador()) {
  switch (navegador) {
    case "ios":
      return {
        nombre: "tu iPhone",
        pasos: [
          "Cierra esta pestaña y vuelve a abrir neurai.dev.",
          "Toca de nuevo el botón de inclinar.",
          "Cuando aparezca la pregunta, elige Permitir.",
        ],
      };
    case "brave":
      return {
        nombre: "Brave",
        pasos: [
          PERMISOS_DESDE_BARRA,
          "Activa Sensores de movimiento y recarga la página.",
          "Si no aparece: menú ⋮ › Configuración › Configuración del sitio › Sensores de movimiento › Permitir.",
        ],
      };
    case "chrome":
      return {
        nombre: "Chrome",
        pasos: [
          PERMISOS_DESDE_BARRA,
          "Activa Sensores de movimiento y recarga la página.",
          "Si no aparece: menú ⋮ › Configuración › Configuración de sitios › Sensores de movimiento › Permitir.",
        ],
      };
    case "edge":
      return {
        nombre: "Edge",
        pasos: [
          PERMISOS_DESDE_BARRA,
          "Activa Sensores de movimiento y recarga la página.",
          "Si no aparece: menú ⋯ › Configuración › Privacidad y seguridad › Permisos del sitio › Sensores de movimiento.",
        ],
      };
    case "samsung":
      return {
        nombre: "Samsung Internet",
        pasos: [
          "Abre el menú ☰ › Configuración › Sitios y descargas.",
          "Busca los permisos de sitios y permite Sensores de movimiento.",
          "Vuelve y recarga la página.",
        ],
      };
    case "opera":
      return {
        nombre: "Opera",
        pasos: [
          PERMISOS_DESDE_BARRA,
          "Permite Sensores de movimiento y recarga la página.",
        ],
      };
    case "firefox":
      return {
        nombre: "Firefox",
        pasos: [
          "Firefox no tiene un ajuste para esto en el celular.",
          "Prueba abrir neurai.dev en Chrome o Brave.",
        ],
      };
    default:
      return {
        nombre: "tu navegador",
        pasos: [
          PERMISOS_DESDE_BARRA,
          "Permite Sensores de movimiento y recarga la página.",
        ],
      };
  }
}
