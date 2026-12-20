// Comisiones por producto vendido. El admin registra el pago completo de cada
// producto y el porcentaje que le cobran (pasarela, datáfono, plataforma…);
// aquí se calcula el valor descontado y el neto, y se guarda en D1.
// El porcentaje por defecto se guarda en colon_config (fila 'comisiones_config')
// como los demás ajustes del sitio, y se puede cambiar en cada registro.
import { d1Execute, d1Select, d1SelectOne } from "@/lib/db-d1";

const CONFIG_ID = "comisiones_config";

export const CONFIG_POR_DEFECTO = {
  porcentaje: 0,
  concepto: "",
};

// Mismo esquema que migrations/d1/0001_comisiones.sql
const ESQUEMA = [
  `CREATE TABLE IF NOT EXISTS comisiones (
    id TEXT PRIMARY KEY,
    origen TEXT NOT NULL DEFAULT 'manual',
    referencia_id TEXT,
    referencia_label TEXT,
    producto_id TEXT,
    producto_nombre TEXT NOT NULL,
    cantidad INTEGER NOT NULL DEFAULT 1,
    valor_pagado REAL NOT NULL,
    porcentaje REAL NOT NULL,
    valor_comision REAL NOT NULL,
    valor_neto REAL NOT NULL,
    concepto TEXT,
    metodo_pago TEXT,
    fecha_pago TEXT NOT NULL,
    notas TEXT,
    registrado_por TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_comisiones_fecha ON comisiones (fecha_pago)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_comisiones_referencia
    ON comisiones (origen, referencia_id) WHERE referencia_id IS NOT NULL`,
];

let tablaLista = false;
export async function asegurarTablaComisiones() {
  if (tablaLista) return;
  for (const sql of ESQUEMA) await d1Execute(sql);
  tablaLista = true;
}

/** Redondea a pesos enteros (COP no usa centavos). */
const pesos = (n) => Math.round(Number(n) || 0);

/**
 * Calcula comisión y neto a partir del pago completo y el porcentaje.
 * @returns {{ valor_pagado: number, porcentaje: number, valor_comision: number, valor_neto: number }}
 */
export function calcularComision(valorPagado, porcentaje) {
  const pagado = pesos(valorPagado);
  const pct = Math.round((Number(porcentaje) || 0) * 100) / 100;
  const comision = pesos((pagado * pct) / 100);
  return { valor_pagado: pagado, porcentaje: pct, valor_comision: comision, valor_neto: pagado - comision };
}

export function validarPorcentaje(p) {
  const n = Number(p);
  return Number.isFinite(n) && n >= 0 && n <= 100;
}

export async function leerConfigComisiones() {
  try {
    const fila = await d1SelectOne(`SELECT descripcion FROM colon_config WHERE id = ?`, [CONFIG_ID]);
    const guardado = fila?.descripcion ? JSON.parse(fila.descripcion) : {};
    return { ...CONFIG_POR_DEFECTO, ...guardado };
  } catch {
    return { ...CONFIG_POR_DEFECTO };
  }
}

export async function guardarConfigComisiones(cambios) {
  const actual = await leerConfigComisiones();
  const nuevo = { ...actual };
  if (cambios?.porcentaje !== undefined) {
    if (!validarPorcentaje(cambios.porcentaje)) throw new Error("PORCENTAJE_INVALIDO");
    nuevo.porcentaje = Math.round(Number(cambios.porcentaje) * 100) / 100;
  }
  if (typeof cambios?.concepto === "string") nuevo.concepto = cambios.concepto.trim().slice(0, 80);
  await d1Execute(
    `INSERT INTO colon_config (id, descripcion, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET descripcion = excluded.descripcion, updated_at = excluded.updated_at`,
    [CONFIG_ID, JSON.stringify(nuevo), new Date().toISOString()]
  );
  return nuevo;
}

/** Referencias ya registradas, como Set de "origen|referencia_id". */
export async function referenciasRegistradas() {
  await asegurarTablaComisiones();
  const filas = await d1Select(
    `SELECT origen, referencia_id FROM comisiones WHERE referencia_id IS NOT NULL`
  );
  return new Set(filas.map((f) => `${f.origen}|${f.referencia_id}`));
}
