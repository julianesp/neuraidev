"use client";

import { useState } from "react";
import { Send, ImagePlus, X } from "lucide-react";

const CATEGORIAS = [
  { id: "dano", nombre: "Daño / emergencia" },
  { id: "corte", nombre: "Corte programado" },
  { id: "restablecido", nombre: "Servicio restablecido" },
  { id: "aviso", nombre: "Aviso" },
];

/**
 * Formulario para que una entidad autorizada (p. ej. el acueducto) publique un
 * aviso. Solo se renderiza si `entidades` trae al menos una.
 */
export default function PublicarAviso({ entidades = [], onPublicado }) {
  const [entidadId, setEntidadId] = useState(entidades[0]?.id || "");
  const [categoria, setCategoria] = useState("dano");
  const [titulo, setTitulo] = useState("");
  const [contenido, setContenido] = useState("");
  const [urgente, setUrgente] = useState(false);
  const [imagen, setImagen] = useState(null);
  const [subiendo, setSubiendo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  if (entidades.length === 0) return null;

  const subirImagen = async (file) => {
    if (!file) return;
    setSubiendo(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const r = await fetch("/api/upload-image", { method: "POST", body: form });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "No se pudo subir la imagen");
      setImagen(d.url || d.imageUrl || d.data?.url || null);
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setSubiendo(false);
    }
  };

  const publicar = async (e) => {
    e.preventDefault();
    setMensaje(null);
    if (!titulo.trim() || !contenido.trim()) {
      setMensaje({ tipo: "error", texto: "Escribe un título y el detalle del aviso." });
      return;
    }
    setEnviando(true);
    try {
      const r = await fetch("/api/avisos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entidad_id: entidadId, categoria, titulo, contenido, urgente, imagen_url: imagen }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "No se pudo publicar");
      const n = d.notificaciones;
      setMensaje({
        tipo: "ok",
        texto: `Aviso publicado.${n ? ` Notificado a ${n.app} dispositivos y ${n.web} navegadores.` : ""}`,
      });
      setTitulo("");
      setContenido("");
      setUrgente(false);
      setImagen(null);
      onPublicado?.(d.aviso);
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setEnviando(false);
    }
  };

  const campo =
    "w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-gray-900 dark:text-white";

  return (
    <form
      onSubmit={publicar}
      className="w-full max-w-3xl mx-auto px-4 my-8"
    >
      <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/60 dark:bg-gray-800 p-5 space-y-4">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">Publicar un aviso</h2>

        {entidades.length > 1 ? (
          <label className="block text-sm text-gray-700 dark:text-gray-300">
            Publicar como
            <select value={entidadId} onChange={(e) => setEntidadId(e.target.value)} className={`${campo} mt-1`}>
              {entidades.map((en) => (
                <option key={en.id} value={en.id}>{en.nombre}</option>
              ))}
            </select>
          </label>
        ) : (
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Publicando como <strong>{entidades[0].nombre}</strong>
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {CATEGORIAS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoria(c.id)}
              className={`px-3 py-1.5 rounded-full text-sm border ${
                categoria === c.id
                  ? "bg-blue-600 border-blue-600 text-white"
                  : "border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300"
              }`}
            >
              {c.nombre}
            </button>
          ))}
        </div>

        <input
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          maxLength={140}
          placeholder="Título. Ej: Daño en la tubería principal del barrio Centro"
          className={campo}
        />
        <textarea
          value={contenido}
          onChange={(e) => setContenido(e.target.value)}
          maxLength={3000}
          rows={5}
          placeholder="Detalle: sectores afectados, hora estimada de reparación, recomendaciones…"
          className={campo}
        />

        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" checked={urgente} onChange={(e) => setUrgente(e.target.checked)} />
            Marcar como urgente
          </label>

          {imagen ? (
            <span className="inline-flex items-center gap-2 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imagen} alt="" className="h-10 w-10 rounded object-cover" />
              <button type="button" onClick={() => setImagen(null)} aria-label="Quitar imagen">
                <X className="w-4 h-4" />
              </button>
            </span>
          ) : (
            <label className="inline-flex items-center gap-2 text-sm text-blue-600 cursor-pointer">
              <ImagePlus className="w-4 h-4" aria-hidden="true" />
              {subiendo ? "Subiendo…" : "Agregar foto (opcional)"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={subiendo}
                onChange={(e) => subirImagen(e.target.files?.[0])}
              />
            </label>
          )}
        </div>

        {mensaje && (
          <p className={`text-sm ${mensaje.tipo === "ok" ? "text-green-700 dark:text-green-400" : "text-red-600"}`}>
            {mensaje.texto}
          </p>
        )}

        <button
          type="submit"
          disabled={enviando || subiendo}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-60"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          {enviando ? "Publicando…" : "Publicar y notificar"}
        </button>
      </div>
    </form>
  );
}
