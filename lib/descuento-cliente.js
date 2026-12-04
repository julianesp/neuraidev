// Descuento de cliente: 15% en UNA compra de la tienda para quien ya compró o
// pidió un servicio y dejó su calificación con su cuenta, una vez que el admin
// la aprueba (antes la verifica con "Verificar compras"). Sin códigos: vive en la cuenta Clerk del
// cliente, en publicMetadata.descuento_cliente:
//   { porcentaje: 15, estado: 'disponible' | 'reservado' | 'usado',
//     testimonio_id, activado_at, orden?, usado_at? }
// 'reservado' = se aplicó a un pago que aún no se confirma; si ese pago no se
// completa, el descuento sigue sirviendo para el siguiente intento.
// Funciones puras: las usan el carrito y el checkout del servidor.

export const PORCENTAJE_DESCUENTO_CLIENTE = 15;

export function descuentoUsable(meta) {
  const d = meta?.descuento_cliente;
  if (!d) return null;
  if (d.estado !== "disponible" && d.estado !== "reservado") return null;
  const pct = Number(d.porcentaje) || PORCENTAJE_DESCUENTO_CLIENTE;
  return pct > 0 && pct < 100 ? { ...d, porcentaje: pct } : null;
}

// Base sobre la que se calcula el 15%: los descuentos NO se suman, así que
// solo cuentan las líneas que se cobran a precio normal (sin oferta, precio de
// lanzamiento, campaña ni promoción por cantidad).
// lineas: [{ subtotal, rebajado }]
export function baseDescuentoCliente(lineas) {
  return (lineas || []).reduce((s, l) => s + (l.rebajado ? 0 : Number(l.subtotal) || 0), 0);
}

// Monto a descontar sobre la base (ver baseDescuentoCliente)
export function montoDescuentoCliente(base, meta) {
  const d = descuentoUsable(meta);
  if (!d || !(base > 0)) return 0;
  return Math.round(base * (d.porcentaje / 100));
}
