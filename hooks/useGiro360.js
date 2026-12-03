"use client";

import { useEffect, useState } from "react";

// ¿Está activo el giro de 360° de las fotos? (ajuste del admin, apagado por
// defecto). Se consulta una sola vez por carga de página y se comparte.
let promesa = null;
let valor = false;

function consultar() {
  if (!promesa) {
    promesa = fetch("/api/ajustes")
      .then((r) => r.json())
      .then((d) => {
        valor = d?.giro360 === true;
        return valor;
      })
      .catch(() => false);
  }
  return promesa;
}

export default function useGiro360() {
  const [activo, setActivo] = useState(valor);
  useEffect(() => {
    let vivo = true;
    consultar().then((v) => vivo && setActivo(v));
    return () => {
      vivo = false;
    };
  }, []);
  return activo;
}
