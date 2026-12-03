"use client";

import { useEffect, useState } from "react";
import { MessageCircle, Loader2 } from "lucide-react";

// Tarjeta del perfil: el cliente deja su WhatsApp para recibir noticias,
// productos nuevos y su descuento. Puede quitarlo cuando quiera.
export default function WhatsAppAvisos() {
  const [guardado, setGuardado] = useState(null); // número guardado
  const [cargando, setCargando] = useState(true);
  const [valor, setValor] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState("");

  useEffect(() => {
    fetch("/api/perfil/whatsapp", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setGuardado(d.telefono || null))
      .catch(() => {})
      .finally(() => setCargando(false));
  }, []);

  async function guardar(e) {
    e.preventDefault();
    setEnviando(true);
    setMensaje("");
    try {
      const res = await fetch("/api/perfil/whatsapp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telefono: valor }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "No se pudo guardar");
      setGuardado(d.telefono);
      setValor("");
    } catch (err) {
      setMensaje(err.message);
    } finally {
      setEnviando(false);
    }
  }

  async function quitar() {
    setEnviando(true);
    try {
      await fetch("/api/perfil/whatsapp", { method: "DELETE" });
      setGuardado(null);
    } finally {
      setEnviando(false);
    }
  }

  if (cargando) return null;

  return (
    <div
      id="whatsapp"
      className="mt-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-900"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-900/40 dark:text-blue-300">
          <MessageCircle size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-gray-900 dark:text-white">Recibe noticias por WhatsApp</h2>
          {guardado ? (
            <>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                Te escribiremos al <strong>+{guardado}</strong> cuando haya productos nuevos, ofertas o tu descuento.
              </p>
              <button
                type="button"
                onClick={quitar}
                disabled={enviando}
                className="mt-2 text-sm text-blue-600 underline hover:text-blue-700 disabled:opacity-60 dark:text-blue-400"
              >
                Dejar de recibir avisos por WhatsApp
              </button>
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                Déjanos tu número y te avisamos de productos nuevos, ofertas y tu descuento. Solo lo usamos para eso y
                puedes quitarlo cuando quieras.
              </p>
              <form onSubmit={guardar} className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  placeholder="Tu WhatsApp, ej. 3001234567"
                  aria-label="Número de WhatsApp"
                  className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={enviando || !valor.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {enviando && <Loader2 size={16} className="animate-spin" />}
                  Quiero recibir avisos
                </button>
              </form>
              {mensaje && <p className="mt-2 text-sm text-gray-700 dark:text-gray-300" role="alert">{mensaje}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
