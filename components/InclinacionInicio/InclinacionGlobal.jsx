"use client";

import { usePathname } from "next/navigation";
import InclinacionInicio from "./InclinacionInicio";

// Recorrer la tienda inclinando el celular: en todo el ecommerce (inicio,
// catálogo, productos, carrito, perfil…), pero no en el panel de
// administración ni en las páginas de inicio de sesión.
const EXCLUIDAS = ["/dashboard", "/admin", "/sign-in", "/sign-up", "/fastfoods", "/selecta"];

export default function InclinacionGlobal() {
  const pathname = usePathname() || "/";
  if (EXCLUIDAS.some((r) => pathname === r || pathname.startsWith(`${r}/`))) return null;
  return <InclinacionInicio />;
}
