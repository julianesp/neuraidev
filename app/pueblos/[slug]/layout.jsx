import { notFound, redirect } from "next/navigation";
import { pueblosPorSlug } from "@/lib/pueblos";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const p = pueblosPorSlug[slug];
  if (!p) return {};
  return {
    title: `${p.nombre}, Putumayo: lugares, fotos y vídeos | neurai.dev`,
    description: p.descripcion,
    alternates: { canonical: `/pueblos/${slug}` },
  };
}

export default async function PuebloLayout({ children, params }) {
  const { slug } = await params;
  if (slug === "colon") redirect("/colon");
  if (!pueblosPorSlug[slug]) notFound();
  return children;
}
