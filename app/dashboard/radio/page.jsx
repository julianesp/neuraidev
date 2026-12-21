"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronUp, Pause, Plus, Radio, Trash2, UserPlus, X } from "lucide-react";
import FormEmisora from "@/components/radio/FormEmisora";

async function accion(body) {
  const r = await fetch("/api/radio/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Error al guardar");
  return d;
}

const COLOR_ESTADO = {
  pendiente: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  aprobada: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  pausada: "bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300",
};

const campo =
  "rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-gray-900 dark:text-white";

export default function RadioDashboard() {
  const [emisoras, setEmisoras] = useState(null);
  const [error, setError] = useState(null);
  const [creando, setCreando] = useState(false);
  const [emailNuevo, setEmailNuevo] = useState("");
  const [abierta, setAbierta] = useState(null);
  const [correos, setCorreos] = useState({});

  const cargar = useCallback(() => {
    fetch("/api/radio/admin", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || "Error al cargar");
        setEmisoras(d.emisoras || []);
        setError(null);
      })
      .catch((e) => {
        setEmisoras([]);
        setError(e.message);
      });
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const ejecutar = async (body, despues) => {
    try {
      await accion(body);
      despues?.();
      cargar();
    } catch (e) {
      alert(e.message);
    }
  };

  const pendientes = (emisoras || []).filter((e) => e.estado === "pendiente").length;

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
        <Radio className="w-8 h-8 text-blue-600" />
        Radio en vivo
      </h1>
      <p className="mt-2 text-gray-600 dark:text-gray-400">
        Las emisoras se registran solas en{" "}
        <Link href="/radio/mi-emisora" className="text-blue-600 underline">/radio/mi-emisora</Link> con su cuenta y
        el enlace de su transmisión (se comprueba que dé audio). Quedan pendientes hasta que las apruebes; entonces
        suenan en <Link href="/radio" className="text-blue-600 underline">/radio</Link> y en la app. También puedes
        crearlas tú y autorizar el correo de la emisora para que la administre.
      </p>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 p-3">{error}</p>
      )}
      {pendientes > 0 && (
        <p className="mt-4 rounded-lg bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 p-3">
          {pendientes === 1 ? "1 emisora espera" : `${pendientes} emisoras esperan`} tu aprobación.
        </p>
      )}

      <div className="mt-6">
        {creando ? (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-semibold text-gray-900 dark:text-white">Nueva emisora (queda al aire)</h2>
              <button type="button" onClick={() => setCreando(false)} aria-label="Cerrar">
                <X className="w-5 h-5" />
              </button>
            </div>
            <FormEmisora
              textoBoton="Crear emisora"
              extra={
                <label className="block text-sm text-gray-700 dark:text-gray-300">
                  Correo de la emisora (opcional, para que ella misma la edite)
                  <input
                    type="email"
                    value={emailNuevo}
                    onChange={(e) => setEmailNuevo(e.target.value)}
                    placeholder="emisora@correo.com"
                    className={`${campo} w-full mt-1`}
                  />
                </label>
              }
              onGuardar={async (datos) => {
                const d = await accion({ accion: "crear", ...datos, email_operador: emailNuevo });
                setCreando(false);
                setEmailNuevo("");
                cargar();
                return d.emisora;
              }}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setCreando(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white"
          >
            <Plus className="w-4 h-4" /> Crear emisora
          </button>
        )}
      </div>

      <div className="mt-6 space-y-4">
        {emisoras === null ? (
          <p className="text-gray-500">Cargando…</p>
        ) : emisoras.length === 0 && !error ? (
          <p className="text-gray-500">Aún no hay emisoras.</p>
        ) : (
          emisoras.map((en) => (
            <div key={en.id} className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {en.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={en.logo_url} alt="" className="h-12 w-12 rounded-lg object-cover" />
                  ) : (
                    <span className="h-12 w-12 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                      <Radio className="w-5 h-5 text-gray-400" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <h2 className="font-semibold text-gray-900 dark:text-white truncate">{en.nombre}</h2>
                    <p className="text-xs text-gray-500 truncate">
                      {[en.frecuencia, en.pueblo_nombre].filter(Boolean).join(" · ")} · {en.stream_tipo === "hls" ? "HLS" : "directo"}
                      {en.stream_url.startsWith("http:") ? " · http (pasa por neurai.dev)" : ""}
                    </p>
                    <p className="text-xs text-gray-500 font-mono truncate">{en.stream_url}</p>
                  </div>
                </div>
                <span className={`text-xs font-medium rounded-full px-3 py-1 whitespace-nowrap ${COLOR_ESTADO[en.estado] || ""}`}>
                  {en.estado_nombre}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {en.estado !== "aprobada" && (
                  <button
                    type="button"
                    onClick={() => ejecutar({ accion: "estado", emisora_id: en.id, estado: "aprobada" })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-600 text-white text-sm"
                  >
                    <Check className="w-4 h-4" /> {en.estado === "pendiente" ? "Aprobar" : "Volver a publicar"}
                  </button>
                )}
                {en.estado === "aprobada" && (
                  <button
                    type="button"
                    onClick={() => ejecutar({ accion: "estado", emisora_id: en.id, estado: "pausada" })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-sm text-gray-700 dark:text-gray-300"
                  >
                    <Pause className="w-4 h-4" /> Pausar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAbierta(abierta === en.id ? null : en.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-sm text-gray-700 dark:text-gray-300"
                >
                  {abierta === en.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />} Editar
                </button>
                <label className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                  Orden
                  <input
                    type="number"
                    defaultValue={en.orden}
                    onBlur={(e) =>
                      Number(e.target.value) !== en.orden &&
                      ejecutar({ accion: "orden", emisora_id: en.id, orden: e.target.value })
                    }
                    className={`${campo} w-20 py-1`}
                    title="Mayor número = aparece primero"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    confirm(`¿Eliminar «${en.nombre}»? Dejará de sonar en la web y en la app.`) &&
                    ejecutar({ accion: "eliminar", emisora_id: en.id })
                  }
                  className="ml-auto text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded p-2"
                  aria-label="Eliminar emisora"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {en.operadores.length === 0 && (
                  <span className="text-sm text-amber-700 dark:text-amber-400">Sin cuenta de la emisora: solo tú puedes editarla.</span>
                )}
                {en.operadores.map((email) => (
                  <span
                    key={email}
                    className="inline-flex items-center gap-1 rounded-full bg-gray-100 dark:bg-gray-700 px-3 py-1 text-sm text-gray-800 dark:text-gray-200"
                  >
                    {email}
                    <button
                      type="button"
                      aria-label={`Quitar ${email}`}
                      onClick={() => ejecutar({ accion: "quitar-operador", emisora_id: en.id, email })}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  ejecutar({ accion: "agregar-operador", emisora_id: en.id, email: correos[en.id] || "" }, () =>
                    setCorreos((c) => ({ ...c, [en.id]: "" }))
                  );
                }}
                className="mt-3 flex gap-2"
              >
                <input
                  type="email"
                  value={correos[en.id] || ""}
                  onChange={(e) => setCorreos((c) => ({ ...c, [en.id]: e.target.value }))}
                  placeholder="correo de la emisora"
                  className={`${campo} flex-1`}
                />
                <button type="submit" className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-blue-600 text-blue-600">
                  <UserPlus className="w-4 h-4" /> Autorizar
                </button>
              </form>

              {abierta === en.id && (
                <div className="mt-4 border-t dark:border-gray-700 pt-4">
                  <FormEmisora
                    emisora={en}
                    onGuardar={async (datos) => {
                      const r = await fetch(`/api/radio/emisoras/${encodeURIComponent(en.id)}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(datos),
                      });
                      const d = await r.json().catch(() => ({}));
                      if (!r.ok) throw new Error(d.error || "No se pudo guardar");
                      cargar();
                      return d.emisora;
                    }}
                  />
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
