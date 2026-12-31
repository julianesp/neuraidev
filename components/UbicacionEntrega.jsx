"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { ExternalLink, Loader2, MapPin, X } from "lucide-react";
import { coordenadasDeEnlace, enlaceGoogleMapsValido, urlGoogleMaps } from "@/lib/ubicacionPedido";

// El mapa es de OpenStreetMap (Leaflet): no necesita clave ni facturación.
// No se usa el de Google aquí: con la clave actual Google muestra "Esta página
// no puede cargar Google Maps correctamente" y el cliente no puede marcar nada.
// El enlace que se guarda sigue abriendo Google Maps. Solo se descarga cuando
// el cliente decide marcar su ubicación.
const SelectorUbicacion = dynamic(() => import("@/app/directorio/_components/SelectorLeaflet"), {
  ssr: false,
  loading: () => (
    <div className="flex h-72 items-center justify-center rounded-xl border border-gray-300 text-sm text-gray-500 dark:border-gray-700">
      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Cargando mapa…
    </div>
  ),
});

/** Saca el primer enlace de un texto compartido ("Mira esta ubicación: https://…"). */
function primerEnlace(texto) {
  const m = String(texto || "").match(/https:\/\/\S+/);
  return m ? m[0].replace(/[),.;]+$/, "") : "";
}

/**
 * Ubicación de entrega OPCIONAL para la compra: el cliente puede marcar el
 * punto en el mapa (o usar la ubicación de su celular) y/o pegar un enlace de
 * Google Maps. Nunca es obligatoria.
 *
 * value: { lat, lng, enlace } | null
 */
export default function UbicacionEntrega({ value, onChange }) {
  const [abierto, setAbierto] = useState(Boolean(value));
  const [textoEnlace, setTextoEnlace] = useState(value?.enlace || "");
  const [avisoEnlace, setAvisoEnlace] = useState("");

  const lat = value?.lat ?? null;
  const lng = value?.lng ?? null;
  const url = urlGoogleMaps(value);

  const actualizar = (cambios) => {
    const siguiente = { ...(value || {}), ...cambios };
    if (siguiente.lat == null || siguiente.lng == null) {
      delete siguiente.lat;
      delete siguiente.lng;
    }
    if (!siguiente.enlace) delete siguiente.enlace;
    onChange(Object.keys(siguiente).length ? siguiente : null);
  };

  const alMoverPin = ({ lat: la, lng: ln }) => {
    if (la == null || ln == null) actualizar({ lat: null, lng: null });
    else actualizar({ lat: Math.round(la * 1e6) / 1e6, lng: Math.round(ln * 1e6) / 1e6 });
  };

  const alPegarEnlace = (texto) => {
    setTextoEnlace(texto);
    setAvisoEnlace("");
    const candidato = primerEnlace(texto) || texto.trim();
    if (!candidato) {
      actualizar({ enlace: null });
      return;
    }
    const valido = enlaceGoogleMapsValido(candidato);
    if (!valido) {
      setAvisoEnlace("Pega un enlace de Google Maps (empieza por https://maps.app.goo.gl o https://www.google.com/maps).");
      actualizar({ enlace: null });
      return;
    }
    const coords = coordenadasDeEnlace(valido);
    actualizar({ enlace: valido, ...(coords && lat == null ? coords : {}) });
  };

  const quitarTodo = () => {
    setTextoEnlace("");
    setAvisoEnlace("");
    onChange(null);
    setAbierto(false);
  };

  return (
    <div className="rounded-lg border border-gray-300 p-3 dark:border-gray-600">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-medium text-gray-800 dark:text-gray-200">
            <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            Ubicación en el mapa <span className="font-normal text-gray-500 dark:text-gray-400">(opcional)</span>
          </p>
          <p className="mt-0.5 text-xs text-gray-600 dark:text-gray-400">
            Nos ayuda a llevar tu pedido justo a tu puerta.
          </p>
        </div>
        {value && (
          <button
            type="button"
            onClick={quitarTodo}
            className="inline-flex shrink-0 items-center gap-1 text-xs text-gray-600 hover:text-red-600 dark:text-gray-400"
          >
            <X className="h-3.5 w-3.5" /> Quitar
          </button>
        )}
      </div>

      {!abierto ? (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-blue-300 px-3 py-2.5 text-sm font-medium text-blue-700 hover:border-blue-500 hover:bg-blue-50 dark:border-blue-700 dark:text-blue-300 dark:hover:bg-blue-900/20"
        >
          <MapPin className="h-4 w-4" /> Agregar mi ubicación
        </button>
      ) : (
        <div className="mt-3 space-y-3">
          <SelectorUbicacion municipio="sibundoy" lugar="la entrega" lat={lat} lng={lng} onChange={alMoverPin} />

          <div>
            <label
              htmlFor="ubicacion-enlace-maps"
              className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              O pega el enlace de tu ubicación de Google Maps
            </label>
            <input
              id="ubicacion-enlace-maps"
              type="url"
              inputMode="url"
              value={textoEnlace}
              onChange={(e) => alPegarEnlace(e.target.value)}
              placeholder="https://maps.app.goo.gl/…"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
            />
            {avisoEnlace && <p className="mt-1 text-xs text-red-700 dark:text-red-400">{avisoEnlace}</p>}
          </div>

          {url && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline dark:text-blue-300"
            >
              <ExternalLink className="h-4 w-4" /> Ver mi ubicación en Google Maps
            </a>
          )}
        </div>
      )}
    </div>
  );
}
