"use client";

import { SignInButton } from "@clerk/nextjs";
import styles from "./Colon.module.scss";

// Nota + botón para quien aún no ha iniciado sesión y quiere subir contenido
export default function IniciarSesionAviso() {
  return (
    <div className={styles.iniciarSesion}>
      <p className={styles.iniciarSesionNota}>¿Quieres subir fotos/videos? Inicia sesión</p>
      <SignInButton mode="modal">
        <button type="button" className={styles.adminBoton}>
          Iniciar sesión
        </button>
      </SignInButton>
    </div>
  );
}
