"use client";

import { useEffect, useState } from "react";
import { RotateCw } from "lucide-react";
import { ayudaSensores } from "@/lib/ayudaSensores";
import styles from "./AvisoSensores.module.scss";

// Cuando el navegador bloquea los sensores: pasos para permitirlos según
// el navegador del visitante, y un botón para recargar después.
export default function AvisoSensores() {
  const [ayuda, setAyuda] = useState(null);

  useEffect(() => {
    setAyuda(ayudaSensores());
  }, []);

  if (!ayuda) return null;

  return (
    <div className={styles.aviso} role="status">
      <p className={styles.titulo}>
        Para navegar inclinando, permite los sensores de movimiento en {ayuda.nombre}:
      </p>
      <ol className={styles.pasos}>
        {ayuda.pasos.map((paso) => (
          <li key={paso}>{paso}</li>
        ))}
      </ol>
      <button
        type="button"
        className={styles.recargar}
        onClick={() => window.location.reload()}
      >
        <RotateCw size={16} aria-hidden="true" />
        Ya lo permití, recargar
      </button>
    </div>
  );
}
