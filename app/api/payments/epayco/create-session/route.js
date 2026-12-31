import { MINIMO_PAGO_DAVIPAY } from "@/lib/minimo-pago";
import { NextResponse } from "next/server";
import crypto from "crypto";
import { getSupabaseClient, d1Select } from "@/lib/db";
import { obtenerCampanasVigentes } from "@/lib/ofertas-server";
import { calcularPrecioVigente } from "@/lib/precios";
import { stockPorColor } from "@/lib/stockColor";
import { obtenerPromocionesVigentes } from "@/lib/promociones-server";
import { calcularDescuentosPromociones } from "@/lib/promociones";
import { normalizarUbicacion } from "@/lib/ubicacionPedido";
import { montoDescuentoCliente, descuentoUsable, baseDescuentoCliente } from "@/lib/descuento-cliente";
import {
  usuarioDePeticion,
  reservarDescuentoCliente,
  bienvenidaUsadaPorOtraCuenta,
  anularDescuentoRegistro,
} from "@/lib/descuento-cliente-server";

// Solo loguear en desarrollo
const isDev = process.env.NODE_ENV === "development";
const log = (...args) => isDev && console.warn("[DEV ePayco]", ...args);
const logError = (...args) => console.error(...args);

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

// Configuración de CORS
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

/**
 * Manejo de preflight requests (OPTIONS)
 */
export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders });
}

/**
 * Obtener IP del cliente
 */
function getClientIp(request) {
  // Intentar obtener IP desde headers de proxies comunes
  const forwarded = request.headers.get("x-forwarded-for");
  const real = request.headers.get("x-real-ip");

  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }

  if (real) {
    return real;
  }

  // IP de fallback (puede ser la IP del servidor en desarrollo)
  return "186.97.212.162";
}

/**
 * Recalcula el total de la compra en el servidor usando los precios reales
 * de la tabla `products` en D1. No se confía en `amount` ni en `items[].price`
 * enviados por el cliente (cualquiera puede manipularlos desde el navegador o
 * la app). Si algún producto no existe en el catálogo, la sesión se rechaza.
 *
 * @returns {{ ok: true, total: number, items: Array, descuento: number, promociones: Array } | { ok: false, error: string }}
 */
async function recalcularTotalServidor(items) {
  const normalizados = [];

  for (const item of items) {
    const id = item.id || item.productId;
    if (!id) {
      return { ok: false, error: "Hay productos sin identificador en el carrito" };
    }
    const cantidad = Math.min(Math.max(parseInt(item.quantity || item.cantidad, 10) || 1, 1), 999);
    const color = typeof item.color === "string" ? item.color.slice(0, 60) : null;
    normalizados.push({ id, name: item.name || item.nombre, cantidad, color });
  }

  const ids = [...new Set(normalizados.map((i) => i.id))];
  const placeholders = ids.map(() => "?").join(", ");
  const rows = await d1Select(
    `SELECT id, nombre, precio, precio_oferta, metadata, stock, disponible FROM products WHERE id IN (${placeholders})`,
    ids,
  );
  // Oferta / precio de lanzamiento / campaña vigente: el mismo cálculo que
  // usan las páginas, para cobrar exactamente lo que el cliente vio.
  const campanas = await obtenerCampanasVigentes();

  const porId = new Map((rows || []).map((p) => [String(p.id), p]));

  // Existencias: no se cobra más de lo que hay (en total y por color). El
  // carrito ya lo limita, pero cualquiera puede manipularlo desde el navegador.
  const pedidoPorId = new Map();
  const pedidoPorColor = new Map();
  for (const item of normalizados) {
    const id = String(item.id);
    pedidoPorId.set(id, (pedidoPorId.get(id) || 0) + item.cantidad);
    if (item.color) {
      const clave = `${id}::${item.color}`;
      pedidoPorColor.set(clave, (pedidoPorColor.get(clave) || 0) + item.cantidad);
    }
  }
  for (const item of normalizados) {
    const producto = porId.get(String(item.id));
    if (!producto) continue; // se rechaza abajo como producto no válido
    const nombre = producto.nombre || item.name || item.id;
    const stock = producto.stock === null || producto.stock === undefined ? null : Number(producto.stock);
    if (producto.disponible === 0 || producto.disponible === false || (stock !== null && stock <= 0)) {
      return { ok: false, error: `"${nombre}" está agotado. Quítalo del carrito para continuar.` };
    }
    const pedido = pedidoPorId.get(String(item.id));
    if (stock !== null && pedido > stock) {
      return { ok: false, error: `Solo quedan ${stock} unidades de "${nombre}" y en el carrito hay ${pedido}.` };
    }
    const mapa = stockPorColor(producto.metadata);
    if (item.color && mapa && item.color in mapa) {
      const deColor = mapa[item.color];
      const pedidoColor = pedidoPorColor.get(`${item.id}::${item.color}`);
      if (pedidoColor > deColor) {
        return {
          ok: false,
          error: deColor > 0
            ? `Solo quedan ${deColor} unidades de "${nombre}" en color ${item.color} y en el carrito hay ${pedidoColor}.`
            : `"${nombre}" en color ${item.color} está agotado. Quítalo del carrito para continuar.`,
        };
      }
    }
  }

  let total = 0;
  const itemsVerificados = [];

  for (const item of normalizados) {
    const producto = porId.get(String(item.id));
    const vigente = producto ? calcularPrecioVigente(producto, campanas) : null;
    const precio = vigente ? vigente.precio : NaN;

    if (!producto || !Number.isFinite(precio) || precio <= 0) {
      return {
        ok: false,
        error: `Producto no válido o sin precio en el catálogo: ${item.name || item.id}`,
      };
    }

    total += precio * item.cantidad;
    itemsVerificados.push({
      id: item.id,
      name: producto.nombre || item.name,
      quantity: item.cantidad,
      price: precio,
      rebajado: Boolean(vigente.tipo), // oferta / lanzamiento / campaña
      // color elegido: al aprobarse el pago se descuenta del stock de ese color
      ...(item.color && { color: item.color }),
    });
  }

  // Promociones por cantidad / combos (p. ej. "10% llevando 5 o más"): se
  // calculan con las cantidades del carrito, igual que en el carrito del cliente.
  const promos = await obtenerPromocionesVigentes();
  const { total: descuento, descuentos, porLinea } = calcularDescuentosPromociones(
    itemsVerificados.map((i) => ({ id: i.id, cantidad: i.quantity, precio: i.price })),
    promos,
  );
  total -= descuento;

  // Base del 15% de cliente: solo líneas a precio normal (no se suma a
  // ofertas, campañas ni promociones)
  const baseCliente = baseDescuentoCliente(
    itemsVerificados.map((i) => ({
      subtotal: i.price * i.quantity,
      rebajado: i.rebajado || Boolean(porLinea?.[String(i.id)]),
    })),
  );
  for (const i of itemsVerificados) delete i.rebajado;

  return {
    ok: true,
    total: Math.round(total),
    baseCliente,
    items: itemsVerificados,
    descuento,
    promociones: descuentos,
  };
}

/**
 * API Route para crear sesión de pago con ePayco
 * POST /api/payments/epayco/create-session
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const {
      amount,
      description,
      reference,
      customerName,
      customerEmail,
      customerPhone,
      customerAddress,
      customerCity,
      customerRegion,
      customerTypeDoc,
      customerNumberDoc,
      // Opcional: punto en el mapa y/o enlace de Google Maps para la entrega
      customerLocation = null,
      items = [],
      // Opcional: solo lo envía la app móvil (usuario Clerk). La web no lo manda,
      // así la orden queda con clerk_user_id = null igual que antes.
      clerkUserId = null,
    } = body;

    // Validar datos requeridos
    if (!amount || !reference || !customerEmail || !customerName) {
      return NextResponse.json(
        {
          error:
            "Faltan datos requeridos: amount, reference, customerEmail, customerName",
        },
        { status: 400 },
      );
    }

    // Obtener credenciales de ePayco desde variables de entorno
    const epaycoPublicKey = process.env.NEXT_PUBLIC_EPAYCO_PUBLIC_KEY;
    const epaycoPrivateKey = process.env.EPAYCO_PRIVATE_KEY;

    if (!epaycoPublicKey || !epaycoPrivateKey) {
      logError("❌ Faltan credenciales de ePayco");
      return NextResponse.json(
        { error: "Error de configuración del servidor" },
        { status: 500 },
      );
    }

    log("🔐 Creando sesión de pago ePayco...");
    log("📦 Datos recibidos:", {
      amount,
      reference,
      customerEmail,
      customerName,
    });

    // Validar que todos los datos de cliente sean strings válidos
    const sanitizeString = (value, defaultValue = "") => {
      if (!value) return defaultValue.toString();
      return String(value).trim();
    };

    const sanitizeEmail = (email) => {
      return String(email || "")
        .toLowerCase()
        .trim();
    };

    // Recalcular el monto en el servidor. Si vienen items, el total sale de los
    // precios reales en D1 y el `amount` del cliente solo se usa para detectar
    // manipulación. Sin items (flujos legacy) se mantiene el amount recibido.
    let finalAmount = Math.round(Number(amount));
    let verifiedItems = null;
    let descuentoPromos = 0;
    let promocionesAplicadas = [];
    let usuarioCheckout = null;
    let descuentoCliente = null;

    if (Array.isArray(items) && items.length > 0) {
      const recalculo = await recalcularTotalServidor(items);
      if (!recalculo.ok) {
        logError("🚫 Sesión ePayco rechazada:", recalculo.error);
        return NextResponse.json(
          { error: recalculo.error },
          { status: 400, headers: corsHeaders },
        );
      }

      finalAmount = recalculo.total;
      verifiedItems = recalculo.items;
      descuentoPromos = recalculo.descuento || 0;
      promocionesAplicadas = recalculo.promociones || [];

      // 15% de cliente de servicio técnico (una compra), si su cuenta lo tiene
      // activo: se identifica con el token/cookie de Clerk, no con el body.
      usuarioCheckout = await usuarioDePeticion(request);
      const montoCliente = usuarioCheckout
        ? montoDescuentoCliente(recalculo.baseCliente, usuarioCheckout.publicMetadata)
        : 0;
      const usable = montoCliente > 0 ? descuentoUsable(usuarioCheckout.publicMetadata) : null;
      // Bienvenida: una por persona, no por cuenta. Si otra cuenta ya la pagó
      // con este teléfono, documento o correo, se retira y el carrito se
      // actualiza antes de cobrar (el cliente vuelve a pagar sin descuento).
      if (
        usable?.origen === "registro" &&
        (await bienvenidaUsadaPorOtraCuenta({
          userId: usuarioCheckout.id,
          email: sanitizeEmail(customerEmail),
          telefono: customerPhone,
          documento: customerNumberDoc,
        }))
      ) {
        await anularDescuentoRegistro(usuarioCheckout, "datos_ya_usados");
        return NextResponse.json(
          {
            error:
              "El descuento de bienvenida ya se usó con este teléfono, documento o correo en otra cuenta. Actualizamos tu carrito sin el descuento: revisa el total y vuelve a pagar.",
            codigo: "bienvenida_ya_usada",
          },
          { status: 409, headers: corsHeaders },
        );
      }
      if (montoCliente > 0) finalAmount -= montoCliente;
      if (finalAmount < MINIMO_PAGO_DAVIPAY) {
        return NextResponse.json(
          {
            error: `El mínimo para pagar con Davipay es $${MINIMO_PAGO_DAVIPAY.toLocaleString("es-CO")}. Agrega más productos o paga por Nequi.`,
          },
          { status: 400, headers: corsHeaders },
        );
      }
      if (montoCliente > 0) {
        descuentoCliente = {
          user_id: usuarioCheckout.id,
          porcentaje: usable.porcentaje,
          origen: usable.origen || "calificacion",
          monto: montoCliente,
        };
        await reservarDescuentoCliente(usuarioCheckout, reference);
      }

      if (Math.abs(finalAmount - Number(amount)) > 1) {
        logError(
          `⚠️ Monto del cliente (${amount}) difiere del calculado en servidor (${finalAmount}) para ref ${reference}. Se usa el del servidor.`,
        );
      }
    } else {
      logError(
        `⚠️ Sesión ePayco sin items (ref ${reference}); no se puede verificar el monto ${amount} contra el catálogo.`,
      );
    }

    if (!Number.isFinite(finalAmount) || finalAmount <= 0) {
      return NextResponse.json(
        { error: "Monto de la compra inválido" },
        { status: 400, headers: corsHeaders },
      );
    }

    // Calcular impuestos (IVA 19% en Colombia)
    const taxRate = 0.19;
    const taxBase = finalAmount / (1 + taxRate);
    const tax = finalAmount - taxBase;

    // Obtener IP del cliente
    const clientIp = getClientIp(request);

    log("💰 Impuestos calculados:", { finalAmount, taxBase, tax });

    // Guardar la orden en Supabase ANTES de procesar el pago
    try {
      const supabase = getSupabaseClient();

      // Items con precios verificados contra D1 (o normalización legacy si no hubo items)
      const normalizedItems =
        verifiedItems ||
        items.map((item) => ({
          id: item.id || item.productId,
          name: item.name || item.nombre,
          quantity: item.quantity || item.cantidad || 1,
          price: item.price || item.precio || 0,
        }));

      const { error: orderError } = await supabase.from("orders").insert({
        // orders.id es TEXT NOT NULL sin default en D1: hay que generarlo aquí
        id: crypto.randomUUID(),
        clerk_user_id: usuarioCheckout?.id || clerkUserId,
        numero_orden: reference,
        estado: "pendiente",
        customer_name: customerName || "Cliente",
        customer_email: customerEmail,
        customer_phone: customerPhone || "",
        direccion_envio: customerAddress || "Pendiente de confirmar",
        metodo_pago: "epayco",
        referencia_pago: reference,
        total: finalAmount,
        subtotal: taxBase,
        impuestos: tax,
        costo_envio: 0,
        descuentos: descuentoPromos + (descuentoCliente?.monto || 0),
        estado_pago: "pendiente",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        metadata: {
          productos: normalizedItems,
          promociones: promocionesAplicadas,
          descuento_cliente: descuentoCliente,
          source: "epayco_checkout",
          customer_city: customerCity,
          customer_region: customerRegion,
          customer_type_doc: customerTypeDoc,
          customer_number_doc: customerNumberDoc,
          // { lat, lng, enlace } o null si el cliente no la agregó
          ubicacion: normalizarUbicacion(customerLocation),
        },
      });

      if (orderError) {
        logError("⚠️ Error guardando orden:", orderError);
      } else {
        log("✅ Orden guardada exitosamente con referencia:", reference);
      }
    } catch (dbError) {
      logError("⚠️ Error de BD", dbError);
    }

    // Configuración para ePayco Checkout
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://neurai.dev";

    // IMPORTANTE: Sanitizar TODOS los valores para evitar errores de toLowerCase
    const sanitizedConfig = {
      // ========== CAMPOS OBLIGATORIOS ==========
      key: sanitizeString(epaycoPublicKey),
      test: process.env.EPAYCO_TEST_MODE === "true",

      // ========== INFORMACIÓN DE LA TRANSACCIÓN ==========
      name: sanitizeString(description, "Compra en neurai.dev"),
      description: sanitizeString(
        description,
        `Compra de ${items.length} producto(s)`,
      ),
      invoice: sanitizeString(reference),
      currency: "cop", // Debe estar en minúsculas según documentación oficial
      amount: finalAmount.toString(),
      tax_base: Number(taxBase).toFixed(2),
      tax: Number(tax).toFixed(2),
      country: "co", // Debe estar en minúsculas según documentación oficial
      lang: "es",

      // ========== INFORMACIÓN DEL CLIENTE (FACTURACIÓN) ==========
      name_billing: sanitizeString(customerName, "Cliente"),
      email_billing: sanitizeEmail(customerEmail),
      mobilephone_billing: sanitizeString(customerPhone),
      address_billing: sanitizeString(customerAddress, "Calle sin especificar"),
      city_billing: sanitizeString(customerCity, "Bogotá"),
      type_doc_billing: sanitizeString(customerTypeDoc, "CC"),
      number_doc_billing: sanitizeString(customerNumberDoc),

      // ========== INFORMACIÓN DE ENVÍO ==========
      name_shipping: sanitizeString(customerName, "Cliente"),
      address_shipping: sanitizeString(
        customerAddress,
        "Calle sin especificar",
      ),
      city_shipping: sanitizeString(customerCity, "Bogotá"),
      type_doc_shipping: sanitizeString(customerTypeDoc, "CC"),
      mobilephone_shipping: sanitizeString(customerPhone),

      // ========== TRACKING Y REFERENCIA ==========
      extra1: sanitizeString(reference),
      extra2: sanitizeString(customerCity),
      extra3: sanitizeString(customerRegion),

      // ========== URLs DE RESPUESTA ==========
      response: sanitizeString(`${baseUrl}/respuesta-pago`),
      confirmation: sanitizeString(
        `${baseUrl}/api/payments/epayco/confirmation`,
      ),

      // ========== IP DEL CLIENTE ==========
      ip: sanitizeString(clientIp),

      // ========== CONFIGURACIÓN AVANZADA ==========
      external: "false", // "false" = lightbox modal, "true" = ventana externa
      autoclick: false,
      method_confirmation: "POST",
      methodsDisable: [],
    };

    log("✅ Configuración de ePayco creada:");
    log("  - key:", sanitizedConfig.key.substring(0, 8) + "...");
    log("  - invoice:", sanitizedConfig.invoice);
    log("  - amount:", sanitizedConfig.amount);
    log("  - name_billing:", sanitizedConfig.name_billing);
    log("  - email_billing:", sanitizedConfig.email_billing);
    log("  - Todos los campos sanitizados para evitar errores");

    // Retornar configuración para el frontend
    const response = NextResponse.json(
      {
        success: true,
        config: sanitizedConfig,
        reference: reference,
      },
      { headers: corsHeaders },
    );

    // ePayco a veces vuelve a /respuesta-pago SIN ningún parámetro (ni
    // ref_payco ni x_id_invoice). Guardamos la referencia de la orden en una
    // cookie para que esa página sepa qué orden verificar de todos modos.
    response.cookies.set("epayco_ref", String(reference), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60, // 1 hora: cubre de sobra lo que tarda PSE/Nequi
    });

    return response;
  } catch (error) {
    logError("❌ Error en create-session ePayco:", error);
    return NextResponse.json(
      { error: "Error interno del servidor", details: error.message },
      { status: 500, headers: corsHeaders },
    );
  }
}

/**
 * GET para verificar que la API está funcionando
 */
export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      message: "API de pagos ePayco activa",
      endpoint: "/api/payments/epayco/create-session",
      methods: ["GET", "POST", "OPTIONS"],
      timestamp: new Date().toISOString(),
    },
    { headers: corsHeaders },
  );
}
