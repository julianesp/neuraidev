import Link from "next/link";
import CategoryProductGrid from "@/components/CategoryProductGrid";
import { loadCategoryProducts } from "@/utils/loadCategoryProducts";

export const metadata = {
  title: "Productos: celulares, computadoras y más | neurai.dev",
  description:
    "Elige una categoría y mira solo esos productos: accesorios para celulares, computadoras y productos generales de neurai.dev.",
  alternates: { canonical: "/productos" },
};

// Forzar renderizado dinámico (lee la base de datos y el parámetro ?categoria=)
export const dynamic = "force-dynamic";

const CATEGORIAS = [
  { slug: "celulares", nombre: "Celulares" },
  { slug: "computadoras", nombre: "Computadoras" },
  { slug: "generales", nombre: "Generales" },
];

// Página de productos con botones de categoría juntos arriba: «Todos» y una
// categoría por botón. Al elegir una (?categoria=celulares) solo se muestran
// sus productos.
export default async function ProductosPage({ searchParams }) {
  const params = await searchParams;
  const pedida = Array.isArray(params?.categoria) ? params.categoria[0] : params?.categoria;
  const activa = CATEGORIAS.some((c) => c.slug === pedida) ? pedida : null;

  const porCategoria = await Promise.all(CATEGORIAS.map((c) => loadCategoryProducts(c.slug)));
  const conteo = Object.fromEntries(CATEGORIAS.map((c, i) => [c.slug, porCategoria[i].length]));
  const total = porCategoria.reduce((s, l) => s + l.length, 0);

  const productos = activa
    ? porCategoria[CATEGORIAS.findIndex((c) => c.slug === activa)]
    : porCategoria
        .flat()
        .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));

  const botones = [{ slug: null, nombre: "Todos", n: total }, ...CATEGORIAS.map((c) => ({ ...c, n: conteo[c.slug] }))];

  return (
    <div data-pagina className="min-h-screen bg-gray-50 py-14 dark:bg-gray-900">
      <div className="mx-auto max-w-7xl px-4">
        <h1 className="mb-6 text-center text-3xl font-bold text-gray-900 dark:text-white md:text-4xl">
          Productos
        </h1>

        {/* Botones de categoría, juntos en la parte de arriba */}
        <nav aria-label="Categorías de productos" className="mb-8 flex flex-wrap justify-center gap-2 sm:gap-3">
          {botones.map((b) => {
            const seleccionado = (b.slug || null) === activa;
            return (
              <Link
                key={b.slug || "todos"}
                href={b.slug ? `/productos?categoria=${b.slug}` : "/productos"}
                aria-current={seleccionado ? "page" : undefined}
                className={`rounded-full border-2 px-5 py-2 text-sm font-semibold transition-colors sm:text-base ${
                  seleccionado
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-blue-600 bg-white text-blue-600 hover:bg-blue-50 dark:bg-gray-800 dark:text-blue-300 dark:hover:bg-gray-700"
                }`}
              >
                {b.nombre} <span className="opacity-80">({b.n})</span>
              </Link>
            );
          })}
        </nav>

        <CategoryProductGrid
          productos={productos}
          categorySlug={activa || "accesorios"}
          categoryName={activa ? CATEGORIAS.find((c) => c.slug === activa).nombre : "Todos los productos"}
        />
      </div>
    </div>
  );
}
