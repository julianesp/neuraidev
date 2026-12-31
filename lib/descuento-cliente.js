// Descuento de cliente: 15% en UNA compra de la tienda para quien ya compró o
// pidió un servicio y dejó su calificación con su cuenta, una vez que el admin
// la aprueba (antes la verifica con "Verificar compras"). Sin códigos: vive en la cuenta Clerk del
// cliente, en publicMetadata.descuento_cliente:
//   { porcentaje: 15, estado: 'disponible' | 'reservado' | 'usado' | 'no_aplica',
//     origen?: 'calificacion' | 'registro', testimonio_id?, activado_at, orden?, usado_at? }
// También hay un descuento de BIENVENIDA para cuentas nuevas (origen 'registro'):
// 15% si sus correos o teléfono verificados ya aparecen en las ventas del
// dashboard (o en un pedido online pagado) y 7% si nunca ha comprado. Usa el
// mismo campo, así que se aplica igual: una compra, con ePayco. La marca
// publicMetadata.bienvenida evita darlo dos veces a la misma cuenta.
// 'reservado' = se aplicó a un pago que aún no se confirma; si ese pago no se
// completa, el descuento sigue sirviendo para el siguiente intento.
// Funciones puras: las usan el carrito y el checkout del servidor.

export const PORCENTAJE_DESCUENTO_CLIENTE = 15;

// Bienvenida al registrarse
export const PORCENTAJE_REGISTRO_COMPRADOR = 15;
export const PORCENTAJE_REGISTRO_NUEVO = 7;
// Solo cuentas creadas desde este momento (31 dic 2026, 00:00 hora Colombia)
export const INICIO_DESCUENTO_REGISTRO = Date.parse("2026-12-31T05:00:00Z");

export function cuentaConBienvenida(createdAt) {
  const t = typeof createdAt === "number" ? createdAt : Date.parse(createdAt || "");
  return Number.isFinite(t) && t >= INICIO_DESCUENTO_REGISTRO;
}

export const esDescuentoRegistro = (d) => d?.origen === "registro";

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
