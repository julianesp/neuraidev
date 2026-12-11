"use client";

import { useState } from "react";
import { Percent, Package, Gift } from "lucide-react";
import AdminOfertas from "@/components/AdminOfertas";
import Combos from "./Combos";
import DescuentoClientes from "./DescuentoClientes";

// Una sola página para todo lo que rebaja precios:
//  · productos → tabla `ofertas`: % sobre cada producto, tachado en catálogo.
//  · combos    → tabla `promociones`: % en el carrito al llevar el juego completo
//                (o N unidades de un producto).
//  · clientes  → 15 % de una compra para quien calificó (no se crea aquí: llega
//                al aprobar la calificación; esta pestaña es para avisarles).
const TABS = [
  { id: "productos", titulo: "Descuento en productos", icon: Percent },
  { id: "combos", titulo: "Combos", icon: Package },
  { id: "clientes", titulo: "Clientes 15%", icon: Gift },
];

export default function DescuentosTabs({ inicial }) {
  const [tab, setTab] = useState(TABS.some((t) => t.id === inicial) ? inicial : "productos");

  function cambiar(id) {
    setTab(id);
    const url = new URL(window.location.href);
    if (id === "productos") url.searchParams.delete("tab");
    else url.searchParams.set("tab", id);
    window.history.replaceState(null, "", url);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Descuentos y combos</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Todo lo que rebaja precios en la tienda. Los descuentos no se suman: el cliente recibe el mejor precio.
        </p>
      </div>

      <div role="tablist" className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-gray-700">
        {TABS.map(({ id, titulo, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => cambiar(id)}
            className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2 text-sm font-semibold ${
              tab === id
                ? "border-blue-600 text-blue-600 dark:text-blue-400"
                : "border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            }`}
          >
            <Icon size={16} />
            {titulo}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {tab === "productos" && <AdminOfertas />}
        {tab === "combos" && <Combos />}
        {tab === "clientes" && <DescuentoClientes />}
      </div>
    </div>
  );
}
