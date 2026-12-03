import React from "react";
import ProductSearch from "@/components/ProductSearch/ProductSearch";
import CategoryCard from "@/components/CategoryCard";
import CategoryProductGrid from "@/components/CategoryProductGrid";
import { getSupabaseClient } from "@/lib/db";
import { obtenerCampanasVigentes } from "@/lib/ofertas-server";
import { obtenerPromocionesVigentes } from "@/lib/promociones-server";
import { aplicarPrecioVigente } from "@/lib/precios";
import { getCategoriesWithStock, shouldShowCategory } from "@/utils/categoriesWithStock";

export const metadata = {
  title: "Accesorios y Productos | Tienda Online Neurai.dev",
  description:
    "Explora nuestra amplia selección de accesorios para celulares, computadoras y productos generales. Envíos a toda Colombia.",
  keywords:
    "accesorios celulares, accesorios computadoras, productos generales, gadgets tecnológicos",
  openGraph: {
    title: "Accesorios y Productos | Tienda Online Neurai.dev",
    description:
      "Explora nuestra amplia selección de accesorios para celulares, computadoras y productos generales.",
    url: "https://neurai.dev/accesorios",
    type: "website",
    images: [
      {
        url: "https://media.neurai.dev/logo.png",
        width: 1200,
        height: 630,
        alt: "Neurai.dev - Accesorios",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Accesorios y Productos | Neurai.dev",
    description:
      "Explora nuestra amplia selección de accesorios para celulares, computadoras y productos generales.",
  },
  alternates: {
    canonical: "/accesorios",
  },
};
import {
  Smartphone,
  Monitor,
  Package,
  Star,
} from "lucide-react";

const categorias = [
  {
    id: "celulares",
    nombre: "Accesorios para Celulares",
    descripcion: "Cables, cargadores, fundas y más para tu smartphone",
    ruta: "/accesorios/celulares",
    icono: <Smartphone className="w-8 h-8" />,
    color: "bg-blue-500",
  },
  {
    id: "computadoras",
    nombre: "Accesorios para Computadoras",
    descripcion: "Teclados, mouse, cables y componentes para PC",
    ruta: "/accesorios/computadoras",
    icono: <Monitor className="w-8 h-8" />,
    color: "bg-green-500",
  },
  {
    id: "generales",
    nombre: "Accesorios Generales",
    descripcion: "Variedad de productos para diferentes necesidades",
    ruta: "/accesorios/generales",
    icono: <Package className="w-8 h-8" />,
    color: "bg-gray-500",
  },
  {
    id: "destacados",
    nombre: "Productos Destacados",
    descripcion: "Los mejores productos seleccionados especialmente",
    ruta: "/accesorios/destacados",
    icono: <Star className="w-8 h-8" />,
    color: "bg-yellow-500",
  },
];

// Envío gratis a TODA Colombia desde esta compra (en el Alto Putumayo se aplica
// con montos menores). El filtro «Envío gratis» solo lista productos que por sí
// solos ya llegan a este monto; los de menos se suman al carrito.
const ENVIO_GRATIS_NACIONAL = 200000;

async function loadFilteredProducts({ filters, min, max }) {
  try {
    const supabase = getSupabaseClient();
    let query = supabase.from("products").select("*").order("created_at", { ascending: false });

    const hasDescuento = filters.includes("descuento");
    const hasDestacado = filters.includes("destacado");
    const hasEnvioGratis = filters.includes("envio-gratis");

    // Siempre filtrar productos disponibles
    query = query.eq("disponible", true);
    if (hasDestacado) {
      query = query.eq("destacado", true);
    }
    if (min !== null && max !== null && max !== Infinity) {
      query = query.gte("precio", min).lte("precio", max);
    } else if (min !== null && max === Infinity) {
      query = query.gte("precio", min);
    }

    const [{ data, error }, campanas, promociones] = await Promise.all([
      query,
      obtenerCampanasVigentes(),
      hasDescuento ? obtenerPromocionesVigentes() : [],
    ]);
    if (error) throw error;

    // Productos que participan en alguna promoción vigente (combos, 2x1, % por cantidad)
    const enPromocion = new Set(
      promociones.flatMap((promo) => (promo.productos_ids || []).map(String)),
    );

    const productos = (data || [])
      // Los servicios técnicos se venden en combo, no en el catálogo
      .filter((p) => p.categoria !== "servicios")
      .map((p) => ({
        ...aplicarPrecioVigente({ ...p, precio: parseFloat(p.precio) }, campanas),
        imagenPrincipal: p.imagen_principal,
        cantidad: p.stock || 0,
        disponible: p.disponible && p.stock > 0,
      }));

    // "descuento" = oferta, precio de lanzamiento, campaña o promoción vigente
    // "envio-gratis" = precio vigente desde $200.000 (gratis a toda Colombia)
    return productos.filter(
      (p) =>
        (!hasDescuento || p.ofertaTipo || enPromocion.has(String(p.id))) &&
        (!hasEnvioGratis || p.precio >= ENVIO_GRATIS_NACIONAL),
    );
  } catch (e) {
    console.error("[loadFilteredProducts]", e);
    return [];
  }
}

export const dynamic = "force-dynamic";

export default async function AccesoriosPage({ searchParams }) {
  const params = await searchParams;
  const filterParam = params?.filter;
  const minParam = params?.min;
  const maxParam = params?.max;

  const hasFilters = filterParam || minParam || maxParam;

  if (hasFilters) {
    const filters = Array.isArray(filterParam)
      ? filterParam
      : filterParam
      ? [filterParam]
      : [];
    const min = minParam !== undefined ? parseFloat(minParam) : null;
    const max = maxParam !== undefined ? (maxParam === "Infinity" ? Infinity : parseFloat(maxParam)) : null;

    const productos = await loadFilteredProducts({ filters, min, max });

    const filterLabels = {
      disponibilidad: "Solo disponibles",
      "envio-gratis": "Envío gratis a toda Colombia (desde $200.000)",
      descuento: "Con descuento",
      destacado: "Destacados",
    };
    const activeFilterNames = filters.map((f) => filterLabels[f] || f).join(", ");
    const priceLabel = min !== null && max !== null
      ? max === Infinity
        ? ` · Más de $${min.toLocaleString("es-CO")}`
        : ` · $${min.toLocaleString("es-CO")} - $${max.toLocaleString("es-CO")}`
      : "";
    const categoryName = (activeFilterNames || "Filtros aplicados") + priceLabel;

    return (
      <div data-pagina className="min-h-screen py-14 bg-gray-50 dark:bg-gray-900">
        <div className="max-w-7xl mx-auto px-4">
          <CategoryProductGrid
            productos={productos}
            categorySlug="accesorios"
            categoryName={categoryName}
          />
        </div>
      </div>
    );
  }

  // Ocultar categorías controladas por stock que no tengan existencias
  const categoriasConStock = await getCategoriesWithStock();
  const categoriasVisibles = categorias.filter((c) =>
    shouldShowCategory(c.id, categoriasConStock),
  );

  return (
    <div data-pagina className="min-h-screen py-14">
      <div className="max-w-7xl mx-auto px-4">
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-4">
            Todos los Accesorios
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
            Explora nuestra amplia selección de accesorios organizados por
            categorías. Encuentra exactamente lo que buscas para tus
            dispositivos y necesidades.
          </p>
        </div>

        {/* Buscador de productos */}
        <div className="mb-12 max-w-3xl mx-auto">
          <ProductSearch />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categoriasVisibles.map((categoria) => (
            <CategoryCard key={categoria.id} categoria={categoria} />
          ))}
        </div>

        {/* <div className="mt-16 bg-gradient-to-r from-primary/10 to-secondary/10 dark:from-primary/20 dark:to-secondary/20 rounded-2xl p-8 text-center">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
            ¿No encuentras lo que buscas?
          </h2>
          <p className="text-gray-600 dark:text-gray-300 mb-6">
            Contáctanos y te ayudaremos a encontrar el accesorio perfecto para
            ti
          </p>
          <Link
            href="https://wa.me/573174503604"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center bg-green-500 text-white px-6 py-3 rounded-lg font-medium hover:bg-green-600 transition-colors"
          >
            <svg
              className="w-5 h-5 mr-2"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.890-5.335 11.893-11.893A11.821 11.821 0 0020.885 3.488z" />
            </svg>
            Contactar por WhatsApp
          </Link>
        </div> */}
      </div>
    </div>
  );
}
