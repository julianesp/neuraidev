import { redirect } from "next/navigation";

// Unificada en /dashboard/ofertas (pestaña "Combos")
export default function PromocionesRedirect() {
  redirect("/dashboard/ofertas?tab=combos");
}
