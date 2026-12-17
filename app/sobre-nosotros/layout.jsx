export const metadata = {
  title: "Sobre Nosotros",
  description: "Conoce la historia de Neurai.dev, tu tienda de tecnología y servicios profesionales en Colombia. Más de 6 años ofreciendo productos de calidad y servicios excepcionales.",
  alternates: { canonical: "/sobre-nosotros" },
  keywords: "sobre neurai.dev, quiénes somos, tienda tecnología Colombia, servicios profesionales, historia empresa",
  openGraph: {
    title: "Sobre Nosotros - Neurai.dev",
    description: "Conoce nuestra historia, valores y el equipo detrás de Neurai.dev",
    type: "website",
    siteName: "neurai.dev",
    url: "https://neurai.dev/sobre-nosotros",
    locale: "es_CO",
    images: [
      {
        url: "/og-neurai.png",
        width: 1200,
        height: 630,
        alt: "Neurai.dev - Sobre Nosotros",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sobre Nosotros - Neurai.dev",
    description: "Conoce nuestra historia, valores y el equipo detrás de Neurai.dev",
    images: ["/og-neurai.png"],
    creator: "@neuraidev",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function Layout({ children }) {
  return children;
}
