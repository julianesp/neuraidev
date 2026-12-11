import DescuentosTabs from "./_components/DescuentosTabs";

export const metadata = {
  title: "Descuentos y combos | Dashboard",
  description: "Descuentos en productos, combos y descuento para clientes",
};

// La autenticación ya está manejada por el layout del dashboard (AdminGuard)
export default async function DashboardDescuentosPage({ searchParams }) {
  const { tab } = (await searchParams) || {};
  return <DescuentosTabs inicial={tab} />;
}
