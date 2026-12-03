// Lectura en voz alta con la voz del navegador (gratis y, en la mayoría de
// equipos, sin internet).

export const puedeLeer = () => typeof window !== "undefined" && "speechSynthesis" in window;

function vozEspanol() {
  const voces = window.speechSynthesis.getVoices();
  return (
    voces.find((v) => v.lang === "es-CO") ||
    voces.find((v) => v.lang?.startsWith("es-") && /419|US|MX/.test(v.lang)) ||
    voces.find((v) => v.lang?.startsWith("es"))
  );
}

/** Lee un texto (corta lo que estuviera leyendo). Devuelve false si no pudo. */
export function leer(texto, alTerminar) {
  if (!puedeLeer() || !texto.trim()) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  // Los motores cortan textos muy largos: se lee por frases.
  const partes = texto
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?:;])\s+/)
    .flatMap((p) => (p.length > 220 ? p.match(/.{1,220}(\s|$)/g) ?? [p] : [p]))
    .filter((p) => p.trim());
  const voz = vozEspanol();
  partes.forEach((parte, i) => {
    const u = new SpeechSynthesisUtterance(parte);
    u.lang = voz?.lang || "es-CO";
    if (voz) u.voice = voz;
    u.rate = 0.95;
    if (i === partes.length - 1 && alTerminar) {
      u.onend = alTerminar;
      u.onerror = alTerminar;
    }
    synth.speak(u);
  });
  return true;
}

export const dejarDeLeer = () => puedeLeer() && window.speechSynthesis.cancel();
export const estaLeyendo = () => puedeLeer() && window.speechSynthesis.speaking;

/** Lo seleccionado o, si no hay nada, el contenido principal de la página. */
export function textoALeer() {
  const seleccion = window.getSelection()?.toString().trim();
  if (seleccion) return seleccion;
  const principal = document.querySelector("main") || document.body;
  const copia = principal.cloneNode(true);
  copia.querySelectorAll("script, style, noscript, svg, canvas, [aria-hidden='true']").forEach((el) => el.remove());
  return (copia.innerText || copia.textContent || "").replace(/\s+/g, " ").trim().slice(0, 6000);
}
