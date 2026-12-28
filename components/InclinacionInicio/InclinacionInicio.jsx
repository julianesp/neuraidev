"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import useNavegarInclinando from "@/hooks/useNavegarInclinando";
import AvisoSensores from "@/components/AvisoSensores/AvisoSensores";
import AnimacionInclinar from "@/components/AnimacionInclinar/AnimacionInclinar";
import styles from "./InclinacionInicio.module.scss";

const CLAVE = "neurai_inclinacion_inicio"; // "cerrado" | "usado"

// En toda la tienda (celular): invita a recorrer la página inclinando el celular.
// No bloquea nada: es un aviso pequeño que se puede cerrar, y la elección
// se recuerda para no mostrarlo en cada visita.
export default function InclinacionInicio() {
  const { disponible, activa, aviso, activar, detener, setAviso } =
    useNavegarInclinando({
      // Mientras el menú o una ventana (carrito, modal, visor de fotos) está
      // abierta, la página de fondo no se mueve
      estaPausado: () =>
        document.documentElement.dataset.menuMovil === "abierto" ||
        document.body.style.overflow === "hidden" ||
        document.documentElement.style.overflow === "hidden",
    });
  const [eleccion, setEleccion] = useState(undefined); // undefined = aún no leída
  const [mostrarAviso, setMostrarAviso] = useState(false);

  useEffect(() => {
    let guardada = null;
    try {
      guardada = localStorage.getItem(CLAVE);
    } catch {}
    setEleccion(guardada);
    if (!guardada) {
      const t = setTimeout(() => setMostrarAviso(true), 1500);
      return () => clearTimeout(t);
    }
  }, []);

  // Se monta en todo el sitio: al cambiar de página sigue activa. Solo se
  // apaga si se desmonta (p. ej. al entrar al panel de administración).
  useEffect(() => () => detener(), [detener]);

  const guardar = (valor) => {
    setEleccion(valor);
    try {
      localStorage.setItem(CLAVE, valor);
    } catch {}
  };

  const alActivar = async () => {
    guardar("usado");
    setMostrarAviso(false);
    await activar();
  };

  const alCerrar = () => {
    guardar("cerrado");
    setMostrarAviso(false);
  };

  if (!disponible || eleccion === undefined) return null;

  return (
    <div className={styles.zona}>
      {aviso && (
        <div className={styles.aviso}>
          <div className={styles.avisoTexto}>
            <AvisoSensores />
          </div>
          <button
            type="button"
            className={styles.cerrar}
            onClick={() => setAviso("")}
            aria-label="Cerrar aviso"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      )}

      {activa ? (
        <button type="button" className={styles.parar} onClick={detener}>
          <AnimacionInclinar size={20} />
          Inclinando · Parar
        </button>
      ) : mostrarAviso && !eleccion ? (
        <div className={styles.invitacion}>
          <span className={styles.icono} aria-hidden="true">
            <AnimacionInclinar size={28} />
          </span>
          <p>Puedes recorrer la página inclinando tu celular.</p>
          <button type="button" className={styles.activar} onClick={alActivar}>
            Activar
          </button>
          <button
            type="button"
            className={styles.cerrar}
            onClick={alCerrar}
            aria-label="No mostrar más"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      ) : eleccion === "usado" && !aviso ? (
        <button
          type="button"
          className={styles.reactivar}
          onClick={activar}
          aria-label="Navegar inclinando el celular"
          title="Navegar inclinando el celular"
        >
          <AnimacionInclinar size={22} />
        </button>
      ) : null}
    </div>
  );
}
