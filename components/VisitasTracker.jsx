"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const CLAVE_VISITANTE = "neurai_visitante"; // fecha de la primera visita
const CLAVE_VECES = "neurai_visitas"; // cuántas veces ha entrado este navegador
const CLAVE_SESION = "neurai_ingreso"; // ya se avisó en esta visita

// Registra una visita por página visitada (una vez por sesión de pestaña)
export default function VisitasTracker() {
  const pathname = usePathname();
  const tracked = useRef(new Set());

  useEffect(() => {
    // No contar rutas del dashboard/admin
    if (pathname.startsWith("/dashboard") || pathname.startsWith("/admin")) return;
    // No contar la misma página dos veces en la misma sesión
    if (tracked.current.has(pathname)) return;
    tracked.current.add(pathname);

    // Cada vez que alguien entra a neurai.dev (una vez por visita, no por
    // cada página que abra) se avisa por Telegram, con cuántas veces ha venido
    // desde este navegador.
    let ingreso = false;
    let vecesVisita = 1;
    try {
      if (!sessionStorage.getItem(CLAVE_SESION)) {
        sessionStorage.setItem(CLAVE_SESION, "1");
        ingreso = true;
        vecesVisita = (parseInt(localStorage.getItem(CLAVE_VECES), 10) || (localStorage.getItem(CLAVE_VISITANTE) ? 1 : 0)) + 1;
        localStorage.setItem(CLAVE_VECES, String(vecesVisita));
        if (!localStorage.getItem(CLAVE_VISITANTE)) {
          localStorage.setItem(CLAVE_VISITANTE, new Date().toISOString());
        }
      }
    } catch {}

    fetch("/api/analytics/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        page: pathname,
        ...(ingreso && { ingreso: true, veces: vecesVisita, referrer: document.referrer || null }),
      }),
    }).catch(() => {});
  }, [pathname]);

  return null;
}
