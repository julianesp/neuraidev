"use client";

import { useCallback, useEffect, useState } from "react";
import { Megaphone, Plus, Trash2, UserPlus, X } from "lucide-react";
import { PUEBLOS } from "@/lib/pueblos";
import ListaAvisos from "@/components/avisos/ListaAvisos";
import PublicarAviso from "@/components/avisos/PublicarAviso";

async function accion(body) {
  const r = await fetch("/api/avisos/entidades", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Error al guardar");
  return d;
}

export default function AvisosDashboard() {
  const [entidades, setEntidades] = useState(null);
  const [error, setError] = useState(null);
  const [nombre, setNombre] = useState("");
  const [pueblo, setPueblo] = useState("colon");
  const [correos, setCorreos] = useState({});
  const [recargar, setRecargar] = useState(0);

  const cargar = useCallback(() => {
    fetch("/api/avisos/entidades", { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || "Error al cargar");
        setEntidades(d.entidades || []);
        setError(null);
      })
      .catch((e) => {
        setEntidades([]);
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

  const campo =
    "rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-gray-900 dark:text-white";

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
        <Megaphone className="w-8 h-8 text-blue-600" />
        Avisos de entidades
      </h1>
      <p className="mt-2 text-gray-600 dark:text-gray-400">
        Crea una entidad (p. ej. el acueducto de Colón) y autoriza los correos que pueden publicar a su
        nombre. Al publicar, el aviso aparece al instante en la app, en /noticias y en la página del pueblo, y
        se envía una notificación push a todos.
      </p>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 p-3">{error}</p>
      )}

      {/* Nueva entidad */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ejecutar({ accion: "crear", nombre, pueblo }, () => setNombre(""));
        }}
        className="mt-6 flex flex-wrap gap-2 items-end bg-white dark:bg-gray-800 rounded-lg shadow p-4"
      >
        <label className="flex-1 min-w-56 text-sm text-gray-700 dark:text-gray-300">
          Nombre de la entidad
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej: Empresa de Servicios Públicos de Colón"
            className={`${campo} w-full mt-1`}
          />
        </label>
        <label className="text-sm text-gray-700 dark:text-gray-300">
          Pueblo
          <select value={pueblo} onChange={(e) => setPueblo(e.target.value)} className={`${campo} w-full mt-1`}>
            {PUEBLOS.map((p) => (
              <option key={p.slug} value={p.slug}>{p.nombre}</option>
            ))}
          </select>
        </label>
        <button type="submit" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white">
          <Plus className="w-4 h-4" /> Crear
        </button>
      </form>

      {/* Entidades y publicadores */}
      <div className="mt-6 space-y-4">
        {entidades === null ? (
          <p className="text-gray-500">Cargando…</p>
        ) : entidades.length === 0 && !error ? (
          <p className="text-gray-500">Aún no hay entidades.</p>
        ) : (
          entidades.map((en) => (
            <div key={en.id} className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold text-gray-900 dark:text-white">{en.nombre}</h2>
                  <p className="text-xs text-gray-500">
                    {PUEBLOS.find((p) => p.slug === en.pueblo)?.nombre || en.pueblo} · id: {en.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    confirm(`¿Eliminar «${en.nombre}», sus publicadores y TODOS sus avisos?`) &&
                    ejecutar({ accion: "eliminar", entidad_id: en.id })
                  }
                  className="text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded p-2"
                  aria-label="Eliminar entidad"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {en.publicadores.length === 0 && (
                  <span className="text-sm text-amber-700 dark:text-amber-400">
                    Sin publicadores: solo tú (admin) puedes publicar por ahora.
                  </span>
                )}
                {en.publicadores.map((email) => (
                  <span
                    key={email}
                    className="inline-flex items-center gap-1 rounded-full bg-gray-100 dark:bg-gray-700 px-3 py-1 text-sm text-gray-800 dark:text-gray-200"
                  >
                    {email}
                    <button
                      type="button"
                      aria-label={`Quitar ${email}`}
                      onClick={() => ejecutar({ accion: "quitar-publicador", entidad_id: en.id, email })}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  ejecutar({ accion: "agregar-publicador", entidad_id: en.id, email: correos[en.id] || "" }, () =>
                    setCorreos((c) => ({ ...c, [en.id]: "" }))
                  );
                }}
                className="mt-3 flex gap-2"
              >
                <input
                  type="email"
                  value={correos[en.id] || ""}
                  onChange={(e) => setCorreos((c) => ({ ...c, [en.id]: e.target.value }))}
                  placeholder="correo@empresa.gov.co"
                  className={`${campo} flex-1`}
                />
                <button type="submit" className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-blue-600 text-blue-600">
                  <UserPlus className="w-4 h-4" /> Autorizar
                </button>
              </form>
            </div>
          ))
        )}
      </div>

      {/* Publicar como admin (cualquier entidad) y ver lo publicado */}
      {entidades?.length > 0 && (
        <PublicarAviso
          key={entidades.map((e) => e.id).join(",")}
          entidades={entidades}
          onPublicado={() => setRecargar((n) => n + 1)}
        />
      )}
      <ListaAvisos
        titulo="Avisos publicados"
        limite={50}
        recargarKey={recargar}
        entidadesEditables={(entidades || []).map((e) => e.id)}
      />
    </div>
  );
}
