-- Comisiones por producto vendido (página /dashboard/comisiones).
-- Cada fila guarda el pago completo, el porcentaje que se descuenta,
-- el valor descontado y lo que queda neto.
--
-- Ejecutar en Cloudflare D1 (solo cuando se decida publicar):
--   npx wrangler d1 execute neurai-db --remote --file=migrations/d1/0001_comisiones.sql
--
-- La API también crea la tabla si no existe (lib/comisiones.js), así que este
-- archivo sirve como registro del esquema y para crearla a mano antes del deploy.

CREATE TABLE IF NOT EXISTS comisiones (
  id TEXT PRIMARY KEY,
  origen TEXT NOT NULL DEFAULT 'manual',      -- 'venta' | 'orden' | 'manual'
  referencia_id TEXT,                          -- ventas.id o "<numero_orden>:<n° de producto>"
  referencia_label TEXT,                       -- N° de venta / orden para mostrar
  producto_id TEXT,
  producto_nombre TEXT NOT NULL,
  cantidad INTEGER NOT NULL DEFAULT 1,
  valor_pagado REAL NOT NULL,                  -- pago completo recibido
  porcentaje REAL NOT NULL,                    -- % que se cobra
  valor_comision REAL NOT NULL,                -- valor_pagado * porcentaje / 100
  valor_neto REAL NOT NULL,                    -- valor_pagado - valor_comision
  concepto TEXT,                               -- quién cobra: pasarela, datáfono, plataforma…
  metodo_pago TEXT,
  fecha_pago TEXT NOT NULL,
  notas TEXT,
  registrado_por TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_comisiones_fecha ON comisiones (fecha_pago);

-- Evita registrar dos veces la misma venta o el mismo producto de una orden.
CREATE UNIQUE INDEX IF NOT EXISTS idx_comisiones_referencia
  ON comisiones (origen, referencia_id) WHERE referencia_id IS NOT NULL;
