"use client";

import { useState } from "react";
import { CheckCircle2, ImagePlus, Loader2, Radio, Save, X } from "lucide-react";
import { PUEBLOS } from "@/lib/pueblos";

const campo =
  "w-full mt-1 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-gray-900 dark:text-white";

/**
 * Formulario de una emisora (registro y edición).
 * Comprueba el enlace de la transmisión en el servidor antes de guardar.
 *
 * @param {{
 *   emisora?: object,               // si viene, edita (PATCH); si no, registra
 *   onGuardar: (datos) => Promise<object>, // recibe los campos y devuelve la emisora guardada
 *   textoBoton?: string,
 *   extra?: React.ReactNode,        // campos adicionales (p. ej. correo del operador en el admin)
 * }} props
 */
export default function FormEmisora({ emisora, onGuardar, textoBoton, extra }) {
  const [datos, setDatos] = useState({
    nombre: emisora?.nombre || "",
    pueblo: emisora?.pueblo || "sibundoy",
    frecuencia: emisora?.frecuencia || "",
    descripcion: emisora?.descripcion || "",
    logo_url: emisora?.logo_url || "",
    sitio_web: emisora?.sitio_web || "",
    stream_url: emisora?.stream_url || "",
  });
  const [subiendo, setSubiendo] = useState(false);
  const [probando, setProbando] = useState(false);
  const [prueba, setPrueba] = useState(null); // { ok, error, formato, https, url }
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  const cambiar = (k) => (e) => {
    setDatos((d) => ({ ...d, [k]: e.target.value }));
    if (k === "stream_url") setPrueba(null);
  };

  const subirLogo = async (file) => {
    if (!file) return;
    setSubiendo(true);
    setMensaje(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const r = await fetch("/api/upload-image", { method: "POST", body: form });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "No se pudo subir el logo");
      setDatos((x) => ({ ...x, logo_url: d.url || d.imageUrl || d.data?.url || "" }));
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setSubiendo(false);
    }
  };

  const probar = async () => {
    setProbando(true);
    setPrueba(null);
    try {
      const r = await fetch("/api/radio/verificar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: datos.stream_url }),
      });
      setPrueba(await r.json().catch(() => ({ ok: false, error: "No se pudo comprobar" })));
    } catch {
      setPrueba({ ok: false, error: "No se pudo comprobar el enlace" });
    } finally {
      setProbando(false);
    }
  };

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setMensaje(null);
    try {
      await onGuardar(datos);
      setMensaje({ tipo: "ok", texto: "Guardado" });
    } catch (err) {
      setMensaje({ tipo: "error", texto: err.message });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm text-gray-700 dark:text-gray-300">
          Nombre de la emisora
          <input value={datos.nombre} onChange={cambiar("nombre")} required maxLength={80} placeholder="Ej: Selecta FM" className={campo} />
        </label>
        <label className="text-sm text-gray-700 dark:text-gray-300">
          Municipio
          <select value={datos.pueblo} onChange={cambiar("pueblo")} className={campo}>
            {PUEBLOS.map((p) => (
              <option key={p.slug} value={p.slug}>{p.nombre}</option>
            ))}
          </select>
        </label>
        <label className="text-sm text-gray-700 dark:text-gray-300">
          Frecuencia (opcional)
          <input value={datos.frecuencia} onChange={cambiar("frecuencia")} maxLength={30} placeholder="Ej: 88.5 FM u Online" className={campo} />
        </label>
        <label className="text-sm text-gray-700 dark:text-gray-300">
          Sitio web o Facebook (opcional)
          <input value={datos.sitio_web} onChange={cambiar("sitio_web")} type="url" placeholder="https://…" className={campo} />
        </label>
      </div>

      <label className="block text-sm text-gray-700 dark:text-gray-300">
        Descripción (opcional)
        <textarea value={datos.descripcion} onChange={cambiar("descripcion")} maxLength={400} rows={2} placeholder="Música, noticias del Valle, programas en vivo…" className={campo} />
      </label>

      <div className="text-sm text-gray-700 dark:text-gray-300">
        Logo
        <div className="mt-1 flex items-center gap-3">
          {datos.logo_url ? (
            <span className="inline-flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={datos.logo_url} alt="" className="h-14 w-14 rounded-lg object-cover border dark:border-gray-700" />
              <button type="button" onClick={() => setDatos((d) => ({ ...d, logo_url: "" }))} aria-label="Quitar logo">
                <X className="w-4 h-4" />
              </button>
            </span>
          ) : (
            <span className="h-14 w-14 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
              <Radio className="w-6 h-6 text-gray-400" aria-hidden="true" />
            </span>
          )}
          <label className="inline-flex items-center gap-2 text-blue-600 cursor-pointer">
            <ImagePlus className="w-4 h-4" aria-hidden="true" />
            {subiendo ? "Subiendo…" : datos.logo_url ? "Cambiar logo" : "Subir logo"}
            <input type="file" accept="image/*" className="hidden" disabled={subiendo} onChange={(e) => subirLogo(e.target.files?.[0])} />
          </label>
        </div>
      </div>

      <div className="rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-blue-950/30 p-4">
        <label className="block text-sm font-medium text-gray-800 dark:text-gray-200">
          Enlace de tu transmisión en vivo
          <input
            value={datos.stream_url}
            onChange={cambiar("stream_url")}
            required
            maxLength={500}
            placeholder="https://stream.zeno.fm/… o http://tu-servidor:8000/stream"
            className={`${campo} font-mono text-sm`}
          />
        </label>
        <p className="mt-2 text-xs text-gray-600 dark:text-gray-400">
          Es el enlace directo del audio que te da tu proveedor (Zeno.fm, Shoutcast, Icecast, Radio.co, etc.), no
          la página web de la emisora. También sirven listas .pls, .m3u y .m3u8.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={probar}
            disabled={probando || !datos.stream_url.trim()}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-blue-600 text-blue-700 dark:text-blue-300 text-sm disabled:opacity-50"
          >
            {probando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Radio className="w-4 h-4" />}
            {probando ? "Comprobando…" : "Probar enlace"}
          </button>
          {prueba?.ok && (
            <span className="inline-flex items-center gap-1 text-sm text-green-700 dark:text-green-400">
              <CheckCircle2 className="w-4 h-4" /> Transmisión encontrada ({prueba.formato})
            </span>
          )}
        </div>
        {prueba?.ok && prueba.https && (
          <audio controls src={prueba.url} className="mt-3 w-full" preload="none">
            Tu navegador no reproduce este audio.
          </audio>
        )}
        {prueba?.ok && !prueba.https && (
          <p className="mt-2 text-xs text-gray-600 dark:text-gray-400">
            Tu enlace es http. Neurai lo reproducirá a través de su servidor seguro una vez la emisora esté al aire.
          </p>
        )}
        {prueba && !prueba.ok && <p className="mt-2 text-sm text-red-600">{prueba.error}</p>}
      </div>

      {extra}

      {mensaje && (
        <p className={`text-sm ${mensaje.tipo === "ok" ? "text-green-700 dark:text-green-400" : "text-red-600"}`}>{mensaje.texto}</p>
      )}

      <button
        type="submit"
        disabled={guardando || subiendo}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-60"
      >
        {guardando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        {guardando ? "Comprobando la transmisión…" : textoBoton || (emisora ? "Guardar cambios" : "Registrar emisora")}
      </button>
    </form>
  );
}
