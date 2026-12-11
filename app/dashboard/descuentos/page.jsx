import { redirect } from "next/navigation";

// Unificada en /dashboard/ofertas (pestaña "Clientes 15%")
export default function DescuentosRedirect() {
  redirect("/dashboard/ofertas?tab=clientes");
}
