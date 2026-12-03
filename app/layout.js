import React from "react";
import NavBar from "@/components/NavBar/page";
import ConditionalFooter from "@/components/ConditionalFooter";
import SplashScreen from "../components/SplashScreen";
import IntroLogo from "../components/IntroLogo/IntroLogo";
import { INTRO_LOGO_SCRIPT } from "../components/IntroLogo/introScript";
import StructuredData from "@/components/StructuredData";
import FAQSchema from "@/components/FAQSchema";
import AOSInit from "@/components/AOSInit";
import { Press_Start_2P } from "next/font/google";
import "./globals.css";
import "../styles/sweetalert2-custom.css";
import "../styles/minecraft-theme.css";
// import "@/styles/darkMode.scss";
// import "../styles/components/pages/darkMode.scss";
import styles from "../styles/components/Layout.module.scss";
import { ThemeProvider } from "next-themes";
import { TEMA_INIT_SCRIPT } from "@/lib/tema";
import { A11Y_INIT_SCRIPT } from "@/lib/a11y";
import { TemaPorHora } from "@/app/_components/ThemeSwitcher";
import Script from "next/script";
// import NotificationManager from "../components/NotificationManager";

import { ToastProvider } from "@/contexts/ToastContext";
import { ToastContainer } from "@/components/Toast";
import { ClerkProvider } from "@clerk/nextjs";
import { esES } from "@clerk/localizations/es-ES";
import AIChat from "@/components/AIChat/AIChat";
import ChatSoporte from "@/components/ChatSoporte/ChatSoporte";
import { CartProvider } from "@/context/CartContext";
import ShoppingCart from "@/components/ShoppingCart/page";
import AnnouncementsProvider from "@/components/AnnouncementsProvider";
import AccessibilityPanel from "@/components/AccessibilityPanel";
import { MinecraftThemeProvider } from "@/contexts/MinecraftThemeContext";
import MinecraftThemeFloatingButton from "@/components/MinecraftThemeFloatingButton";
import { Analytics } from "@vercel/analytics/next";
import VisitasTracker from "@/components/VisitasTracker";
import LoginTracker from "@/components/LoginTracker/LoginTracker";
import { SpeedInsights } from "@vercel/speed-insights/next"
import Nevada from "@/app/_components/temporadas/Nevada";
import { clerkAppearance, clerkSocialCss } from "@/lib/clerkAppearance";
import CookieConsent from "@/app/_components/CookieConsent";
import NotificacionesModal from "@/app/_components/NotificacionesModal";
import AvisoDescuento from "@/app/_components/AvisoDescuento";

const pressStart2P = Press_Start_2P({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-press-start",
  display: "swap",
});

export const metadata = {
  metadataBase: new URL("https://neurai.dev"),
  title: {
    default:
      "Tienda Online de Tecnología y Servicios Profesionales",
    template: "%s | neurai.dev",
  },
  description:
    "Accesorios para celulares y computadoras. Servicios de desarrollo web y soporte técnico en sistemas.",
  authors: [{ name: "neurai.dev" }],
  creator: "neurai.dev",
  publisher: "neurai.dev",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    other: [
      {
        url: "/android-chrome-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        url: "/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        url: "/web-app-manifest-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        url: "/web-app-manifest-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "neurai.dev",
  },
  openGraph: {
    title: "Tienda Online de Tecnología y Servicios Profesionales",
    description:
      "Accesorios para celulares y computadoras. Servicios de desarrollo web y soporte técnico en sistemas.",
    siteName: "neurai.dev",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Tienda Online de Tecnología y Servicios Profesionales | neurai.dev",
        type: "image/png",
      },
    ],
    locale: "es_CO",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Tienda Online de Tecnología y Servicios Profesionales",
    description:
      "Accesorios para celulares y computadoras. Servicios de desarrollo web y soporte técnico en sistemas.",
    images: ["/og-image.png"],
    creator: "@neuraidev",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  other: {
    "apple-mobile-web-app-title": "neurai.dev",
    "apple-mobile-web-app-capable": "yes",
    "apple-mobile-web-app-status-bar-style": "default",
    "twitter:domain": "neurai.dev",
    "geo.region": "CO-PUT",
    "geo.placename": "Colón, Putumayo",
    "geo.position": "1.189785;-76.970495",
    ICBM: "1.189785, -76.970495",
  },
};

export const viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }) {
  return (
    <React.Fragment>
      <html
        lang="es"
        suppressHydrationWarning
        className={pressStart2P.variable}
      >
        <head>
          {/* Tema claro/oscuro según la hora o el modo fijado (lib/tema.js),
              antes de pintar para que no parpadee */}
          <script dangerouslySetInnerHTML={{ __html: TEMA_INIT_SCRIPT }} />
          {/* Ayudas de accesibilidad guardadas (letra, contraste…) antes de pintar */}
          <script dangerouslySetInnerHTML={{ __html: A11Y_INIT_SCRIPT }} />
          {/* Intro del logo: solo la primera carga de la sesión */}
          <script dangerouslySetInnerHTML={{ __html: INTRO_LOGO_SCRIPT }} />
          <link
            rel="icon"
            type="image/png"
            href="/favicon-96x96.png"
            sizes="96x96"
          />
          <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
          <link rel="shortcut icon" href="/favicon.ico" />
          <link
            rel="apple-touch-icon"
            sizes="180x180"
            href="/apple-touch-icon.png"
          />
          <link rel="manifest" href="/manifest.json" />
          <meta name="apple-mobile-web-app-title" content="neurai.dev" />

          {/* Consentimiento de cookies (Google Consent Mode v2): todo denegado
              hasta que el visitante decide en el banner (app/_components/CookieConsent).
              Si ya decidió antes, la cookie neurai_cc ("p1e1a0") se aplica aquí. */}
          <script
            dangerouslySetInnerHTML={{
              __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',personalization_storage:'denied',functionality_storage:'granted',security_storage:'granted',wait_for_update:500});
(function(){var m=document.cookie.match(/(?:^|; )neurai_cc=p([01])e([01])a([01])/);if(!m)return;var g=function(v){return v==='1'?'granted':'denied'};
gtag('consent','update',{analytics_storage:g(m[2]),ad_storage:g(m[3]),ad_user_data:g(m[3]),ad_personalization:g(m[3]),personalization_storage:g(m[1])});})();`,
            }}
          />

          {/* Google Analytics con variable de entorno */}
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA_ID}`}
            strategy="afterInteractive"
          />
          <Script id="google-analytics" strategy="afterInteractive">
            {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${process.env.NEXT_PUBLIC_GA_ID}');
          `}
          </Script>

          {/* TikTok Pixel */}
          <Script id="tiktok-pixel" strategy="afterInteractive">
            {`
              !function (w, d, t) {
                w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(
              var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js",o=n&&n.partner;ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=document.createElement("script")
              ;n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};
                if (/(?:^|; )neurai_cc=p[01]e[01]a1/.test(document.cookie)) ttq.grantConsent(); else ttq.holdConsent();
                ttq.load('D8H2CVRC77UDG683LV40');
                ttq.page();
              }(window, document, 'ttq');
            `}
          </Script>

          {/* Script para prevenir scroll automático al cargar */}
          <Script id="scroll-restoration" strategy="beforeInteractive">
            {`
            if ('scrollRestoration' in history) {
              history.scrollRestoration = 'manual';
            }
            window.addEventListener('load', function() {
              setTimeout(function() {
                window.scrollTo(0, 0);
              }, 0);
            });
          `}
          </Script>
        </head>

        <body>
          {/* Enlace para saltar la barra de navegación (visible al enfocarlo con teclado) */}
          <a href="#main-content" className="saltar-contenido">
            Saltar al contenido
          </a>
          {/* Botones de Google/Facebook en dos columnas cuadradas, también en la
              ventana emergente de «Entrar» */}
          <style dangerouslySetInnerHTML={{ __html: clerkSocialCss }} />
          <StructuredData />
          <FAQSchema />
          {/* Español para todos los componentes de Clerk (inicio de sesión,
              menú del usuario, verificación…); solo funciona aquí, no por componente */}
          <ClerkProvider localization={esES} appearance={clerkAppearance}>
            <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
              <TemaPorHora />
              <MinecraftThemeProvider>
                <AOSInit />
                <ToastProvider>
                  <CartProvider>
                    {/* Entrada de la PWA instalada (logo sobre nubes azules) */}
                    <SplashScreen />
                    {/* Intro del sitio web: logo con guiño 3 s sobre el sitio desenfocado */}
                    <IntroLogo />
                    <div className={styles.layoutContainer}>
                      <NavBar />
                      <main
                        id="main-content"
                        className={styles.mainContent}
                        role="main"
                        aria-label="Contenido principal"
                      >
                        {children}
                        {/* <NotificationManager /> */}
                        <Analytics />
                        <SpeedInsights />
                        <VisitasTracker />
                        <LoginTracker />
                      </main>
                      <ConditionalFooter />
                      {/* <StoreStatus /> */}
                    </div>
                    {/* Nieve del 15 nov al 31 dic (lib/temporadas.js) */}
                    <Nevada />
                    <ShoppingCart />
                    <AIChat />
                    <ChatSoporte />
                    <ToastContainer />
                    <AnnouncementsProvider />
                    {/* <AccessibilityPanel /> */}
                    <MinecraftThemeFloatingButton />
                    <CookieConsent />
                    {/* Pregunta por notificaciones de novedades a los 10 s */}
                    <NotificacionesModal />
                    {/* Aviso de días con descuento (7 y 24 de diciembre) */}
                    <AvisoDescuento />
                  </CartProvider>
                </ToastProvider>
              </MinecraftThemeProvider>
            </ThemeProvider>
          </ClerkProvider>
        </body>
      </html>
    </React.Fragment>
  );
}
