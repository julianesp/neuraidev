// Lado servidor del descuento de cliente (ver lib/descuento-cliente.js).
import { clerkClient } from "@clerk/nextjs/server";
import { verifyToken } from "@clerk/backend";
import {
  PORCENTAJE_DESCUENTO_CLIENTE,
  PORCENTAJE_REGISTRO_COMPRADOR,
  PORCENTAJE_REGISTRO_NUEVO,
  cuentaConBienvenida,
  esDescuentoRegistro,
} from "@/lib/descuento-cliente";
import { buscarComprasCliente } from "@/lib/compras-cliente";
import { d1Select } from "@/lib/db";

/**
 * Usuario de la petición sin depender del middleware de Clerk (las rutas
 * /api/payments lo saltan): token Bearer enviado por el checkout o, si no
 * viene, la cookie __session. Devuelve el usuario de Clerk o null.
 */
export async function usuarioDePeticion(request) {
  const tokens = [];
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.startsWith("Bearer ")) tokens.push(authHeader.slice(7).trim());
  const cookie = request.headers.get("cookie") || "";
  const sesion = cookie.match(/(?:^|;\s*)__session=([^;]+)/)?.[1];
  if (sesion) tokens.push(decodeURIComponent(sesion));

  for (const token of tokens) {
    if (!token || token === "null" || token === "undefined") continue;
    try {
      const decoded = await verifyToken(token, {
        secretKey: process.env.CLERK_SECRET_KEY,
        jwtKey: process.env.CLERK_JWT_KEY,
      });
      if (decoded?.sub) {
        const client = await clerkClient();
        return await client.users.getUser(decoded.sub);
      }
    } catch {
      // token vencido o inválido: se prueba el siguiente
    }
  }
  return null;
}

async function guardar(userId, descuento, extra = {}) {
  const client = await clerkClient();
  await client.users.updateUserMetadata(userId, {
    publicMetadata: { descuento_cliente: descuento, ...extra },
  });
}

// Clerk mezcla publicMetadata en profundidad: para cambiar un descuento por
// otro, las claves que el nuevo no trae se borran con null.
const CLAVES_DESCUENTO = ["porcentaje", "estado", "origen", "testimonio_id", "activado_at", "orden", "usado_at", "motivo"];
function reemplazo(nuevo) {
  const d = {};
  for (const k of CLAVES_DESCUENTO) d[k] = nuevo[k] ?? null;
  return d;
}

/**
 * Al aprobar la calificación de un cliente de formateo/mantenimiento: le
 * activa el 15% si nunca lo ha tenido (uno por cliente).
 * @returns {Promise<'activado'|'ya_tenia'|'error'>}
 */
export async function activarDescuentoCliente(userId, testimonioId) {
  try {
    const client = await clerkClient();
    const user = await client.users.getUser(userId);
    const actual = user.publicMetadata?.descuento_cliente;
    // El de bienvenida no quita el de calificación: si está sin usar se cambia
    // por el 15%; si ya lo usó, gana el 15% aparte. Si está reservado (pago en
    // curso) se deja igual para no gastar el nuevo con ese pago.
    if (actual && !(esDescuentoRegistro(actual) && actual.estado !== "reservado")) return "ya_tenia";
    await guardar(
      userId,
      reemplazo({
        porcentaje: PORCENTAJE_DESCUENTO_CLIENTE,
        estado: "disponible",
        origen: "calificacion",
        testimonio_id: testimonioId,
        activado_at: new Date().toISOString(),
      }),
    );
    return "activado";
  } catch (e) {
    console.error("[descuento-cliente] no se pudo activar:", e?.message || e);
    return "error";
  }
}

// El checkout lo aplicó a una orden aún sin pagar
export async function reservarDescuentoCliente(user, referencia) {
  try {
    const actual = user.publicMetadata?.descuento_cliente || {};
    await guardar(user.id, { ...actual, estado: "reservado", orden: referencia });
  } catch (e) {
    console.error("[descuento-cliente] no se pudo reservar:", e?.message || e);
  }
}

// El pago de esa orden se confirmó: el descuento queda gastado
export async function marcarDescuentoClienteUsado(descuentoOrden, referencia) {
  if (!descuentoOrden?.user_id) return;
  try {
    const client = await clerkClient();
    const user = await client.users.getUser(descuentoOrden.user_id);
    const actual = user.publicMetadata?.descuento_cliente || {};
    if (actual.estado === "usado") return;
    await guardar(user.id, {
      ...actual,
      estado: "usado",
      orden: referencia,
      usado_at: new Date().toISOString(),
    });
  } catch (e) {
    console.error("[descuento-cliente] no se pudo marcar como usado:", e?.message || e);
  }
}

/**
 * Descuento de bienvenida de una cuenta nueva (ver lib/descuento-cliente.js).
 * 15% si sus correos o teléfonos VERIFICADOS ya están en las ventas del
 * dashboard o en un pedido online pagado; 7% si no. Una vez por cuenta. Si
 * tenía el 7% sin usar y luego aparece una compra suya, sube a 15%.
 * @returns {Promise<{estado: 'activado'|'mejorado'|'sin_cambio'|'no_aplica'|'error', porcentaje?: number}>}
 */
export async function activarDescuentoRegistro(user) {
  try {
    if (!user || !cuentaConBienvenida(user.createdAt)) return { estado: "no_aplica" };
    const meta = user.publicMetadata || {};
    const actual = meta.descuento_cliente;
    const yaTuvo = Boolean(meta.bienvenida);
    const puedeSubir =
      yaTuvo &&
      esDescuentoRegistro(actual) &&
      actual.estado === "disponible" &&
      Number(actual.porcentaje) < PORCENTAJE_REGISTRO_COMPRADOR;
    // Ya tiene otro descuento (calificación) o ya recibió la bienvenida
    if ((actual && !puedeSubir) || (yaTuvo && !puedeSubir)) return { estado: "sin_cambio" };

    const emails = (user.emailAddresses || [])
      .filter((e) => e.verification?.status === "verified")
      .map((e) => e.emailAddress);
    const telefonos = (user.phoneNumbers || [])
      .filter((p) => p.verification?.status === "verified")
      .map((p) => p.phoneNumber);
    const { resumen } = await buscarComprasCliente({ userId: user.id, emails, telefonos });
    const porcentaje = resumen.haComprado ? PORCENTAJE_REGISTRO_COMPRADOR : PORCENTAJE_REGISTRO_NUEVO;

    if (puedeSubir && porcentaje <= Number(actual.porcentaje)) return { estado: "sin_cambio" };
    const ahora = new Date().toISOString();
    await guardar(
      user.id,
      reemplazo({
        porcentaje,
        estado: "disponible",
        origen: "registro",
        activado_at: puedeSubir ? actual.activado_at : ahora,
      }),
      { bienvenida: { porcentaje, at: ahora, compro: resumen.haComprado } },
    );
    return { estado: puedeSubir ? "mejorado" : "activado", porcentaje };
  } catch (e) {
    console.error("[descuento-cliente] bienvenida:", e?.message || e);
    return { estado: "error" };
  }
}

const ultimos10 = (t) => String(t || "").replace(/\D/g, "").slice(-10);

/**
 * ¿Otra cuenta ya pagó una compra con el descuento de bienvenida usando el
 * mismo teléfono, documento o correo? Así no sirve crear varias cuentas.
 */
export async function bienvenidaUsadaPorOtraCuenta({ userId, email, telefono, documento }) {
  const cond = [];
  const params = [];
  const tel = ultimos10(telefono);
  if (tel.length >= 7) {
    cond.push(
      "substr(replace(replace(replace(replace(COALESCE(customer_phone,''),' ',''),'+',''),'-',''),'(',''), -10) = ?",
    );
    params.push(tel);
  }
  const doc = String(documento || "").replace(/[^0-9a-zA-Z]/g, "");
  if (doc.length >= 5) {
    cond.push("replace(replace(replace(COALESCE(json_extract(metadata, '$.customer_number_doc'),''),'.',''),' ',''),'-','') = ?");
    params.push(doc);
  }
  const correo = String(email || "").trim().toLowerCase();
  if (correo) {
    cond.push("LOWER(customer_email) = ?");
    params.push(correo);
  }
  if (!cond.length) return false;
  try {
    const filas = await d1Select(
      `SELECT id FROM orders
        WHERE estado_pago = 'completado'
          AND json_extract(metadata, '$.descuento_cliente.origen') = 'registro'
          AND COALESCE(json_extract(metadata, '$.descuento_cliente.user_id'), '') != ?
          AND (${cond.join(" OR ")})
        LIMIT 1`,
      [userId, ...params],
    );
    return filas.length > 0;
  } catch (e) {
    console.error("[descuento-cliente] revisar bienvenida usada:", e?.message || e);
    return false;
  }
}

// La bienvenida de esta cuenta no se puede usar (ver arriba)
export async function anularDescuentoRegistro(user, motivo) {
  try {
    const actual = user.publicMetadata?.descuento_cliente || {};
    await guardar(user.id, { ...actual, estado: "no_aplica", motivo });
  } catch (e) {
    console.error("[descuento-cliente] no se pudo anular:", e?.message || e);
  }
}
