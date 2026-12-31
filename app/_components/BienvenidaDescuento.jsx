"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { Gift, X } from "lucide-react";
import useAtraparFoco from "@/hooks/useAtraparFoco";
import {
  PORCENTAJE_REGISTRO_COMPRADOR,
  cuentaConBienvenida,
  esDescuentoRegistro,
} from "@/lib/descuento-cliente";

const RUTAS_SIN_AVISO = ["/admin", "/sign-in", "/sign-up", "/respuesta-pago"];
const clave = (id) => `neurai_bienvenida_${id}`;

// Al iniciar sesión con una cuenta nueva pide al servidor el descuento de
// bienvenida (15% si ya nos compró, 7% si no; ver lib/descuento-cliente.js),
// recarga la cuenta para que el carrito lo aplique y lo avisa una vez.
// Si tiene el 7% sin usar vuelve a preguntar una vez por sesión: si ya se
// registró una venta suya, sube a 15%.
export default function BienvenidaDescuento() {
  const { isLoaded, isSignedIn, user } = useUser();
  const pathname = usePathname() || "";
  const [aviso, setAviso] = useState(null); // { porcentaje, mejorado }
  const dialogoRef = useRef(null);
  const botonRef = useRef(null);
  const excluida = RUTAS_SIN_AVISO.some((r) => pathname.startsWith(r));

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user || !cuentaConBienvenida(user.createdAt)) return;
    const meta = user.publicMetadata || {};
    const d = meta.descuento_cliente;
    const pedir =
      (!d && !meta.bienvenida) ||
      (esDescuentoRegistro(d) &&
        d.estado === "disponible" &&
        Number(d.porcentaje) < PORCENTAJE_REGISTRO_COMPRADOR);
    if (!pedir) return;
    try {
      if (sessionStorage.getItem(clave(user.id))) return;
      sessionStorage.setItem(clave(user.id), "1");
    } catch {}

    let cancelado = false;
    (async () => {
      try {
        const res = await fetch("/api/perfil/descuento-bienvenida", { method: "POST" });
        const r = await res.json().catch(() => ({}));
        if (!res.ok || cancelado) return;
        if (r.estado === "activado" || r.estado === "mejorado") {
          await user.reload().catch(() => {});
          if (!cancelado) setAviso({ porcentaje: r.porcentaje, mejorado: r.estado === "mejorado" });
        }
      } catch {}
    })();
    return () => {
      cancelado = true;
    };
  }, [isLoaded, isSignedIn, user]);

  const cerrar = () => setAviso(null);

  useAtraparFoco(dialogoRef, Boolean(aviso) && !excluida);

  useEffect(() => {
    if (!aviso || excluida) return;
    botonRef.current?.focus();
    const alTecla = (e) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", alTecla);
    return () => window.removeEventListener("keydown", alTecla);
  }, [aviso, excluida]);

  if (!aviso || excluida) return null;

  const compro = aviso.porcentaje >= PORCENTAJE_REGISTRO_COMPRADOR;
  const titulo = aviso.mejorado
    ? "¡Tu descuento subió!"
    : compro
      ? "¡Gracias por volver!"
      : "¡Bienvenido a neurai.dev!";
  const texto = compro
    ? "Como ya nos compraste, tienes este descuento en tu próxima compra en la tienda."
    : "Por registrarte tienes este descuento en tu primera compra en la tienda.";

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/50 p-4 sm:items-center"
      onClick={(e) => e.target === e.currentTarget && cerrar()}
    >
      <div
        ref={dialogoRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bienvenida-titulo"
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
            <Gift size={26} aria-hidden="true" />
          </span>
          <p className="mt-3 text-6xl font-extrabold leading-none">{aviso.porcentaje}%</p>
          <p className="mt-1 text-sm font-semibold uppercase tracking-wide text-blue-100">de descuento</p>
        </div>

        <div className="p-6 text-center">
          <h2 id="bienvenida-titulo" className="text-lg font-bold text-gray-900 dark:text-white">
            {titulo}
          </h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">{texto}</p>
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Se aplica solo en el carrito con esta cuenta, en una compra pagando con ePayco (Davipay).
            No se suma a productos que ya tienen descuento.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link
              href="/accesorios"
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
