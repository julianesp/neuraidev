"use client";

import { useRef, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { isAdmin } from "@/lib/auth/roles";
import IniciarSesionAviso from "./IniciarSesionAviso";
import { API_APORTES, API_LUGARES, subirArchivosLugar, textoEstado } from "./subirMedia";
import styles from "./Colon.module.scss";

// Botones para subir imágenes y vídeos del pueblo (galería «Fotos de <pueblo>»).
// Administrador: se publican al instante. Habitantes con sesión: quedan por
// aprobar. Sin sesión: nota para iniciar sesión.
export default function SubirAlPueblo({ pueblo, nombrePueblo, onCambio }) {
  const { user, isSignedIn } = useUser();
  const admin = isAdmin(user);
  const inputRef = useRef(null);
  const [cola, setCola] = useState([]);
  const [enviados, setEnviados] = useState(0);
  const ocupado = cola.some((c) => c.estado === "subiendo" || c.estado === "procesando");

  const elegir = async (e) => {
    const archivos = [...(e.target.files || [])];
    e.target.value = "";
    if (archivos.length === 0) return;
    const ok = await subirArchivosLugar(`${pueblo}--pueblo`, archivos, setCola, {
      api: admin ? API_LUGARES : API_APORTES,
    });
    if (ok > 0) {
      if (admin) await onCambio?.();
      else setEnviados((n) => n + ok);
    }
  };

  return (
    <section className={styles.subirPueblo} aria-labelledby="subir-pueblo-titulo">
      <h2 id="subir-pueblo-titulo" className={styles.eventosTitulo}>
        Fotos y vídeos de {nombrePueblo}
      </h2>
      <p className={styles.otrosPueblosNota}>
        {admin
          ? "Se publican al instante."
          : `Comparte imágenes de ${nombrePueblo}. Se publican cuando el administrador las revisa y aprueba.`}
      </p>

      {!isSignedIn ? (
        <IniciarSesionAviso />
      ) : (
        <>
          <div className={styles.subirPuebloAcciones}>
            <button type="button" className={styles.adminBoton} onClick={() => inputRef.current?.click()} disabled={ocupado}>
              {ocupado ? "Enviando…" : "Subir fotos o vídeos"}
            </button>
            <input ref={inputRef} type="file" accept="image/*,video/*" multiple hidden onChange={elegir} />
          </div>
          {enviados > 0 && !ocupado && (
            <p className={styles.aporteGracias} role="status">
              ¡Gracias! Recibimos {enviados === 1 ? "tu aporte" : `tus ${enviados} aportes`}; se verán cuando el administrador los apruebe.
            </p>
          )}
          {cola.length > 0 && (
            <ul className={styles.adminCola}>
              {cola.map((c, i) => (
                <li key={i} className={c.estado === "error" ? styles.adminColaError : undefined}>
                  <span className={styles.adminColaNombre}>{c.nombre}</span>
                  <span>{c.estado === "listo" && !admin ? "Enviado: pendiente de aprobación" : textoEstado(c)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
