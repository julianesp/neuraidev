import Link from "next/link";
import { PUEBLOS } from "@/lib/pueblos";
import styles from "./Colon.module.scss";

// Enlaces a los pueblos del Alto Putumayo (excepto el actual)
export default function OtrosPueblos({ actual }) {
  const otros = PUEBLOS.filter((p) => p.slug !== actual);
  return (
    <nav className={styles.otrosPueblos} aria-label="Otros pueblos del Alto Putumayo">
      <h2 className={styles.eventosTitulo}>Otros pueblos del Alto Putumayo</h2>
      <p className={styles.otrosPueblosNota}>
        Cada pueblo tiene sus lugares, fotos y vídeos. Si eres de ahí, puedes compartir los tuyos.
      </p>
      <ul className={styles.otrosPueblosLista}>
        {otros.map((p) => (
          <li key={p.slug}>
            <Link href={p.ruta} className={styles.otroPueblo}>
              {p.nombre}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
