// Accesibilidad (ayudas visuales). Preferencias por dispositivo en localStorage
// (`neurai-a11y`). Se aplican como clases y tamaño de letra en <html> (ver
// app/globals.css, sección «Accesibilidad») y A11Y_INIT_SCRIPT las aplica antes
// de pintar para que no haya parpadeo. Menú: app/_components/AccesibilidadMenu.jsx.

export const A11Y_KEY = "neurai-a11y";
export const A11Y_EVENT = "neurai-a11y-change";

/** Pasos de tamaño de letra (porcentaje del tamaño base). */
export const FONT_STEPS = [100, 112, 125, 140];

export const DEFAULT_A11Y = {
  fontStep: 0, // índice en FONT_STEPS
  contrast: false,
  underlineLinks: false,
  reduceMotion: false,
};

export function getA11yPrefs() {
  try {
    const raw = localStorage.getItem(A11Y_KEY);
    if (!raw) return DEFAULT_A11Y;
    const parsed = JSON.parse(raw);
    const fontStep = Number(parsed.fontStep);
    return {
      ...DEFAULT_A11Y,
      ...parsed,
      fontStep: Number.isInteger(fontStep) && fontStep >= 0 && fontStep < FONT_STEPS.length ? fontStep : 0,
    };
  } catch {
    return DEFAULT_A11Y;
  }
}

export function applyA11yPrefs(prefs) {
  const root = document.documentElement;
  root.classList.toggle("a11y-contrast", !!prefs.contrast);
  root.classList.toggle("a11y-underline", !!prefs.underlineLinks);
  root.classList.toggle("a11y-reduce-motion", !!prefs.reduceMotion);
  const pct = FONT_STEPS[prefs.fontStep] ?? 100;
  root.style.fontSize = pct === 100 ? "" : `${pct}%`;
}

export function setA11yPrefs(prefs) {
  try {
    localStorage.setItem(A11Y_KEY, JSON.stringify(prefs));
  } catch {
    // Sin almacenamiento: solo dura mientras la página esté abierta.
  }
  applyA11yPrefs(prefs);
  window.dispatchEvent(new Event(A11Y_EVENT));
}

/** ¿Pidió el visitante «sin animaciones» en este sitio? */
export const sinAnimacionesA11y = () =>
  typeof document !== "undefined" && document.documentElement.classList.contains("a11y-reduce-motion");

/** Se ejecuta en <head> antes de pintar (ver app/layout.js). */
export const A11Y_INIT_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem(${JSON.stringify(
  A11Y_KEY
)})||"{}");var r=document.documentElement;if(p.contrast)r.classList.add("a11y-contrast");if(p.underlineLinks)r.classList.add("a11y-underline");if(p.reduceMotion)r.classList.add("a11y-reduce-motion");var s=${JSON.stringify(
  FONT_STEPS
)}[p.fontStep|0];if(s&&s!==100)r.style.fontSize=s+"%";}catch(e){}})();`;
