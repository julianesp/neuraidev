"use client";

import { useRef, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { isAdmin } from "@/lib/auth/roles";
import { API_APORTES, API_LUGARES, apiLugares, subirArchivosLugar, textoEstado } from "./subirMedia";
import styles from "./Colon.module.scss";

// Botones para subir la portada y la foto de perfil de un pueblo.
// Administrador: se aplican al instante. Habitantes con sesión: quedan como
// propuesta y solo cambian cuando el administrador las aprueba.
export default function ImagenesPueblo({ pueblo, onCambio }) {
  const { user, isSignedIn } = useUser();
  const admin = isAdmin(user);
  const bannerRef = useRef(null);
  const perfilRef = useRef(null);
  const [cola, setCola] = useState([]);
  const [mensaje, setMensaje] = useState("");
  const ocupado = cola.some((c) => c.estado === "subiendo" || c.estado === "procesando");

  if (!isSignedIn) return null;

  const subir = async (tipo, archivo) => {
    if (!archivo) return;
    setMensaje("");
    let nueva = null;
    const ok = await subirArchivosLugar(`${pueblo}--${tipo}`, [archivo], setCola, {
      api: admin ? API_LUGARES : API_APORTES,
      onMedia: (m) => (nueva = m),
    });
    if (ok === 0) return;
    if (admin && nueva?.id) {
      try {
        await apiLugares("PATCH", { accion: "imagen_pueblo", id: nueva.id });
        setMensaje(tipo === "banner" ? "Portada actualizada." : "Foto de perfil actualizada.");
        await onCambio?.();
      } catch (e) {
        setMensaje(e.message);
      }
    } else {
      setMensaje("¡Gracias! Tu propuesta quedó pendiente: cambiará cuando el administrador la apruebe.");
    }
  };

  const elegir = (tipo) => (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    subir(tipo, archivo);
  };

  return (
    <div className={styles.imagenesPueblo}>
      <div className={styles.adminAcciones}>
        <button type="button" className={styles.adminBotonSecundario} onClick={() => bannerRef.current?.click()} disabled={ocupado}>
          {admin ? "Subir portada" : "Proponer portada"}
        </button>
        <button type="button" className={styles.adminBotonSecundario} onClick={() => perfilRef.current?.click()} disabled={ocupado}>
          {admin ? "Subir foto de perfil" : "Proponer foto de perfil"}
        </button>
        <input ref={bannerRef} type="file" accept="image/*" hidden onChange={elegir("banner")} />
        <input ref={perfilRef} type="file" accept="image/*" hidden onChange={elegir("perfil")} />
      </div>
      {cola.length > 0 && ocupado && (
        <ul className={styles.adminCola}>
          {cola.map((c, i) => (
            <li key={i} className={c.estado === "error" ? styles.adminColaError : undefined}>
              <span className={styles.adminColaNombre}>{c.nombre}</span>
              <span>{textoEstado(c)}</span>
            </li>
          ))}
        </ul>
      )}
      {cola.some((c) => c.estado === "error") && !ocupado && (
        <p className={styles.adminError}>{cola.find((c) => c.estado === "error").error}</p>
      )}
      {mensaje && <p className={styles.aporteGracias} role="status">{mensaje}</p>}
    </div>
  );
}
