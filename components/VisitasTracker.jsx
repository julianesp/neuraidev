"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const CLAVE_VISITANTE = "neurai_visitante";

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

    // Visitante nuevo: la primera vez que este navegador entra a neurai.dev
    // (se avisa por Telegram una sola vez)
    let nuevo = false;
    try {
      if (!localStorage.getItem(CLAVE_VISITANTE)) {
        localStorage.setItem(CLAVE_VISITANTE, new Date().toISOString());
        nuevo = true;
      }
    } catch {}

    fetch("/api/analytics/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        page: pathname,
        ...(nuevo && { nuevo: true, referrer: document.referrer || null }),
      }),
    }).catch(() => {});
  }, [pathname]);

  return null;
}
