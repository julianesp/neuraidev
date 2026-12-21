-- Radio en vivo de las emisoras (páginas /radio, /radio/mi-emisora y
-- /dashboard/radio; la app lee GET /api/radio).
-- Cada emisora guarda solo el ENLACE de su transmisión (Zeno.fm, Shoutcast,
-- Icecast…); neurai.dev no aloja audio.
--
-- Ejecutar en Cloudflare D1 (solo cuando se decida publicar):
--   npx wrangler d1 execute neurai-db --remote --file=migrations/d1/0002_radio.sql
--
-- La API también crea las tablas si no existen (lib/radio.js), así que este
-- archivo sirve como registro del esquema y para crearlas a mano antes del deploy.

CREATE TABLE IF NOT EXISTS radio_emisoras (
  id TEXT PRIMARY KEY,                         -- slug: <nombre>-<pueblo>
  nombre TEXT NOT NULL,
  pueblo TEXT NOT NULL,                        -- slug de lib/pueblos.js
  frecuencia TEXT,                             -- "88.5 FM", "Online"…
  descripcion TEXT,
  logo_url TEXT,                               -- https
  stream_url TEXT NOT NULL,                    -- enlace de la transmisión (http o https)
  stream_tipo TEXT NOT NULL DEFAULT 'directo', -- 'directo' (mp3/aac/ogg) | 'hls'
  sitio_web TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente',    -- 'pendiente' | 'aprobada' | 'pausada'
  orden INTEGER NOT NULL DEFAULT 0,            -- mayor = aparece primero
  creado_por TEXT,                             -- Clerk user id
  verificado_at TEXT,                          -- última vez que el enlace dio audio
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_radio_emisoras_estado ON radio_emisoras (estado, pueblo);

-- Correos que pueden editar cada emisora (como avisos_publicadores).
CREATE TABLE IF NOT EXISTS radio_operadores (
  email TEXT NOT NULL,
  emisora_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (email, emisora_id)
);
