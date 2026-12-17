"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import ListaAvisos from "@/components/avisos/ListaAvisos";
import PublicarAviso from "@/components/avisos/PublicarAviso";

export default function NoticiasPage() {
  const { isSignedIn } = useUser();
  const [entidades, setEntidades] = useState([]);
  const [recargar, setRecargar] = useState(0);

  // Si el usuario es publicador autorizado (p. ej. el acueducto), ve el formulario.
  useEffect(() => {
    if (!isSignedIn) {
      setEntidades([]);
      return;
    }
    fetch("/api/avisos/mis-entidades", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setEntidades(Array.isArray(d.entidades) ? d.entidades : []))
      .catch(() => setEntidades([]));
  }, [isSignedIn]);

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900 pt-24 pb-12">
      <div className="text-center px-4">
        <h1 className="text-4xl font-bold text-gray-900 dark:text-white">Noticias y avisos</h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          Reportes de daños, cortes de servicio y avisos de las entidades del Valle de Sibundoy.
        </p>
      </div>

      <PublicarAviso
        key={entidades.map((e) => e.id).join(",")}
        entidades={entidades}
        onPublicado={() => setRecargar((n) => n + 1)}
      />

      <ListaAvisos
        titulo="Últimos avisos"
        recargarKey={recargar}
        entidadesEditables={entidades.map((e) => e.id)}
      />

      <p className="text-center text-gray-600 dark:text-gray-400 mt-10 px-4">
        ¿Buscas artículos de tecnología?{" "}
        <Link href="/Blog" className="text-blue-600 hover:underline">
          Visita nuestro blog →
        </Link>
      </p>
    </div>
  );
}
