"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { pueblosPorSlug } from "@/lib/pueblos";
import { fechaLegible } from "@/app/colon/subirMedia";

/**
 * Fotos y vídeos que los habitantes proponen desde las páginas de los pueblos.
 * Solo se publican cuando se aprueban aquí; al rechazar se borran.
 */
export default function AportesPendientes() {
  const [aportes, setAportes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [sinMigracion, setSinMigracion] = useState(false);
  const [ocupado, setOcupado] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/colon/aportes", { cache: "no-store" });
      const d = await r.json();
      setAportes(Array.isArray(d.aportes) ? d.aportes : []);
      setSinMigracion(!!d.sinMigracion);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const decidir = async (id, accion) => {
    if (accion === "rechazar" && !window.confirm("¿Rechazar y borrar este aporte?")) return;
    setOcupado(id);
    try {
      const r = await fetch("/api/admin/colon/aportes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, accion }),
      });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Error");
      await cargar();
    } catch (e) {
      window.alert(e.message);
    }
    setOcupado(null);
  };

  return (
    <section id="aportes" className="mb-10 scroll-mt-24">
      <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-1">
        Aportes por aprobar{aportes.length > 0 ? ` (${aportes.length})` : ""}
      </h2>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
        Fotos y vídeos que los habitantes de cada pueblo proponen. Solo se publican cuando los apruebas.
      </p>

      {sinMigracion && (
        <p className="rounded-xl border border-gray-300 bg-gray-50 p-4 text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200">
          Falta aplicar la migración <code>migrations/add-pueblos.sql</code> para activar los aportes de habitantes.
        </p>
      )}

      {cargando ? (
        <p className="text-center text-gray-400 py-6">Cargando aportes…</p>
      ) : aportes.length === 0 && !sinMigracion ? (
        <p className="text-center text-gray-400 py-6">No hay aportes pendientes.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {aportes.map((a) => (
            <div key={a.id} className="overflow-hidden rounded-xl bg-white shadow-sm dark:bg-gray-800">
              <div className="aspect-video bg-gray-100 dark:bg-gray-700">
                {a.tipo === "video" ? (
                  <video src={a.url} controls preload="metadata" className="h-full w-full object-cover" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.thumb_url || a.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                )}
              </div>
              <div className="p-3 text-sm">
                {/--banner$/.test(a.lugar_id) && (
                  <span className="mb-1 inline-block rounded-full bg-blue-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                    Propone portada del pueblo
                  </span>
                )}
                {/--perfil$/.test(a.lugar_id) && (
                  <span className="mb-1 inline-block rounded-full bg-blue-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                    Propone foto de perfil del pueblo
                  </span>
                )}
                {a.estado === "pendiente_portada" && (
                  <span className="mb-1 inline-block rounded-full bg-blue-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                    Propone nueva portada
                  </span>
                )}
                <p className="font-semibold text-gray-900 dark:text-white">
                  {a.lugar} · {pueblosPorSlug[a.pueblo]?.nombre || a.pueblo}
                </p>
                <p className="text-gray-600 dark:text-gray-400">
                  Por {a.autor_nombre || "un habitante"}
                  {a.fecha_toma ? ` · tomada ${fechaLegible(a.fecha_toma, { hora: false })}` : ""}
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => decidir(a.id, "aprobar")}
                    disabled={ocupado === a.id}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {ocupado === a.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    {a.estado === "pendiente_portada" || /--(banner|perfil)$/.test(a.lugar_id) ? "Usar esta imagen" : "Aprobar"}
                  </button>
                  <button
                    type="button"
                    onClick={() => decidir(a.id, "rechazar")}
                    disabled={ocupado === a.id}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
                  >
                    <X className="h-4 w-4" />
                    Rechazar
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
