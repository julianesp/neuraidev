"use client";

import { useId } from "react";
import styles from "./AnimacionInclinar.module.scss";

// Pequeña animación que explica la inclinación: el celular (visto de lado)
// se inclina hacia adelante y la página sube; hacia atrás, y baja.
export default function AnimacionInclinar({ size = 40, className = "" }) {
  const recorte = `recorte-${useId().replace(/:/g, "")}`;
  return (
    <svg
      className={`${styles.anim} ${className}`}
      width={size * 1.2}
      height={size}
      viewBox="0 0 48 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={recorte}>
          <rect x="21" y="7" width="20" height="26" rx="2" />
        </clipPath>
      </defs>

      {/* Celular de lado, con su base como punto de giro */}
      <g className={styles.celular}>
        <rect x="6" y="7" width="7" height="27" rx="2.5" />
        <line x1="9.5" y1="30" x2="9.5" y2="30.5" />
      </g>

      {/* Página que se desplaza */}
      <rect x="20" y="6" width="22" height="28" rx="3" />
      <g clipPath={`url(#${recorte})`}>
        <g className={styles.lineas}>
          <line x1="24" y1="4" x2="38" y2="4" />
          <line x1="24" y1="10" x2="35" y2="10" />
          <line x1="24" y1="16" x2="38" y2="16" />
          <line x1="24" y1="22" x2="33" y2="22" />
          <line x1="24" y1="28" x2="38" y2="28" />
          <line x1="24" y1="34" x2="35" y2="34" />
          <line x1="24" y1="40" x2="38" y2="40" />
        </g>
      </g>

      {/* Flechas: arriba al inclinar hacia adelante, abajo hacia atrás */}
      <path className={styles.flechaArriba} d="M45.5 16 L45.5 9 M43 11.5 L45.5 9 L48 11.5" />
      <path className={styles.flechaAbajo} d="M45.5 24 L45.5 31 M43 28.5 L45.5 31 L48 28.5" />
    </svg>
  );
}
