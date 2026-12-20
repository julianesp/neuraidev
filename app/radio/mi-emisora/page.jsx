"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { SignInButton, SignUpButton, useUser } from "@clerk/nextjs";
import { Radio } from "lucide-react";
import FormEmisora from "@/components/radio/FormEmisora";

async function enviar(url, method, body) {
  const r = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "No se pudo guardar");
  return d;
}

const COLOR_ESTADO = {
  pendiente: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  aprobada: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  pausada: "bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300",
};

export default function MiEmisoraPage() {
  const { isLoaded, isSignedIn } = useUser();
  const [emisoras, setEmisoras] = useState(null);
  const [registrando, setRegistrando] = useState(false);

  const cargar = useCallback(() => {
    fetch("/api/radio/mis-emisoras", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setEmisoras(Array.isArray(d.emisoras) ? d.emisoras : []))
      .catch(() => setEmisoras([]));
  }, []);

  useEffect(() => {
    if (isSignedIn) cargar();
  }, [isSignedIn, cargar]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pt-24 pb-12">
      <div className="max-w-3xl mx-auto px-4">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
          <Radio className="w-8 h-8 text-blue-600" aria-hidden="true" />
          Mi emisora
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          Tu emisora sigue transmitiendo desde tu proveedor de siempre. Aquí solo registras el enlace de tu
          transmisión para que los oyentes te escuchen en <Link href="/radio" className="text-blue-600 underline">neurai.dev/radio</Link> y
          en la app Neurai.
        </p>

        {!isLoaded ? null : !isSignedIn ? (
          <div className="mt-8 rounded-xl bg-white dark:bg-gray-800 shadow p-6 text-center">
            <p className="text-gray-800 dark:text-gray-200">Crea tu cuenta o inicia sesión para registrar tu emisora.</p>
            <div className="mt-4 flex justify-center gap-3">
              <SignUpButton mode="modal" forceRedirectUrl="/radio/mi-emisora">
                <button type="button" className="px-5 py-2.5 rounded-lg bg-blue-600 text-white font-semibold">Crear cuenta</button>
              </SignUpButton>
              <SignInButton mode="modal" forceRedirectUrl="/radio/mi-emisora">
                <button type="button" className="px-5 py-2.5 rounded-lg border border-blue-600 text-blue-600 font-semibold">Iniciar sesión</button>
              </SignInButton>
            </div>
          </div>
        ) : emisoras === null ? (
          <p className="mt-8 text-gray-500">Cargando…</p>
        ) : (
          <div className="mt-8 space-y-6">
            {emisoras.map((e) => (
              <section key={e.id} className="rounded-xl bg-white dark:bg-gray-800 shadow p-5">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{e.nombre}</h2>
                  <span className={`text-xs font-medium rounded-full px-3 py-1 ${COLOR_ESTADO[e.estado] || ""}`}>
                    {e.estado_nombre}
                  </span>
                </div>
                {e.estado === "pendiente" && (
                  <p className="mb-4 text-sm text-amber-700 dark:text-amber-400">
                    Recibimos tu registro. Revisaremos la transmisión y te publicaremos pronto.
                  </p>
                )}
                <FormEmisora
                  emisora={e}
                  onGuardar={async (datos) => {
                    const d = await enviar(`/api/radio/emisoras/${encodeURIComponent(e.id)}`, "PATCH", datos);
                    cargar();
                    return d.emisora;
                  }}
                />
              </section>
            ))}

            {emisoras.length === 0 || registrando ? (
              <section className="rounded-xl bg-white dark:bg-gray-800 shadow p-5">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Registrar emisora</h2>
                <FormEmisora
                  onGuardar={async (datos) => {
                    const d = await enviar("/api/radio/mis-emisoras", "POST", datos);
                    setRegistrando(false);
                    cargar();
                    return d.emisora;
                  }}
                />
              </section>
            ) : (
              <button type="button" onClick={() => setRegistrando(true)} className="text-blue-600 underline text-sm">
                Registrar otra emisora
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
