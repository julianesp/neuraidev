"use client";

import { useEffect, useState } from "react";

// Dónde va el botón de accesibilidad según el ancho de la pantalla:
//   "menu"    < 768 px   → al final del menú de la barra
//   "tema"    768–1023   → junto al botón del tema
//   "derecha" ≥ 1024     → a la derecha, entre el carrito y el acceso
// Antes de montar devuelve null (no se pinta nada, así no hay diferencias con el servidor).
export default function useUbicacionA11y() {
  const [ubicacion, setUbicacion] = useState(null);
  useEffect(() => {
    const movil = window.matchMedia("(max-width: 767px)");
    const escritorio = window.matchMedia("(min-width: 1024px)");
    const calcular = () => setUbicacion(movil.matches ? "menu" : escritorio.matches ? "derecha" : "tema");
    calcular();
    movil.addEventListener("change", calcular);
    escritorio.addEventListener("change", calcular);
    return () => {
      movil.removeEventListener("change", calcular);
      escritorio.removeEventListener("change", calcular);
    };
  }, []);
  return ubicacion;
}
