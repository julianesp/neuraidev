"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cookie, X } from "lucide-react";
import {
  CATEGORIAS,
  EVENTO_ABRIR,
  leerConsentimiento,
  guardarConsentimiento,
  obtenerVisitanteId,
} from "@/lib/consentimientoCookies";

// Banner de cookies: aparece hasta que el visitante decide. Desde el footer
// ("Configurar cookies") se vuelve a abrir el panel de categorías.
export default function CookieConsent() {
  const pathname = usePathname() || "";
  const [visible, setVisible] = useState(false);
  const [detalle, setDetalle] = useState(false);
  const [eleccion, setEleccion] = useState({
    preferencias: true,
    estadisticas: true,
    publicidad: true,
  });

  useEffect(() => {
    obtenerVisitanteId();
    const actual = leerConsentimiento();
    if (!actual) {
      // Pequeña espera para no tapar la intro del logo
      const t = setTimeout(() => setVisible(true), 1500);
      return () => clearTimeout(t);
    }
  }, []);

  useEffect(() => {
    const abrir = () => {
      const actual = leerConsentimiento();
      if (actual) setEleccion(actual);
      setDetalle(true);
      setVisible(true);
    };
    window.addEventListener(EVENTO_ABRIR, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR, abrir);
  }, []);

  if (!visible) return null;
  if (pathname.startsWith("/dashboard") || pathname.startsWith("/admin")) return null;

  const decidir = (valores, accion) => {
    guardarConsentimiento(valores, accion);
    setVisible(false);
    setDetalle(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookies-titulo"
      className="fixed inset-x-0 bottom-0 z-[9998] p-4 sm:p-6 pointer-events-none"
    >
      <div className="pointer-events-auto mx-auto max-w-2xl rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl dark:border-gray-700 dark:bg-gray-900">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-900/40 dark:text-blue-300">
            <Cookie size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="cookies-titulo" className="text-base font-semibold text-gray-900 dark:text-white">
              Usamos cookies
            </h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
              Las cookies hacen que el navegador recuerde información de tu visita para que la
              página funcione mejor, se adapte a ti y podamos entender cómo se usa.{" "}
              <Link href="/politica-cookies" className="text-blue-600 underline hover:text-blue-700 dark:text-blue-400">
                Política de cookies
              </Link>
            </p>
          </div>
          {detalle && (
            <button
              type="button"
              onClick={() => (leerConsentimiento() ? setVisible(false) : setDetalle(false))}
              className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800"
              aria-label="Cerrar"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {detalle && (
          <ul className="mt-4 max-h-[45vh] space-y-2 overflow-y-auto">
            {CATEGORIAS.map((cat) => {
              const activa = cat.fija ? true : !!eleccion[cat.id];
              return (
                <li
                  key={cat.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                      {cat.titulo}
                      {cat.fija && (
                        <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-normal text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                          Siempre activas
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-600 dark:text-gray-400">{cat.texto}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={activa}
                    aria-label={cat.titulo}
                    disabled={cat.fija}
                    onClick={() => setEleccion((e) => ({ ...e, [cat.id]: !e[cat.id] }))}
                    className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      activa ? "bg-blue-600" : "bg-gray-300 dark:bg-gray-600"
                    } ${cat.fija ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        activa ? "translate-x-5" : "translate-x-0.5"
                      }`}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {detalle ? (
            <button
              type="button"
              onClick={() => decidir(eleccion, "personalizado")}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              Guardar selección
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() =>
                  decidir({ preferencias: false, estadisticas: false, publicidad: false }, "solo_necesarias")
                }
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800"
              >
                Solo necesarias
              </button>
              <button
                type="button"
                onClick={() => setDetalle(true)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800"
              >
                Personalizar
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() =>
              decidir({ preferencias: true, estadisticas: true, publicidad: true }, "aceptar_todo")
            }
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Aceptar todas
          </button>
        </div>
      </div>
    </div>
  );
}
