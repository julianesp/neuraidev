"use client";

import { useState } from "react";
import { MapPin } from "lucide-react";

// Google Maps solo se carga cuando la persona pulsa «Ver mapa»: evita ~600 KB de
// JS, cookies de terceros y trabajo del hilo principal al entrar al sitio.
export default function MapaBajoDemanda({ lat, lng, titulo = "Ubicación", alto = 380, zoom = 17 }) {
  const [activo, setActivo] = useState(false);
  const src = `https://www.google.com/maps?q=${lat},${lng}&z=${zoom}&output=embed`;

  if (activo) {
    return (
      <iframe
        src={src}
        width="100%"
        height={alto}
        style={{ border: 0 }}
        allowFullScreen
        referrerPolicy="no-referrer-when-downgrade"
        title={titulo}
      />
    );
  }

  return (
    <div
      className="flex flex-col items-center justify-center gap-3 bg-blue-50 px-6 text-center dark:bg-gray-900"
      style={{ height: alto }}
    >
      <MapPin className="h-10 w-10 text-blue-600" aria-hidden="true" />
      <p className="font-semibold text-gray-900 dark:text-white">{titulo}</p>
      <button
        type="button"
        onClick={() => setActivo(true)}
        className="rounded-lg bg-blue-600 px-5 py-2 font-semibold text-white hover:bg-blue-700"
      >
        Ver mapa
      </button>
      <a
        href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm font-medium text-blue-700 underline dark:text-blue-300"
      >
        Cómo llegar (se abre en una pestaña nueva)
      </a>
    </div>
  );
}
