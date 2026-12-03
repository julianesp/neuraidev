import Link from "next/link";
import { PUEBLOS } from "@/lib/pueblos";
import styles from "@/app/colon/Colon.module.scss";

export const metadata = {
  title: "Pueblos del Alto Putumayo: Colón, Sibundoy, Santiago y San Francisco | neurai.dev",
  description:
    "Conoce los pueblos del Alto Putumayo: lugares, fotos y vídeos de Colón, Sibundoy, Santiago y San Francisco, compartidos por su gente.",
  alternates: { canonical: "/pueblos" },
};

export default function PueblosPage() {
  return (
    <div data-pagina className={styles.container}>
      <header className={styles.encabezadoPueblo}>
        <h1 className={styles.titulo}>Pueblos del Alto Putumayo</h1>
        <p className={styles.descripcion}>
          Lugares, fotos y vídeos de cada pueblo del Valle de Sibundoy. Si eres de ahí, inicia sesión y comparte los tuyos.
        </p>
      </header>
      <ul className={styles.otrosPueblosLista} style={{ marginTop: 32, paddingBottom: 60 }}>
        {PUEBLOS.map((p) => (
          <li key={p.slug}>
            <Link href={p.ruta} className={styles.otroPueblo}>
              {p.nombre}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
