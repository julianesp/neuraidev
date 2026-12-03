"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { Bell, X } from "lucide-react";
import useAtraparFoco from "@/hooks/useAtraparFoco";
import { EVENTO_CONSENT, leerConsentimiento } from "@/lib/consentimientoCookies";

const CLAVE_AVISO = "neurai_notif_modal"; // "ok" | timestamp de cuando dijo "ahora no"
const ESPERA_MS = 10000; // 10 segundos tras entrar
const REPETIR_DIAS = 30; // si dice "ahora no", se vuelve a preguntar después de 30 días

function urlBase64ToUint8Array(base64) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function leer() {
  try {
    return localStorage.getItem(CLAVE_AVISO);
  } catch {
    return null;
  }
}
function guardar(v) {
  try {
    localStorage.setItem(CLAVE_AVISO, v);
  } catch {}
}

function puedeMostrar() {
  if (typeof window === "undefined") return false;
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return false;
  if (Notification.permission !== "default") return false; // ya decidió (o lo bloqueó)
  const previo = leer();
  if (previo === "ok") return false;
  if (previo && Date.now() - Number(previo) < REPETIR_DIAS * 86400000) return false;
  return true;
}

// Modal que, 10 s después de entrar, pregunta si quiere recibir avisos de
// nuevos productos y servicios (Web Push).
export default function NotificacionesModal() {
  const pathname = usePathname() || "";
  const [visible, setVisible] = useState(false);
  const [estado, setEstado] = useState("pregunta"); // pregunta | cargando | listo | error
  const botonRef = useRef(null);
  const dialogoRef = useRef(null);
  const { isSignedIn, user } = useUser();

  // Si el navegador ya estaba suscrito y la persona inicia sesión, se liga la
  // suscripción a su cuenta (permite avisarle de su descuento).
  useEffect(() => {
    if (!isSignedIn || typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    navigator.serviceWorker.getRegistration("/sw.js").then(async (reg) => {
      const sub = await reg?.pushManager.getSubscription();
      if (!sub) return;
      fetch("/api/notifications/web/suscribir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      }).catch(() => {});
    }).catch(() => {});
  }, [isSignedIn, user?.id]);
  const enPanel = pathname.startsWith("/dashboard") || pathname.startsWith("/admin") || pathname.startsWith("/sign-");

  useEffect(() => {
    if (enPanel || !puedeMostrar()) return;
    let temporizador;
    const programar = (ms) => {
      clearTimeout(temporizador);
      temporizador = setTimeout(() => {
        if (!puedeMostrar()) return;
        // No apilar dos modales: si el aviso de descuento está abierto, esperar
        if (window.__avisoDescuentoAbierto) return programar(4000);
        setVisible(true);
      }, ms);
    };
    // Si el banner de cookies sigue pendiente, esperamos a que decida
    // para no apilar dos avisos.
    if (leerConsentimiento()) {
      programar(ESPERA_MS);
      return () => clearTimeout(temporizador);
    }
    programar(ESPERA_MS + 4000);
    const alDecidir = () => programar(3000);
    window.addEventListener(EVENTO_CONSENT, alDecidir, { once: true });
    return () => {
      clearTimeout(temporizador);
      window.removeEventListener(EVENTO_CONSENT, alDecidir);
    };
  }, [enPanel]);

  useAtraparFoco(dialogoRef, visible && !enPanel);

  useEffect(() => {
    if (visible) botonRef.current?.focus();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const alTecla = (e) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", alTecla);
    return () => window.removeEventListener("keydown", alTecla);
  });

  function cerrar() {
    guardar(String(Date.now()));
    setVisible(false);
  }

  async function activar() {
    setEstado("cargando");
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== "granted") {
        guardar(String(Date.now()));
        setVisible(false);
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const { clave } = await (await fetch("/api/notifications/web/clave", { cache: "no-store" })).json();
      if (!clave) throw new Error("Sin clave VAPID");
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(clave),
        });
      }
      const res = await fetch("/api/notifications/web/suscribir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      if (!res.ok) throw new Error("No se pudo guardar");
      guardar("ok");
      setEstado("listo");
      setTimeout(() => setVisible(false), 2200);
    } catch (e) {
      console.error("[notificaciones]", e);
      setEstado("error");
    }
  }

  if (!visible || enPanel) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/50 p-4 sm:items-center"
      onClick={(e) => e.target === e.currentTarget && cerrar()}
    >
      <div
        ref={dialogoRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="notif-titulo"
        className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-gray-700 dark:bg-gray-900"
      >
        <button
          type="button"
          onClick={cerrar}
          aria-label="Cerrar"
          className="float-right -mr-2 -mt-2 rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800"
        >
          <X size={18} />
        </button>
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-900/40 dark:text-blue-300">
          <Bell size={24} aria-hidden="true" />
        </span>

        {estado === "listo" ? (
          <>
            <h2 id="notif-titulo" className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
              ¡Listo! Te avisaremos
            </h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
              Recibirás una notificación cuando publiquemos productos o servicios nuevos.
            </p>
          </>
        ) : (
          <>
            <h2 id="notif-titulo" className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
              ¿Quieres enterarte primero?
            </h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
              Activa las notificaciones y te avisamos cuando subamos nuevos productos o servicios. Sin spam: solo
              novedades, y puedes desactivarlas cuando quieras.
            </p>
            {estado === "error" && (
              <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">
                No se pudo activar en este navegador. Inténtalo más tarde.
              </p>
            )}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={cerrar}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800"
              >
                Ahora no
              </button>
              <button
                ref={botonRef}
                type="button"
                onClick={activar}
                disabled={estado === "cargando"}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {estado === "cargando" ? "Activando…" : "Sí, avisarme"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
