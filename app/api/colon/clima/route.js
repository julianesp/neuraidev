import { NextResponse } from 'next/server';

// GET /api/colon/clima
// Pronóstico de Colón, Putumayo (Valle de Sibundoy, ~2.100 m) con el modelo
// ECMWF IFS 9 km — el mismo modelo europeo que se ve en Windy — vía Open-Meteo
// (gratis, sin API key). Open-Meteo corrige la temperatura por la altura real
// del pueblo. Se cachea 15 min para no consultar en cada visita.
const LAT = 1.1906;
const LON = -76.9733;

const URL_OPEN_METEO =
  'https://api.open-meteo.com/v1/forecast?' +
  new URLSearchParams({
    latitude: String(LAT),
    longitude: String(LON),
    elevation: '2100',
    models: 'ecmwf_ifs',
    timezone: 'America/Bogota',
    forecast_days: '7',
    current:
      'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m',
    hourly: 'temperature_2m,precipitation_probability,weather_code',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum',
  });

export async function GET() {
  try {
    const res = await fetch(URL_OPEN_METEO, { cf: { cacheTtl: 900 } });
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
    const d = await res.json();

    // Próximas 12 horas desde la hora actual.
    const ahora = d.current?.time?.slice(0, 13) || '';
    const inicio = Math.max(
      0,
      (d.hourly?.time || []).findIndex((t) => t.slice(0, 13) >= ahora)
    );
    const horas = (d.hourly?.time || []).slice(inicio, inicio + 12).map((t, i) => ({
      hora: t,
      temp: d.hourly.temperature_2m[inicio + i],
      lluvia: d.hourly.precipitation_probability?.[inicio + i] ?? null,
      codigo: d.hourly.weather_code[inicio + i],
    }));

    const dias = (d.daily?.time || []).map((t, i) => ({
      fecha: t,
      max: d.daily.temperature_2m_max[i],
      min: d.daily.temperature_2m_min[i],
      lluvia: d.daily.precipitation_probability_max?.[i] ?? null,
      mm: d.daily.precipitation_sum?.[i] ?? null,
      codigo: d.daily.weather_code[i],
    }));

    return NextResponse.json(
      {
        modelo: 'ECMWF IFS 9 km',
        actual: {
          hora: d.current.time,
          temp: d.current.temperature_2m,
          sensacion: d.current.apparent_temperature,
          humedad: d.current.relative_humidity_2m,
          viento: d.current.wind_speed_10m,
          codigo: d.current.weather_code,
        },
        horas,
        dias,
      },
      { headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' } }
    );
  } catch (error) {
    console.error('Clima Colón:', error);
    return NextResponse.json({ error: 'No se pudo obtener el clima' }, { status: 502 });
  }
}
