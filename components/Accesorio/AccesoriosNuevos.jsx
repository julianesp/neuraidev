"use client";

import React, { useState, useRef, useEffect } from "react";
async function obtenerAccesoriosDestacados() {
  try {
    const res = await fetch('/api/productos/nuevos', { cache: 'no-store' });
    if (!res.ok) return [];
    return res.json();
  } catch { return []; }
}
import Image from "@/components/ImagenCF";
import style from "@/styles/components/AccesoriosDestacados.module.scss";
import Link from "next/link";
import { htmlToPlainText } from "@/utils/htmlToText";

/**
 * Componente para mostrar accesorios destacados
 * Versión con scroll horizontal para móviles
 */
const AccesoriosNuevos = () => {
  // Estado para almacenar los accesorios destacados
  const [destacados, setDestacados] = useState([]);

  // Estado para controlar la carga
  const [cargando, setCargando] = useState(true);

  // Estado para manejar posibles errores
  const [error, setError] = useState(null);

  // Estado para manejar errores de imágenes
  const [imageError, setImageError] = useState({});

  // Estado para controlar el índice del accesorio actual en vista móvil
  const [currentIndex, setCurrentIndex] = useState(0);

  // Referencia al contenedor de scroll
  const scrollContainerRef = useRef(null);

  const getAccesorioImagenUrl = (accesorio) => {
    const placeholder =
      "https://placehold.co/400x400/e5e7eb/9ca3af?text=Sin+imagen";
    if (!accesorio) return placeholder;

    const explicitImage =
      accesorio.imagenPrincipal ||
      accesorio.imagen_principal ||
      accesorio.imagen ||
      accesorio.imagen_url;
    if (explicitImage) return explicitImage;

    const imagenes =
      typeof accesorio.imagenes === "string"
        ? (() => {
            try {
              return JSON.parse(accesorio.imagenes);
            } catch {
              return [];
            }
          })()
        : accesorio.imagenes;

    if (Array.isArray(imagenes) && imagenes.length > 0) {
      const primera = imagenes[0];
      if (typeof primera === "string") return primera;
      if (primera && typeof primera === "object") {
        return primera.url || primera.src || primera.imagen || placeholder;
      }
    }

    return placeholder;
  };

  // Efecto para cargar los accesorios destacados al montar el componente
  useEffect(() => {
    const cargarAccesorios = async () => {
      try {
        setCargando(true);
        const accesoriosData = await obtenerAccesoriosDestacados();
        setDestacados(accesoriosData);
        setError(null);
      } catch (err) {
        console.error("Error al cargar accesorios destacados:", err);
        setError("No se pudieron cargar los accesorios");
      } finally {
        setCargando(false);
      }
    };

    cargarAccesorios();
  }, []);

  // Función para manejar el desplazamiento a la izquierda
  const scrollLeft = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      scrollToItem(currentIndex - 1);
    }
  };

  // Función para manejar el desplazamiento a la derecha
  const scrollRight = () => {
    if (currentIndex < destacados.length - 1) {
      setCurrentIndex(currentIndex + 1);
      scrollToItem(currentIndex + 1);
    }
  };

  // Función para desplazarse a un elemento específico
  const scrollToItem = (index) => {
    if (scrollContainerRef.current) {
      const itemWidth =
        scrollContainerRef.current.children[0]?.offsetWidth || 0;
      scrollContainerRef.current.scrollTo({
        left: itemWidth * index,
        behavior: "smooth",
      });
    }
  };

  // Renderizar mensaje de carga
  if (cargando) {
    return (
      <div className="bg-blue-50 p-1 rounded-lg text-center">
        <h2 className="text-2xl font-bold mb-6">Accesorios Destacados</h2>
        <div className="animate-pulse flex justify-center items-center h-48">
          <p className="text-gray-500">Cargando accesorios...</p>
        </div>
      </div>
    );
  }

  // Renderizar mensaje de error
  if (error) {
    return (
      <div className="bg-blue-50 p-6 rounded-lg">
        <h2 className="text-2xl font-bold mb-6">Accesorios Destacados</h2>
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          <p>{error}</p>
        </div>
      </div>
    );
  }

  // Si no hay accesorios destacados
  if (destacados.length === 0) {
    return (
      <div className="bg-blue-50 p-6 rounded-lg">
        <h2 className="text-2xl font-bold mb-6">Accesorios Destacados</h2>
        <p className="text-gray-600 text-center">
          No hay accesorios destacados disponibles
        </p>
      </div>
    );
  }

  // Renderizar el componente con los accesorios cargados
  return (
    <div
      className={`${style.container} bg-blue-50 p-6 rounded-lg border dark:border-white`}
    >
      <h2 className="text-2xl font-bold mb-6">Accesorios nuevos</h2>

      {/* Navegación para móviles */}
      <div
        className={`flex justify-between items-center mb-1 ${style.accesories}`}
      >
        <button
          onClick={scrollLeft}
          disabled={currentIndex === 0}
          className={`bg-blue-600 text-white p-2 rounded-full shadow-md transition-transform hover:scale-105 focus:outline-none ${currentIndex === 0 ? "opacity-50 cursor-not-allowed" : ""}`}
          aria-label="Anterior accesorio"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-6 w-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>

        <span className="text-sm text-gray-600">
          {currentIndex + 1} / {destacados.length}
        </span>

        <button
          onClick={scrollRight}
          disabled={currentIndex === destacados.length - 1}
          className={`bg-blue-600 text-justify flex justify-center items-center text-white p-2 rounded-full shadow-md transition-transform hover:scale-105 focus:outline-none ${currentIndex === destacados.length - 1 ? "opacity-50 cursor-not-allowed" : ""}`}
          aria-label="Siguiente accesorio"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-6 w-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </button>
      </div>

      {/* Contenedor con scroll horizontal */}
      <div
        ref={scrollContainerRef}
        className="flex items-center overflow-x-auto snap-x snap-mandatory scrollbar-hide pb-1"
        style={{
          scrollbarWidth: "none",
          msOverflowStyle: "none",
          WebkitOverflowScrolling: "touch",
        }}
      >
        {destacados.map((accesorio, index) => (
          <Link
            key={accesorio.id}
            href={`/accesorios/${accesorio.id}`}
            className="accesorio-card border rounded-lg overflow-hidden shadow-md hover:shadow-lg transition-all duration-300 flex-shrink-0 snap-start mx-2 flex flex-col items-center"
            style={{
              minWidth: "calc(100% - 1rem)",
              width: "calc(100% - 1rem)",
              opacity: currentIndex === index ? 1 : 0.7,
              transform: `scale(${currentIndex === index ? 1 : 0.95})`,
            }}
            onClick={(e) => {
              // Prevenir navegación para permitir el manejo de scroll primero
              e.preventDefault();
              setCurrentIndex(index);
              scrollToItem(index);

              // Navegar después de un breve delay para permitir la animación
              setTimeout(() => {
                window.location.href = `/accesorios/${accesorio.id}`;
              }, 300);
            }}
          >
            <div className="relative h-48 w-56">
              <Image
                src={getAccesorioImagenUrl(accesorio)}
                alt={accesorio.nombre}
                className="object-cover h-full w-full"
                width={300}
                height={300}
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                priority={false} // Solo true para imágenes above-the-fold
                loading="lazy"
                quality={85} // Reduce de 100 a 85
                placeholder="blur"
                blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAhEAACAQMDBQAAAAAAAAAAAAABAgMABAUGIWGRkqGx0f/EABUBAQEAAAAAAAAAAAAAAAAAAAMF/8QAGhEAAgIDAAAAAAAAAAAAAAAAAAECEgMRkf/aAAwDAQACEQMRAD8AltJagyeH0AthI5xdrLcNM91BF5pX2HaH9bcfaSXWGaRmknyJckliyjqTzSlT54b6bk+h0R+MTMftoJJoNY6mHQvGgBFO15tquD7xZg="
                onError={() =>
                  setImageError((prev) => ({
                    ...prev,
                    [`nuevo-${accesorio.id}`]: true,
                  }))
                }
              />
            </div>

            {/* <div className="p-2 w-56">
              <h3 className="font-semibold text-lg">{accesorio.nombre}</h3>
              <p className="text-black mt-1 text-sm line-clamp-2">
                {accesorio.descripcion}
              </p>
              <div className="mt-2 flex items-center">
                <span className="font-bold text-lg">
                  $
                  {typeof accesorio.precio === "number"
                    ? accesorio.precio
                    : accesorio.precio}
                </span>
                {accesorio.precioAnterior && (
                  <span className="text-gray-500 line-through ml-2 text-sm">
                    $
                    {typeof accesorio.precioAnterior === "number"
                      ? accesorio.precioAnterior.toFixed(2)
                      : accesorio.precioAnterior}
                  </span>
                )}
              </div>
            </div> */}
            <div className="p-2 w-56">
              <h3 className="font-semibold text-lg">{accesorio.nombre}</h3>
              <p className="text-black mt-1 text-sm line-clamp-2 dark:text-white">
                {htmlToPlainText(accesorio.descripcion, 100)}
              </p>
              <div className="mt-2 flex items-center">
                <span className="font-bold text-lg">
                  $
                  {typeof accesorio.precio === "number"
                    ? accesorio.precio.toLocaleString("es-CL")
                    : accesorio.precio}
                </span>
                {accesorio.precioAnterior && (
                  <span className="text-gray-500 line-through ml-2 text-sm">
                    $
                    {typeof accesorio.precioAnterior === "number"
                      ? accesorio.precioAnterior.toLocaleString("es-CL")
                      : accesorio.precioAnterior}
                  </span>
                )}
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Indicadores de paginación (puntos) */}
      <div className="flex justify-center mt-4 space-x-2">
        {destacados.map((_, index) => (
          <button
            key={index}
            onClick={() => {
              setCurrentIndex(index);
              scrollToItem(index);
            }}
            className={`h-2 rounded-full transition-all duration-300 focus:outline-none
              ${currentIndex === index ? "bg-blue-600 w-4" : "bg-gray-300 w-2"}`}
            aria-label={`Ir al accesorio ${index + 1}`}
          ></button>
        ))}
      </div>

      <div className="mt-6 text-center">
        {/* <p className="text-black dark:text-white mb-4">
          Estos son los productos más populares
        </p> */}
        <Link
          href="/accesorios/nuevos"
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md transition-colors"
        >
          Ver todos los nuevos
        </Link>
      </div>
    </div>
  );
};

export default AccesoriosNuevos;
