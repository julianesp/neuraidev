"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Percent, X } from "lucide-react";
import { fechaColombia } from "@/lib/temporadas";
import useAtraparFoco from "@/hooks/useAtraparFoco";
import {
  DESCUENTOS_FECHA,
  claveDia,
  descuentoParaAvisar,
  diasFaltan,
  fechaLarga,
} from "@/lib/avisosDescuento";

const RUTAS_SIN_AVISO = ["/dashboard", "/admin", "/sign-in", "/sign-up", "/respuesta-pago"];
const ESPERA_MS = 2500;

const clave = (id) => `neurai_aviso_desc_${id}`;
const leer = (id) => {
  try {
    return localStorage.getItem(clave(id));
  } catch {
    return null;
  }
};
const guardar = (id, valor) => {
  try {
    localStorage.setItem(clave(id), valor);
  } catch {}
};

// Modal que avisa de los días con descuento (lib/avisosDescuento.js): sale al
// entrar al sitio, una vez al día, desde la fecha de aviso hasta el día del
// descuento. Para probarlo: añadir ?aviso=2026-12-24 a cualquier dirección.
export default function AvisoDescuento() {
  const pathname = usePathname() || "";
  const [descuento, setDescuento] = useState(null);
  const botonRef = useRef(null);
  const dialogoRef = useRef(null);
  const excluida = RUTAS_SIN_AVISO.some((r) => pathname.startsWith(r));

  useEffect(() => {
    if (excluida) return;
    const hoy = fechaColombia();
    const forzado = new URLSearchParams(window.location.search).get("aviso");
    const d = forzado
      ? DESCUENTOS_FECHA.find((x) => x.id === forzado)
      : descuentoParaAvisar(hoy);
    if (!d) return;
    if (!forzado && leer(d.id) === claveDia(hoy)) return; // ya se mostró hoy
    const t = setTimeout(() => {
      window.__avisoDescuentoAbierto = true;
      setDescuento(d);
    }, ESPERA_MS);
    return () => clearTimeout(t);
  }, [excluida, pathname]);

  const cerrar = () => {
    if (descuento) guardar(descuento.id, claveDia(fechaColombia()));
    window.__avisoDescuentoAbierto = false;
    setDescuento(null);
  };

  // Debe ir antes del efecto que enfoca el botón: así recuerda dónde estaba el foco
  useAtraparFoco(dialogoRef, !!descuento);

  useEffect(() => {
    if (!descuento) return;
    botonRef.current?.focus();
    const alTecla = (e) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", alTecla);
    return () => window.removeEventListener("keydown", alTecla);
  });

  if (!descuento || excluida) return null;

  const faltan = diasFaltan(descuento);
  const cuando = faltan <= 0 ? "¡Es hoy!" : faltan === 1 ? "Es mañana" : `Faltan ${faltan} días`;
  const texto = fechaLarga(descuento);
  const fecha = texto.charAt(0).toUpperCase() + texto.slice(1); // «Lunes, 7 de diciembre»

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/50 p-4 sm:items-center"
      onClick={(e) => e.target === e.currentTarget && cerrar()}
    >
      <div
        ref={dialogoRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="aviso-desc-titulo"
        className="relative w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-gray-900"
      >
        <button
          type="button"
          onClick={cerrar}
          aria-label="Cerrar"
          className="absolute right-3 top-3 rounded-full bg-white/20 p-1.5 text-white hover:bg-white/30"
        >
          <X size={18} />
        </button>

        <div className="bg-blue-600 px-6 pb-6 pt-8 text-center text-white">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/20">
            <Percent size={26} aria-hidden="true" />
          </span>
          <p className="mt-3 text-6xl font-extrabold leading-none">{descuento.porcentaje}%</p>
          <p className="mt-1 text-sm font-semibold uppercase tracking-wide text-blue-100">de descuento</p>
        </div>

        <div className="p-6 text-center">
          <h2 id="aviso-desc-titulo" className="text-lg font-bold text-gray-900 dark:text-white">
            {fecha}
          </h2>
          <p className="mt-1 inline-block rounded-full bg-blue-50 px-3 py-0.5 text-sm font-semibold text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
            {cuando}
          </p>
          <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
            {faltan <= 0
              ? `¡Hoy tienes ${descuento.porcentaje}% de descuento en neurai.dev! Aprovecha.`
              : `Ese día tendrás ${descuento.porcentaje}% de descuento en neurai.dev. ¡No te lo pierdas!`}
          </p>
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Envío gratis al Alto Putumayo en compras desde $50.000, con el descuento ya aplicado.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link
              href="/productos"
              ref={botonRef}
              onClick={cerrar}
              className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Ver productos
            </Link>
            <button
              type="button"
              onClick={cerrar}
              className="rounded-lg border border-gray-300 px-5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              Entendido
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
