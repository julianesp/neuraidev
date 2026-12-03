"use client";

import { useEffect } from "react";

const FOCUSABLES =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

// Mantiene el foco del teclado dentro de un diálogo mientras está abierto
// (Tab y Shift+Tab dan la vuelta) y, al cerrarse, devuelve el foco al elemento
// que lo tenía antes de abrir.
export default function useAtraparFoco(ref, activo) {
  useEffect(() => {
    if (!activo) return;
    const previo = document.activeElement;
    const alTecla = (e) => {
      if (e.key !== "Tab") return;
      const cont = ref.current;
      if (!cont) return;
      const lista = [...cont.querySelectorAll(FOCUSABLES)].filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (lista.length === 0) {
        e.preventDefault();
        return;
      }
      const primero = lista[0];
      const ultimo = lista[lista.length - 1];
      const dentro = cont.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === primero || !dentro)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && (document.activeElement === ultimo || !dentro)) {
        e.preventDefault();
        primero.focus();
      }
    };
    document.addEventListener("keydown", alTecla);
    return () => {
      document.removeEventListener("keydown", alTecla);
      if (previo && typeof previo.focus === "function" && document.contains(previo)) {
        previo.focus();
      }
    };
  }, [ref, activo]);
}
