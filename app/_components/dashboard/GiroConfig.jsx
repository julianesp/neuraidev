"use client";

import { useEffect, useState } from "react";
import { RotateCw } from "lucide-react";

// Interruptor global del giro de 360° de las fotos de productos.
// Apagado por defecto: actívalo cuando los productos tengan fotos desde varios ángulos.
export default function GiroConfig() {
  const [activo, setActivo] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/ajustes", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setActivo(d?.giro360 === true))
      .catch(() => {})
      .finally(() => setCargando(false));
  }, []);

  const cambiar = async () => {
    const nuevo = !activo;
    setActivo(nuevo);
    setGuardando(true);
    setError("");
    try {
      const r = await fetch("/api/admin/ajustes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ giro360: nuevo }),
      });
      if (!r.ok) throw new Error("No se pudo guardar");
      const d = await r.json();
      setActivo(d.giro360 === true);
    } catch (e) {
      setActivo(!nuevo);
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
      <div className="flex items-center gap-3 mb-4">
        <RotateCw className="w-6 h-6 text-blue-600" />
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">Giro 360° de las fotos</h2>
      </div>
      <div className="flex items-start justify-between gap-4">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Al pasar el mouse (computador) o mantener pulsado el botón «360°» (celular), la foto del producto gira.
          Aplica a las listas de productos y a «Destacados» y «Recientes» del inicio. Mientras las fotos sean
          estáticas, déjalo apagado; actívalo cuando subas las fotos desde varios ángulos.
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={activo}
          aria-label="Activar el giro de 360° de las fotos"
          disabled={cargando || guardando}
          onClick={cambiar}
          className={`relative mt-1 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${
            activo ? "bg-blue-600" : "bg-gray-300 dark:bg-gray-600"
          }`}
        >
          <span
            className={`inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
              activo ? "translate-x-5" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>
      <p className="mt-3 text-sm font-medium text-gray-700 dark:text-gray-300">
        Estado: {cargando ? "…" : activo ? "Activado" : "Desactivado"}
      </p>
      {error && <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">{error}</p>}
    </div>
  );
}
