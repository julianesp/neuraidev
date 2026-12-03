"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import styles from "@/app/colon/Colon.module.scss";
import LugaresColon from "@/app/colon/LugaresColon";
import ImagenesPueblo from "@/app/colon/ImagenesPueblo";
import SubirAlPueblo from "@/app/colon/SubirAlPueblo";
import OtrosPueblos from "@/app/colon/OtrosPueblos";
import { pueblosPorSlug } from "@/lib/pueblos";

// Página de un pueblo del Alto Putumayo (Sibundoy, Santiago, San Francisco), con
// el mismo diseño de /colon: portada, foto de perfil y galería de lugares. Los
// habitantes con sesión pueden subir contenido; se publica cuando el
// administrador lo aprueba (el administrador sube directamente).
export default function PuebloPage() {
  const { slug } = useParams();
  const pueblo = pueblosPorSlug[slug];
  const [config, setConfig] = useState(null);
  const [lugaresDb, setLugaresDb] = useState(undefined); // undefined = cargando
  const [media, setMedia] = useState([]);

  const cargar = useCallback(
    () =>
      fetch(`/api/colon?pueblo=${encodeURIComponent(slug)}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          setConfig(d.config || null);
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
      {/* Portada + foto de perfil */}
      <div className={styles.header}>
        <div className={styles.banner}>
          {config?.banner_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={config.banner_url} alt="" />
          )}
        </div>

        <div className={styles.perfilWrap}>
          <div className={styles.perfil}>
            {config?.perfil_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={config.perfil_url} alt={pueblo.nombre} />
            ) : (
              <div className={styles.perfilPlaceholder}>🏞️</div>
            )}
          </div>
          <h1 className={styles.titulo}>{config?.titulo || `${pueblo.nombre}, Putumayo`}</h1>
          <p className={styles.descripcion}>{config?.descripcion || pueblo.descripcion}</p>
          <ImagenesPueblo pueblo={pueblo.slug} onCambio={cargar} />
        </div>
      </div>

      {/* Botones para subir imágenes y vídeos del pueblo */}
      <SubirAlPueblo pueblo={pueblo.slug} nombrePueblo={pueblo.nombre} onCambio={cargar} />

      <LugaresColon
        lugaresDb={lugaresDb}
        media={media}
        onCambio={cargar}
        pueblo={pueblo.slug}
        nombrePueblo={pueblo.nombre}
      />

      <OtrosPueblos actual={pueblo.slug} />
    </main>
  );
}
