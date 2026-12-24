"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const AVISO_SENSORES =
  "Tu navegador está bloqueando los sensores de movimiento en este sitio. Permítelos en la configuración del sitio (Sensores de movimiento) y vuelve a tocar el botón.";

const ZONA_MUERTA = 6; // grados que se ignoran para que no tiemble
const VELOCIDAD_MAX = 12; // px por cuadro

// Desplaza un elemento (o la página, si no se da ninguno) inclinando el
// celular: hacia atrás (acercando la parte de arriba) baja, hacia adelante
// sube. La posición en que se
// activa es el punto neutro.
//
// obtenerObjetivo: () => elemento a desplazar, o null para la página.
// estaPausado: () => true mientras no debe moverse (se recalibra al volver).
export default function useNavegarInclinando({ obtenerObjetivo, estaPausado } = {}) {
  const [disponible, setDisponible] = useState(false);
  const [activa, setActiva] = useState(false);
  const [aviso, setAviso] = useState("");
  const objetivoRef = useRef(obtenerObjetivo);
  const pausaRef = useRef(estaPausado);
  objetivoRef.current = obtenerObjetivo;
  pausaRef.current = estaPausado;

  // Solo en pantallas táctiles con sensor de orientación
  useEffect(() => {
    setDisponible(
      "DeviceOrientationEvent" in window &&
        window.matchMedia("(pointer: coarse)").matches,
    );
  }, []);

  const detener = useCallback(() => {
    setActiva(false);
    setAviso("");
  }, []);

  // iOS (y algunos navegadores como Brave) piden permiso, y solo tras un toque
  const activar = useCallback(async () => {
    setAviso("");
    const Evento = window.DeviceOrientationEvent;
    if (!Evento) {
      setAviso(AVISO_SENSORES);
      return false;
    }
    if (typeof Evento.requestPermission === "function") {
      try {
        if ((await Evento.requestPermission()) !== "granted") {
          setAviso(AVISO_SENSORES);
          return false;
        }
      } catch {
        setAviso(AVISO_SENSORES);
        return false;
      }
    }
    setActiva(true);
    return true;
  }, []);

  const alternar = useCallback(() => {
    if (activa) {
      detener();
      return Promise.resolve(false);
    }
    return activar();
  }, [activa, activar, detener]);

  useEffect(() => {
    if (!activa) return;

    let base = null;
    let inclinacion = 0;
    let acumulado = 0;
    let recibido = false;
    let cuadro;

    const leer = (e) => {
      if (e.beta == null) return;
      recibido = true;
      if (base === null) base = e.beta;
      inclinacion = e.beta - base;
    };

    const mover = () => {
      if (pausaRef.current?.()) {
        // Al volver, la posición de ese momento es el nuevo punto neutro
        base = null;
        inclinacion = 0;
        acumulado = 0;
      } else {
        const exceso = Math.abs(inclinacion) - ZONA_MUERTA;
        if (exceso > 0) {
          const velocidad = Math.min(exceso * 0.6, VELOCIDAD_MAX);
          acumulado += inclinacion > 0 ? velocidad : -velocidad;
          const paso = Math.trunc(acumulado);
          if (paso !== 0) {
            acumulado -= paso;
            const objetivo = objetivoRef.current?.();
            if (objetivo) objetivo.scrollBy({ top: paso, behavior: "instant" });
            else window.scrollBy({ top: paso, behavior: "instant" });
          }
        }
      }
      cuadro = requestAnimationFrame(mover);
    };

    const sinSensor = setTimeout(() => {
      if (!recibido) {
        setActiva(false);
        setAviso(AVISO_SENSORES);
      }
    }, 1200);

    window.addEventListener("deviceorientation", leer);
    cuadro = requestAnimationFrame(mover);
    return () => {
      window.removeEventListener("deviceorientation", leer);
      cancelAnimationFrame(cuadro);
      clearTimeout(sinSensor);
    };
  }, [activa]);

  return { disponible, activa, aviso, activar, alternar, detener, setAviso };
}
