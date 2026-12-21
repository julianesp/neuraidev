import Link from "next/link";
import { Radio } from "lucide-react";
import ReproductorRadio from "@/components/radio/ReproductorRadio";
import { listarEmisorasPublicas } from "@/lib/radio";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Radio en vivo",
  description:
    "Escucha en vivo las emisoras del Valle de Sibundoy: Colón, Sibundoy, Santiago y San Francisco, Putumayo.",
  alternates: { canonical: "/radio" },
};

export default async function RadioPage() {
  let emisoras = [];
  try {
    emisoras = await listarEmisorasPublicas();
  } catch (e) {
    console.error("[/radio]", e?.message);
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pt-24 pb-12">
      <div className="max-w-5xl mx-auto px-4">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white inline-flex items-center gap-3">
            <Radio className="w-9 h-9 text-blue-600" aria-hidden="true" />
            Radio en vivo
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            Las emisoras del Valle de Sibundoy en un solo lugar. También en la app Neurai para Android.
          </p>
        </div>

        <div className="mt-8">
          <ReproductorRadio emisoras={emisoras} />
        </div>

        <div className="mt-4 rounded-xl bg-white dark:bg-gray-800 shadow p-5 text-center">
          <p className="font-semibold text-gray-900 dark:text-white">¿Tienes una emisora?</p>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Crea tu cuenta, pega el enlace de tu transmisión en vivo y tu emisora aparecerá aquí y en la app.
          </p>
          <Link
            href="/radio/mi-emisora"
            className="mt-3 inline-block px-5 py-2.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700"
          >
            Registrar mi emisora
          </Link>
        </div>
      </div>
    </div>
  );
}
