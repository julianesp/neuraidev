"use client";

import NextImage from "next/image";
import cloudflareLoader from "@/lib/imageLoader";

const HOSTS = ["images.neurai.dev", "media.neurai.dev", "pub-c0883d14d3e84a69bf84546fa108aa0b.r2.dev"];

function esNuestra(src) {
  if (typeof src !== "string" || !src.startsWith("http")) return false;
  try {
    return HOSTS.includes(new URL(src).hostname);
  } catch {
    return false;
  }
}

// next/image en vinext ignora el loaderFile global, así que las fotos de R2 se
// servían originales (2-3 MB). Este envoltorio les aplica el loader de Cloudflare
// (WebP/AVIF redimensionado). El resto de imágenes queda como estaba.
export default function Image(props) {
  const { loader, unoptimized, ...resto } = props;
  if (!unoptimized && !loader && esNuestra(props.src)) {
    const conAncho = (a) => cloudflareLoader({ ...a, width: a.width || 960 });
    return <NextImage {...resto} loader={conAncho} />;
  }
  return <NextImage {...props} />;
}
