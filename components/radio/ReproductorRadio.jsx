"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Pause, Play, Radio, Volume2, VolumeX } from "lucide-react";

/**
 * Lista de emisoras con un reproductor fijo abajo. Usa `reproducir_url`
 * (siempre https: directo o a través de /api/radio/emisoras/<id>/stream).
 */
export default function ReproductorRadio({ emisoras }) {
  const audioRef = useRef(null);
  const [actual, setActual] = useState(null);
  const [estado, setEstado] = useState("detenida"); // detenida | cargando | sonando | error
  const [error, setError] = useState(null);
  const [silencio, setSilencio] = useState(false);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const alSonar = () => setEstado("sonando");
    const alEsperar = () => setEstado((e) => (e === "detenida" ? e : "cargando"));
    const alFallar = () => {
      setEstado("error");
      setError("La emisora no está transmitiendo ahora. Intenta de nuevo en un momento.");
    };
    a.addEventListener("playing", alSonar);
    a.addEventListener("waiting", alEsperar);
    a.addEventListener("error", alFallar);
    return () => {
      a.removeEventListener("playing", alSonar);
      a.removeEventListener("waiting", alEsperar);
      a.removeEventListener("error", alFallar);
    };
  }, []);

  const detener = () => {
    const a = audioRef.current;
    if (!a) return;
    a.pause();
    a.removeAttribute("src"); // corta la descarga del stream en vivo
    a.load();
    setEstado("detenida");
  };

  const reproducir = async (emisora) => {
    const a = audioRef.current;
    if (!a) return;
    if (actual?.id === emisora.id && (estado === "sonando" || estado === "cargando")) {
      detener();
      return;
    }
    setError(null);
    setActual(emisora);
    if (emisora.stream_tipo === "hls" && !a.canPlayType("application/vnd.apple.mpegurl")) {
      setEstado("error");
      setError("Esta emisora se escucha en la app Neurai para Android.");
      return;
    }
    setEstado("cargando");
    a.src = emisora.reproducir_url;
    try {
      await a.play();
    } catch {
      setEstado("error");
      setError("No se pudo reproducir. Toca de nuevo para intentar.");
    }

    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: emisora.nombre,
        artist: [emisora.frecuencia, emisora.pueblo_nombre].filter(Boolean).join(" · "),
        artwork: emisora.logo_url ? [{ src: emisora.logo_url, sizes: "512x512" }] : [],
      });
    }
  };

  if (!emisoras?.length) {
    return (
      <p className="text-center text-gray-500 dark:text-gray-400 py-12">
        Aún no hay emisoras al aire. ¡Pronto!
      </p>
    );
  }

  return (
    <div className="pb-28">
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {emisoras.map((e) => {
          const activa = actual?.id === e.id && (estado === "sonando" || estado === "cargando");
          return (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => reproducir(e)}
                aria-pressed={activa}
                className={`w-full text-left flex items-center gap-4 rounded-xl p-4 shadow transition bg-white dark:bg-gray-800 hover:shadow-md ${
                  activa ? "ring-2 ring-blue-600" : ""
                }`}
              >
                {e.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={e.logo_url} alt="" className="h-16 w-16 rounded-lg object-cover flex-shrink-0" />
                ) : (
                  <span className="h-16 w-16 rounded-lg bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center flex-shrink-0">
                    <Radio className="w-7 h-7 text-blue-600" aria-hidden="true" />
                  </span>
                )}
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold text-gray-900 dark:text-white truncate">{e.nombre}</span>
                  <span className="block text-sm text-gray-500 dark:text-gray-400">
                    {[e.frecuencia, e.pueblo_nombre].filter(Boolean).join(" · ")}
                  </span>
                  {e.descripcion && (
                    <span className="block text-xs text-gray-500 dark:text-gray-400 line-clamp-2 mt-1">{e.descripcion}</span>
                  )}
                </span>
                <span className="h-10 w-10 rounded-full bg-blue-600 text-white flex items-center justify-center flex-shrink-0">
                  {activa && estado === "cargando" ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : activa ? (
                    <Pause className="w-5 h-5" />
                  ) : (
                    <Play className="w-5 h-5 ml-0.5" />
                  )}
                  <span className="sr-only">{activa ? "Detener" : `Escuchar ${e.nombre}`}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio ref={audioRef} preload="none" muted={silencio} />

      {actual && (
        <div className="fixed bottom-0 inset-x-0 z-40 border-t border-gray-200 dark:border-gray-700 bg-white/95 dark:bg-gray-900/95 backdrop-blur px-4 py-3">
          <div className="max-w-5xl mx-auto flex items-center gap-3">
            <button
              type="button"
              onClick={() => reproducir(actual)}
              className="h-11 w-11 rounded-full bg-blue-600 text-white flex items-center justify-center"
              aria-label={estado === "sonando" || estado === "cargando" ? "Detener" : "Escuchar"}
            >
              {estado === "cargando" ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : estado === "sonando" ? (
                <Pause className="w-5 h-5" />
              ) : (
                <Play className="w-5 h-5 ml-0.5" />
              )}
            </button>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-gray-900 dark:text-white truncate">{actual.nombre}</p>
              <p className={`text-xs truncate ${error ? "text-red-600" : "text-gray-500 dark:text-gray-400"}`}>
                {error || (estado === "sonando" ? "En vivo" : estado === "cargando" ? "Conectando…" : "Detenida")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSilencio((s) => !s)}
              className="p-2 text-gray-600 dark:text-gray-300"
              aria-label={silencio ? "Activar sonido" : "Silenciar"}
            >
              {silencio ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
