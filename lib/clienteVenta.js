/**
 * Guarda el cliente de una venta presencial en la tabla `clientes` (la lista de
 * "Buscar Cliente Frecuente") y suma la compra a sus totales.
 *
 * Busca primero por id (cliente frecuente elegido), luego por teléfono (últimos
 * 10 dígitos) y luego por email. Si no existe y hay nombre, lo crea.
 */

import { d1Select, d1Execute } from './db-d1';

export function soloDigitos(tel) {
  return String(tel || '').replace(/\D/g, '').slice(-10);
}

const TEL_SQL =
  "substr(replace(replace(replace(replace(replace(COALESCE(telefono,''),' ',''),'+',''),'-',''),'(',''),')',''), -10)";

async function buscarCliente({ clienteId, telefono, email }) {
  if (clienteId) {
    const filas = await d1Select('SELECT * FROM clientes WHERE id = ? LIMIT 1', [clienteId]);
    if (filas[0]) return filas[0];
  }
  const tel = soloDigitos(telefono);
  if (tel.length >= 7) {
    const filas = await d1Select(`SELECT * FROM clientes WHERE ${TEL_SQL} = ? LIMIT 1`, [tel]);
    if (filas[0]) return filas[0];
  }
  const correo = String(email || '').trim().toLowerCase();
  if (correo) {
    const filas = await d1Select('SELECT * FROM clientes WHERE LOWER(email) = ? LIMIT 1', [correo]);
    if (filas[0]) return filas[0];
  }
  return null;
}

/**
 * @returns {{ accion: 'creado'|'actualizado'|'omitido', cliente?: object }}
 */
export async function registrarCompraCliente({ clienteId, nombre, telefono, email, total, fecha }) {
  const nombreLimpio = String(nombre || '').trim().slice(0, 255);
  const telLimpio = String(telefono || '').trim().slice(0, 20) || null;
  const correoLimpio = String(email || '').trim().slice(0, 255) || null;
  const monto = Math.max(Number(total) || 0, 0);
  const cuando = fecha && !isNaN(Date.parse(fecha)) ? fecha : new Date().toISOString();

  const existente = await buscarCliente({ clienteId, telefono: telLimpio, email: correoLimpio });

  if (existente) {
    await d1Execute(
      `UPDATE clientes
          SET total_compras = COALESCE(total_compras, 0) + 1,
              total_gastado = COALESCE(total_gastado, 0) + ?,
              fecha_ultima_compra = ?,
              fecha_primera_compra = COALESCE(fecha_primera_compra, ?),
              telefono = COALESCE(NULLIF(telefono, ''), ?),
              email = COALESCE(NULLIF(email, ''), ?)
        WHERE id = ?`,
      [monto, cuando, cuando, telLimpio, correoLimpio, existente.id]
    );
    const [cliente] = await d1Select('SELECT * FROM clientes WHERE id = ? LIMIT 1', [existente.id]);
    return { accion: 'actualizado', cliente };
  }

  if (!nombreLimpio) return { accion: 'omitido' };

  const id = crypto.randomUUID();
  await d1Execute(
    `INSERT INTO clientes
       (id, nombre, telefono, email, nivel_fidelidad, descuento_fidelidad,
        total_compras, total_gastado, fecha_primera_compra, fecha_ultima_compra)
     VALUES (?, ?, ?, ?, 'bronce', 5, 1, ?, ?, ?)`,
    [id, nombreLimpio, telLimpio, correoLimpio, monto, cuando, cuando]
  );
  const [cliente] = await d1Select('SELECT * FROM clientes WHERE id = ? LIMIT 1', [id]);
  return { accion: 'creado', cliente };
}
