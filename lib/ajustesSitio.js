// Ajustes globales del sitio que el admin enciende/apaga desde /dashboard/configuracion.
// Se guardan como JSON en la fila id='ajustes_sitio' de colon_config (columna
// descripcion), para no necesitar una tabla nueva. Si falta, valen los valores
// por defecto de abajo.
import { d1SelectOne, d1Execute } from "@/lib/db-d1";

const ID = "ajustes_sitio";

export const AJUSTES_POR_DEFECTO = {
  // Giro de 360° de la foto de los productos (mouse en computador, botón «360°» en
  // celular). Apagado hasta que los productos tengan fotos desde varios ángulos.
  giro360: false,
};

export async function leerAjustes() {
  try {
    const fila = await d1SelectOne(`SELECT descripcion FROM colon_config WHERE id = ?`, [ID]);
    const guardado = fila?.descripcion ? JSON.parse(fila.descripcion) : {};
    return { ...AJUSTES_POR_DEFECTO, ...guardado };
  } catch {
    return { ...AJUSTES_POR_DEFECTO };
  }
}

export async function guardarAjustes(cambios) {
  const actual = await leerAjustes();
  const nuevo = { ...actual };
  for (const clave of Object.keys(AJUSTES_POR_DEFECTO)) {
    if (typeof cambios?.[clave] === typeof AJUSTES_POR_DEFECTO[clave]) nuevo[clave] = cambios[clave];
  }
  await d1Execute(
    `INSERT INTO colon_config (id, descripcion, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET descripcion = excluded.descripcion, updated_at = excluded.updated_at`,
    [ID, JSON.stringify(nuevo), new Date().toISOString()]
  );
  return nuevo;
}
