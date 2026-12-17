"use client";

import { useCallback, useEffect, useState } from "react";
import { Megaphone, Trash2 } from "lucide-react";

const ESTILO_CATEGORIA = {
  dano: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  corte: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  restablecido: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
  aviso: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
};

export function haceCuanto(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms)) return "";
  const min = Math.floor(ms / 60000);
  if (min < 1) return "hace un momento";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  return new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Lista de avisos de la comunidad (daños, cortes de agua…). Se recarga cada
 * minuto y al volver a la pestaña, para mostrar lo recién publicado.
 * `recargarKey`: cámbialo desde fuera para forzar recarga (p. ej. tras publicar).
 * `entidadesEditables`: ids de entidades cuyos avisos puede borrar el usuario.
 */
export default function ListaAvisos({
  pueblo,
  limite = 30,
  titulo = "Avisos de la comunidad",
  ocultarSiVacio = false,
  recargarKey = 0,
  entidadesEditables = [],
}) {
  const [avisos, setAvisos] = useState(null);

  const cargar = useCallback(() => {
    const qs = new URLSearchParams({ limite: String(limite) });
    if (pueblo) qs.set("pueblo", pueblo);
    return fetch(`/api/avisos?${qs}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setAvisos(Array.isArray(d.avisos) ? d.avisos : []))
      .catch(() => setAvisos((a) => a ?? []));
  }, [pueblo, limite]);

  useEffect(() => {
    cargar();
    const intervalo = setInterval(cargar, 60_000);
    const alVolver = () => document.visibilityState === "visible" && cargar();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [cargar, recargarKey]);

  const eliminar = async (id) => {
    if (!confirm("¿Eliminar este aviso?")) return;
    const r = await fetch(`/api/avisos/${id}`, { method: "DELETE" });
    if (r.ok) cargar();
    else alert((await r.json().catch(() => ({}))).error || "No se pudo eliminar");
  };

  if (avisos === null) {
    return ocultarSiVacio ? null : (
      <p className="text-center text-gray-500 dark:text-gray-400 py-6">Cargando avisos…</p>
    );
  }
  if (avisos.length === 0 && ocultarSiVacio) return null;

  return (
    <section className="w-full max-w-3xl mx-auto px-4 my-8">
      <h2 className="flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-white mb-4">
        <Megaphone className="w-6 h-6 text-blue-600" aria-hidden="true" />
        {titulo}
      </h2>

      {avisos.length === 0 ? (
        <p className="text-gray-500 dark:text-gray-400 py-6 text-center">
          No hay avisos publicados por ahora.
        </p>
      ) : (
        <ul className="space-y-3">
          {avisos.map((a) => (
            <li
              key={a.id}
              className={`rounded-xl border bg-white dark:bg-gray-800 overflow-hidden ${
                a.urgente
                  ? "border-red-400 dark:border-red-600 ring-1 ring-red-300 dark:ring-red-700"
                  : "border-gray-200 dark:border-gray-700"
              }`}
            >
              {a.imagen_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={a.imagen_url} alt="" loading="lazy" className="w-full max-h-72 object-cover" />
              )}
              <div className="p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs mb-2">
                  {a.urgente && (
                    <span className="px-2 py-0.5 rounded-full bg-red-600 text-white font-semibold">URGENTE</span>
                  )}
                  <span className={`px-2 py-0.5 rounded-full font-medium ${ESTILO_CATEGORIA[a.categoria] || ESTILO_CATEGORIA.aviso}`}>
                    {a.categoria_nombre}
                  </span>
                  <span className="text-gray-500 dark:text-gray-400">
                    {a.entidad_nombre} · {a.pueblo_nombre} · {haceCuanto(a.created_at)}
                  </span>
                </div>
                <h3 className="font-semibold text-gray-900 dark:text-white">{a.titulo}</h3>
                <p className="text-gray-700 dark:text-gray-300 mt-1 whitespace-pre-line">{a.contenido}</p>
                {entidadesEditables.includes(a.entidad_id) && (
                  <button
                    type="button"
                    onClick={() => eliminar(a.id)}
                    className="mt-3 inline-flex items-center gap-1 text-sm text-red-600 hover:underline"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" /> Eliminar
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
