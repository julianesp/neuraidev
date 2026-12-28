"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import styles from "./ProductoCoverflow.module.scss";
import useGiro360 from "@/hooks/useGiro360";
import { cloudflareImageUrl } from "@/lib/imageLoader";

// Curva ease-out fuerte (mismo lenguaje que el coverflow de tecnico-sistemas).
const EASE_OUT = [0.23, 1, 0.32, 1];

// Cuántas fotos laterales (borrosas) se muestran a cada lado de la central.
const LADOS = 2;

/**
 * Coverflow de productos: una imagen grande al centro y sus vecinas a los
 * costados con desenfoque y menor escala. A la DERECHA de la imagen central se
 * muestra la info (nombre + precio + botón "Ver") SOLO del producto central.
 *
 * @param {Array}    productos   lista de productos
 * @param {Function} getImagen   (producto) => url de la imagen
 * @param {Function} getHref     (producto) => ruta del detalle (destino del botón "Ver")
 * @param {Function} renderBadgeIzq  (producto) => nodo superpuesto arriba-izq (opcional)
 * @param {Function} renderBadgeDer  (producto) => nodo superpuesto arriba-der (opcional)
 * @param {Function} renderPrecio    (producto) => nodo del precio (opcional)
 * @param {string}   verTodosHref  ruta del enlace "ver todos" (opcional)
 * @param {string}   verTodosTexto texto del enlace "ver todos" (opcional)
 * @param {Function} renderAccion  (producto) => botón extra junto a "Ver" (opcional)
 * @param {number}   autoAvance    ms entre avances automáticos (opcional); muestra
 *                                 botón de pausa y se detiene con el mouse encima
 * @param {string}   titulo        título pequeño de la sección (opcional)
 * @param {string}   etiqueta      nombre de los elementos para lectores de pantalla
 * @param {boolean}  giro360       permite el giro de 360° de la foto central (mouse en
 *                                 computador, botón «360°» en celular) cuando el admin lo
 *                                 tiene activado en /dashboard/configuracion
 * @param {boolean}  grande        escena más grande en pantallas anchas (inicio)
 */
export default function ProductoCoverflow({
  productos,
  getImagen,
  getHref,
  renderBadgeIzq,
  renderBadgeDer,
  renderPrecio,
  verTodosHref,
  verTodosTexto,
  renderAccion,
  autoAvance,
  etiqueta = "productos",
  titulo,
  giro360 = false,
  grande = false,
}) {
  const [indice, setIndice] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [mouseEncima, setMouseEncima] = useState(false);
  const [girando, setGirando] = useState(false); // celular: botón «360°» pulsado
  const giroActivo = useGiro360() && giro360;
  const reduce = useReducedMotion();
  const total = productos.length;
  // Deslizar con el dedo (celular): punto donde empezó el toque
  const toque = useRef(null);

  const irA = useCallback(
    (i) => setIndice(((i % total) + total) % total),
    [total],
  );
  const prev = useCallback(() => irA(indice - 1), [irA, indice]);
  const next = useCallback(() => irA(indice + 1), [irA, indice]);

  const onKeyDown = useCallback(
    (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        prev();
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      }
    },
    [prev, next],
  );

  // Avance automático (p. ej. promociones cada 3 s). Con "reducir
  // movimiento" no avanza solo.
  const avanzando = Boolean(autoAvance) && total > 1 && !reduce;
  useEffect(() => {
    if (!avanzando || pausado || mouseEncima) return;
    const id = setTimeout(() => irA(indice + 1), autoAvance);
    return () => clearTimeout(id);
  }, [avanzando, pausado, mouseEncima, autoAvance, indice, irA]);

  if (total === 0) return null;

  const alTocar = (e) => {
    const t = e.touches[0];
    toque.current = { x: t.clientX, y: t.clientY };
  };
  // Solo cuenta si el gesto es horizontal y de al menos 40px (si no, es scroll)
  const alSoltar = (e) => {
    if (!toque.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - toque.current.x;
    const dy = t.clientY - toque.current.y;
    toque.current = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    if (dx < 0) next();
    else prev();
  };

  const actual = productos[indice];

  return (
    <div
      className={`${styles.coverflow} ${grande ? styles.grande : ""} ${giroActivo ? styles.conGiro : ""} ${giroActivo && girando ? styles.girando : ""}`}
      onMouseEnter={avanzando ? () => setMouseEncima(true) : undefined}
      onMouseLeave={avanzando ? () => setMouseEncima(false) : undefined}
    >
      {titulo && <h2 className={styles.tituloSeccion}>{titulo}</h2>}
      <div className={styles.cuerpo}>
      <div
        className={styles.escena}
        tabIndex={0}
        role="group"
        aria-label={`Galería de ${etiqueta}: ${total} elementos, usa las flechas para navegar`}
        onKeyDown={onKeyDown}
        onTouchStart={alTocar}
        onTouchEnd={alSoltar}
      >
        {productos.map((producto, i) => {
          // Desplazamiento respecto al centro por el camino más corto.
          let delta = i - indice;
          if (delta > total / 2) delta -= total;
          if (delta < -total / 2) delta += total;

          const distancia = Math.abs(delta);
          if (distancia > LADOS) return null; // fuera de escena

          const esCentro = delta === 0;

          const x = delta * 46; // % del ancho de la escena
          const escala = esCentro ? 1 : 1 - distancia * 0.16;
          const desenfoque = esCentro ? 0 : distancia * 2.5;
          const opacidad = esCentro ? 1 : 0.55 - (distancia - 1) * 0.18;

          return (
            <motion.button
              key={`${getHref(producto)}-${i}`}
              type="button"
              className={`${styles.foto} ${esCentro ? styles.centro : ""}`}
              style={{ zIndex: LADOS - distancia }}
              aria-label={
                esCentro ? "Producto actual" : `Ir al producto ${i + 1}`
              }
              aria-hidden={!esCentro}
              tabIndex={esCentro ? 0 : -1}
              onClick={() => irA(i)}
              initial={false}
              animate={
                reduce
                  ? { opacity: opacidad }
                  : {
                      transform: `translate(-50%, -50%) translateX(${x}%) scale(${escala})`,
                      opacity: opacidad,
                      filter: `blur(${desenfoque}px)`,
                    }
              }
              transition={{ duration: 0.42, ease: EASE_OUT }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cloudflareImageUrl(getImagen(producto), { width: grande ? 960 : 640, quality: 75 })}
                alt={esCentro ? "" : ""}
                loading="lazy"
                draggable={false}
              />
            </motion.button>
          );
        })}

        {/* Badges superpuestos sobre la foto central (favoritos, stock, nuevo) */}
        {renderBadgeIzq && actual && (
          <div className={styles.badgeIzq}>{renderBadgeIzq(actual)}</div>
        )}
        {renderBadgeDer && actual && (
          <div className={styles.badgeDer}>{renderBadgeDer(actual)}</div>
        )}

        {/* Flechas de navegación encima de las imágenes */}
        <button
          type="button"
          className={`${styles.nav} ${styles.navPrev}`}
          onClick={prev}
          aria-label="Producto anterior"
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>
        <button
          type="button"
          className={`${styles.nav} ${styles.navNext}`}
          onClick={next}
          aria-label="Producto siguiente"
        >
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </button>
      </div>

      {/* Solo el botón "Ver" debajo de la imagen (sin nombre ni precio) */}
      {actual && (
        <div className={styles.info}>
          <Link
            href={getHref(actual)}
            className={styles.botonVer}
            aria-label={`Ver ${actual.nombre}`}
          >
            Ver
          </Link>
          {giroActivo && (
            <button
              type="button"
              className={styles.botonGiro}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture?.(e.pointerId);
                setGirando(true);
              }}
              onPointerUp={() => setGirando(false)}
              onPointerCancel={() => setGirando(false)}
              onLostPointerCapture={() => setGirando(false)}
              onContextMenu={(e) => e.preventDefault()}
              aria-label="Mantén pulsado para girar el producto 360 grados"
              title="Mantén pulsado para girar"
            >
              360°
            </button>
          )}
        </div>
      )}
      </div>

      {/* Puntos indicadores */}
      <div className={styles.puntos}>
        {productos.map((_, i) => (
          <button
            key={i}
            type="button"
            className={`${styles.punto} ${i === indice ? styles.puntoActivo : ""}`}
            onClick={() => irA(i)}
            aria-label={`Ir al producto ${i + 1}`}
            aria-current={i === indice}
          />
        ))}
      </div>

      <div className={styles.contador}>
        {indice + 1} / {total}
      </div>

      {avanzando && (
        <div className={styles.pausaWrap}>
          <button
            type="button"
            className={styles.pausa}
            onClick={() => setPausado((v) => !v)}
            aria-pressed={pausado}
          >
            {pausado ? (
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M6 5h4v14H6zM14 5h4v14h-4z" />
              </svg>
            )}
            {pausado ? "Reanudar" : "Pausar"}
          </button>
        </div>
      )}

      {verTodosHref && (
        <div className={styles.verTodos}>
          <Link href={verTodosHref}>{verTodosTexto || "Ver todos"}</Link>
        </div>
      )}
    </div>
  );
}
