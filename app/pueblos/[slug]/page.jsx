"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import styles from "@/app/colon/Colon.module.scss";
import LugaresColon from "@/app/colon/LugaresColon";
import OtrosPueblos from "@/app/colon/OtrosPueblos";
import { pueblosPorSlug } from "@/lib/pueblos";

// Página de un pueblo del Alto Putumayo (Sibundoy, Santiago, San Francisco):
// sus lugares con fotos y vídeos. Los habitantes con sesión pueden compartir los
// suyos; se publican cuando el administrador los aprueba.
export default function PuebloPage() {
  const { slug } = useParams();
  const pueblo = pueblosPorSlug[slug];
  const [lugaresDb, setLugaresDb] = useState(undefined); // undefined = cargando
  const [media, setMedia] = useState([]);

  const cargar = useCallback(
    () =>
      fetch(`/api/colon?pueblo=${encodeURIComponent(slug)}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          setLugaresDb(Array.isArray(d.lugares) ? d.lugares : []);
          setMedia(Array.isArray(d.media) ? d.media : []);
        })
        .catch(() => setLugaresDb((l) => (l === undefined ? [] : l))),
    [slug]
  );

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (!pueblo) return null;

  return (
    <main className={styles.container}>
      <header className={styles.encabezadoPueblo}>
        <h1 className={styles.titulo}>{pueblo.nombre}, Putumayo</h1>
        <p className={styles.descripcion}>{pueblo.descripcion}</p>
      </header>

      <LugaresColon
        lugaresDb={lugaresDb}
        media={media}
        onCambio={cargar}
        pueblo={pueblo.slug}
        nombrePueblo={pueblo.nombre}
      />

      {lugaresDb !== undefined && lugaresDb.length === 0 && (
        <p className={styles.vacio}>
          Pronto verás aquí los lugares de {pueblo.nombre}. ¿Quieres aportar fotos o vídeos? Escríbenos por WhatsApp.
        </p>
      )}

      <OtrosPueblos actual={pueblo.slug} />
    </main>
  );
}
