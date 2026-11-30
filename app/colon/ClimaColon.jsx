"use client";

import { useEffect, useState } from "react";
import {
  Sun,
  CloudSun,
  Cloud,
  CloudFog,
  CloudDrizzle,
  CloudRain,
  CloudLightning,
  Snowflake,
  Droplets,
  Wind,
  Map as MapIcon,
} from "lucide-react";
import styles from "./Colon.module.scss";

// Coordenadas del parque de Colón, Putumayo.
const LAT = 1.1906;
const LON = -76.9733;

// Mapa de Windy con el modelo ECMWF y la capa de lluvia, centrado en el pueblo.
const WINDY_EMBED =
  "https://embed.windy.com/embed.html?" +
  new URLSearchParams({
    type: "map",
    location: "coordinates",
    metricRain: "mm",
    metricTemp: "°C",
    metricWind: "km/h",
    zoom: "10",
    overlay: "rain",
    product: "ecmwf",
    level: "surface",
    lat: String(LAT),
    lon: String(LON),
    detailLat: String(LAT),
    detailLon: String(LON),
    detail: "true",
    message: "true",
  });
const WINDY_LINK = `https://www.windy.com/${LAT}/${LON}?rain,${LAT},${LON},11`;

// Códigos WMO → texto + icono.
function describir(codigo) {
  if (codigo === 0) return { texto: "Despejado", Icono: Sun };
  if (codigo <= 2) return { texto: "Parcialmente nublado", Icono: CloudSun };
  if (codigo === 3) return { texto: "Nublado", Icono: Cloud };
  if (codigo <= 48) return { texto: "Niebla", Icono: CloudFog };
  if (codigo <= 57) return { texto: "Llovizna", Icono: CloudDrizzle };
  if (codigo <= 67) return { texto: "Lluvia", Icono: CloudRain };
  if (codigo <= 77) return { texto: "Granizo / nieve", Icono: Snowflake };
  if (codigo <= 82) return { texto: "Aguaceros", Icono: CloudRain };
  return { texto: "Tormenta", Icono: CloudLightning };
}

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const nombreDia = (fecha, i) =>
  i === 0 ? "Hoy" : DIAS[new Date(`${fecha}T12:00:00`).getDay()];
const r = (n) => Math.round(n);

export default function ClimaColon() {
  const [clima, setClima] = useState(null);
  const [error, setError] = useState(false);
  const [verMapa, setVerMapa] = useState(false);

  useEffect(() => {
    fetch("/api/colon/clima")
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then(setClima)
      .catch(() => setError(true));
  }, []);

  // Acceso directo desde el inicio (/colon#clima): los lugares de arriba
  // cargan después, así que se vuelve a bajar a la sección cuando hay datos.
  useEffect(() => {
    if (clima && window.location.hash === "#clima") {
      const t = setTimeout(
        () => document.getElementById("clima")?.scrollIntoView({ behavior: "smooth" }),
        400
      );
      return () => clearTimeout(t);
    }
  }, [clima]);

  if (error) return null; // si falla, la página sigue sin la sección

  const actual = clima?.actual;
  const { texto, Icono } = describir(actual?.codigo ?? 3);

  return (
    <section id="clima" className={styles.climaSection} aria-labelledby="clima-titulo">
      <h2 id="clima-titulo" className={styles.eventosTitulo}>
        Clima en Colón
      </h2>

      <div className={styles.climaCard}>
        {!clima ? (
          <p className={styles.vacio}>Cargando pronóstico…</p>
        ) : (
          <>
            <div className={styles.climaAhora}>
              <div className={styles.climaTempWrap}>
                <span className={styles.climaTemp}>{r(actual.temp)}°</span>
                <Icono className={styles.climaIconoGrande} aria-hidden />
              </div>
              <div className={styles.climaDetalle}>
                <strong>{texto}</strong>
                <span>Sensación térmica de {r(actual.sensacion)}°</span>
                <span className={styles.climaDatos}>
                  <span>
                    <Droplets size={16} aria-hidden /> Humedad {actual.humedad}%
                  </span>
                  <span>
                    <Wind size={16} aria-hidden /> Viento {r(actual.viento)} km/h
                  </span>
                </span>
              </div>
            </div>

            <ul className={styles.climaHoras}>
              {clima.horas.map((h, i) => {
                const { Icono: I, texto: t } = describir(h.codigo);
                return (
                  <li key={h.hora}>
                    <span className={styles.climaHoraTemp}>{r(h.temp)}°</span>
                    <span className={styles.climaProb}>
                      {h.lluvia >= 20 ? `${h.lluvia}%` : ""}
                    </span>
                    <I size={22} aria-label={t} />
                    <span className={styles.climaHora}>
                      {i === 0 ? "Ahora" : h.hora.slice(11, 16)}
                    </span>
                  </li>
                );
              })}
            </ul>

            <ul className={styles.climaDias}>
              {clima.dias.map((d, i) => {
                const { Icono: I, texto: t } = describir(d.codigo);
                return (
                  <li key={d.fecha}>
                    <span className={styles.climaDiaNombre}>{nombreDia(d.fecha, i)}</span>
                    <I size={22} aria-label={t} />
                    <span className={styles.climaProb}>
                      {d.lluvia != null ? `${d.lluvia}%` : ""}
                    </span>
                    <span className={styles.climaMaxMin}>
                      {r(d.max)}°/<span>{r(d.min)}°</span>
                    </span>
                  </li>
                );
              })}
            </ul>

            <p className={styles.climaFuente}>
              Modelo europeo {clima.modelo} (el mismo de Windy), ajustado a la
              altura del pueblo. En montaña la lluvia es muy local: para las
              próximas 1–2 horas mira el radar.
              <br />
              Datos:{" "}
              <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">
                Open-Meteo.com
              </a>{" "}
              y ECMWF, licencia{" "}
              <a
                href="https://creativecommons.org/licenses/by/4.0/deed.es"
                target="_blank"
                rel="noopener noreferrer"
              >
                CC BY 4.0
              </a>
              .
            </p>
          </>
        )}

        <div className={styles.climaMapa}>
          {verMapa ? (
            <iframe
              src={WINDY_EMBED}
              title="Mapa de lluvia de Windy sobre Colón, Putumayo"
              loading="lazy"
              allowFullScreen
            />
          ) : (
            <button
              type="button"
              className={styles.climaBoton}
              onClick={() => setVerMapa(true)}
            >
              <MapIcon size={18} aria-hidden /> Ver mapa de lluvia en Windy
            </button>
          )}
          <a href={WINDY_LINK} target="_blank" rel="noopener noreferrer" className={styles.climaLink}>
            Abrir Windy completo
          </a>
        </div>
      </div>
    </section>
  );
}
