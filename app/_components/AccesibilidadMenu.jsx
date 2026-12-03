"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Accessibility, Minus, Plus, RotateCcw, Square, Volume2, X } from "lucide-react";
import { A11Y_EVENT, DEFAULT_A11Y, FONT_STEPS, getA11yPrefs, setA11yPrefs } from "@/lib/a11y";
import { dejarDeLeer, estaLeyendo, leer, puedeLeer, textoALeer } from "@/lib/a11yVoz";

// Interruptor accesible (role=switch) con zona táctil grande
function Opcion({ etiqueta, ayuda, activo, alCambiar }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      onClick={() => alCambiar(!activo)}
      className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-gray-50 dark:hover:bg-gray-800"
    >
      <span className="min-w-0">
        <span className="block text-[0.95rem] font-medium text-gray-900 dark:text-gray-100">{etiqueta}</span>
        {ayuda && <span className="block text-xs text-gray-600 dark:text-gray-400">{ayuda}</span>}
      </span>
      <span
        aria-hidden="true"
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
          activo ? "bg-blue-600" : "bg-gray-300 dark:bg-gray-600"
        }`}
      >
        <span
          className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
            activo ? "translate-x-[22px]" : "translate-x-0.5"
          }`}
        />
      </span>
    </button>
  );
}

/**
 * Menú de accesibilidad: letra más grande, alto contraste, enlaces subrayados,
 * sin animaciones y leer en voz alta. Se guarda por dispositivo (lib/a11y.js).
 * Pensado para celular: el panel ocupa el ancho de la pantalla bajo la barra
 * (no depende de dónde esté el botón), con botones de 44 px y un «Cerrar».
 * En pantallas ≥ 640 px se despliega junto al botón.
 */
// variante (dónde está el botón):
//   "tema"    → junto al botón del tema (768–1023 px)
//   "derecha" → a la derecha, entre el carrito y el acceso (≥ 1024 px)
//   "menu"    → al final del menú de la barra (< 768 px): botón ancho, azul con icono
//               blanco (y al revés en modo oscuro)
export default function AccesibilidadMenu({ variante = "tema", alAbrir }) {
  const [abierto, setAbierto] = useState(false);
  const [prefs, setPrefs] = useState(DEFAULT_A11Y);
  const [leyendo, setLeyendo] = useState(false);
  const [arriba, setArriba] = useState(64); // celular: borde superior del panel
  const [izquierda, setIzquierda] = useState(0); // ≥640 px: junto al botón
  const idPanel = useId();
  const contenedor = useRef(null);
  const panelRef = useRef(null);
  const [montado, setMontado] = useState(false);
  const boton = useRef(null);
  const cerrarRef = useRef(null);

  useEffect(() => {
    const sincronizar = () => setPrefs(getA11yPrefs());
    sincronizar();
    setMontado(true);
    window.addEventListener(A11Y_EVENT, sincronizar);
    // El elemento «Accesibilidad» del menú móvil abre este panel
    const abrir = () => {
      setPrefs(getA11yPrefs());
      setAbierto(true);
    };
    window.addEventListener("toggleAccessibilityPanel", abrir);
    return () => {
      window.removeEventListener(A11Y_EVENT, sincronizar);
      window.removeEventListener("toggleAccessibilityPanel", abrir);
    };
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const colocar = () => {
      const r = boton.current?.getBoundingClientRect();
      if (!r) return;
      // Desde el menú móvil el botón queda abajo: el panel va bajo la barra superior.
      setArriba(variante === "menu" ? 64 : Math.round(r.bottom) + 8);
      // ≥ 640 px: junto al botón, sin salirse por la derecha (panel de 320 px)
      setIzquierda(Math.max(8, Math.min(Math.round(r.left), window.innerWidth - 320 - 12)));
    };
    colocar();
    window.addEventListener("resize", colocar);
    window.addEventListener("scroll", colocar, { passive: true });
    cerrarRef.current?.focus();
    return () => {
      window.removeEventListener("resize", colocar);
      window.removeEventListener("scroll", colocar);
    };
  }, [abierto, variante]);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e) => {
      const dentro = contenedor.current?.contains(e.target) || panelRef.current?.contains(e.target);
      if (!dentro) setAbierto(false);
    };
    const tecla = (e) => {
      if (e.key === "Escape") {
        setAbierto(false);
        boton.current?.focus();
      }
    };
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  const cambiar = (parche) => {
    const nuevo = { ...prefs, ...parche };
    setPrefs(nuevo);
    setA11yPrefs(nuevo);
  };

  const alternarLectura = () => {
    if (leyendo || estaLeyendo()) {
      dejarDeLeer();
      setLeyendo(false);
      return;
    }
    if (leer(textoALeer(), () => setLeyendo(false))) setLeyendo(true);
  };

  const pct = FONT_STEPS[prefs.fontStep] ?? 100;
  const botonPaso =
    "flex h-11 w-11 items-center justify-center rounded-xl border border-gray-300 text-gray-900 hover:bg-gray-100 disabled:opacity-40 dark:border-gray-600 dark:text-gray-100 dark:hover:bg-gray-800";

  return (
    <div ref={contenedor} className="relative">
      <button
        ref={boton}
        type="button"
        onClick={() => {
          if (!abierto) alAbrir?.();
          setAbierto((v) => !v);
        }}
        aria-label="Accesibilidad: tamaño de letra, contraste y lectura en voz alta"
        aria-expanded={abierto}
        aria-controls={idPanel}
        title="Accesibilidad"
        className={
          variante === "menu"
            ? "mx-auto flex min-h-[48px] w-[calc(100%-30px)] items-center justify-center gap-2 rounded-xl border-2 border-blue-700 bg-blue-600 px-4 py-2 font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2 dark:border-white dark:bg-white dark:text-blue-700 dark:hover:bg-blue-50"
            : "inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-blue-700 bg-white text-blue-700 shadow-lg transition-transform duration-200 hover:scale-110 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 focus-visible:ring-offset-2"
        }
      >
        <Accessibility className="fill-none h-5 w-5" aria-hidden="true" />
        {variante === "menu" && <span>Accesibilidad</span>}
      </button>

      {abierto && montado && createPortal(
        <div
          ref={panelRef}
          id={idPanel}
          role="dialog"
          aria-label="Opciones de accesibilidad"
          style={{ "--a11y-top": `${arriba}px`, "--a11y-left": `${izquierda}px` }}
          className="fixed inset-x-3 top-[var(--a11y-top)] z-[100000] max-h-[calc(100dvh-var(--a11y-top)-0.75rem)] overflow-y-auto overscroll-contain rounded-2xl border border-gray-200 bg-white p-3 text-left shadow-2xl dark:border-gray-700 dark:bg-gray-900 sm:inset-x-auto sm:left-[var(--a11y-left)] sm:w-80"
        >
          <div className="mb-1 flex items-center justify-between px-2">
            <p className="text-base font-bold text-gray-900 dark:text-white">Accesibilidad</p>
            <button
              ref={cerrarRef}
              type="button"
              onClick={() => {
                setAbierto(false);
                boton.current?.focus();
              }}
              aria-label="Cerrar accesibilidad"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              <X className="fill-none h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl px-3 py-2">
            <span className="text-[0.95rem] font-medium text-gray-900 dark:text-gray-100">Tamaño de letra</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => cambiar({ fontStep: Math.max(0, prefs.fontStep - 1) })}
                disabled={prefs.fontStep === 0}
                aria-label="Letra más pequeña"
                className={botonPaso}
              >
                <Minus className="fill-none h-4 w-4" aria-hidden="true" />
              </button>
              <span className="w-12 text-center text-sm tabular-nums text-gray-900 dark:text-gray-100" aria-live="polite">
                {pct}%
              </span>
              <button
                type="button"
                onClick={() => cambiar({ fontStep: Math.min(FONT_STEPS.length - 1, prefs.fontStep + 1) })}
                disabled={prefs.fontStep === FONT_STEPS.length - 1}
                aria-label="Letra más grande"
                className={botonPaso}
              >
                <Plus className="fill-none h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <Opcion etiqueta="Alto contraste" ayuda="Colores más marcados" activo={prefs.contrast} alCambiar={(v) => cambiar({ contrast: v })} />
          <Opcion etiqueta="Subrayar enlaces" activo={prefs.underlineLinks} alCambiar={(v) => cambiar({ underlineLinks: v })} />
          <Opcion etiqueta="Sin animaciones" ayuda="Quita movimientos, nieve y transiciones" activo={prefs.reduceMotion} alCambiar={(v) => cambiar({ reduceMotion: v })} />

          {puedeLeer() && (
            <div className="mt-2 border-t border-gray-100 pt-3 dark:border-gray-800">
              <button
                type="button"
                onClick={alternarLectura}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2 text-[0.95rem] font-semibold text-white hover:bg-blue-700"
              >
                {leyendo ? <Square className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4 fill-none" aria-hidden="true" />}
                {leyendo ? "Detener lectura" : "Leer en voz alta"}
              </button>
              <p className="mt-1 px-2 text-xs text-gray-600 dark:text-gray-400">
                Lee lo que tengas seleccionado o, si no hay nada, la página.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => cambiar(DEFAULT_A11Y)}
            className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <RotateCcw className="fill-none h-4 w-4" aria-hidden="true" />
            Restablecer
          </button>
        </div>,
        document.body
      )}
    </div>
  );
}
