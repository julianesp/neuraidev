import { NextResponse } from "next/server";
import { currentUser, clerkClient } from "@clerk/nextjs/server";
import { d1Select } from "@/lib/db-d1";
import { isAdminServer } from "@/lib/auth/server-roles";
import { descuentoUsable, PORCENTAJE_DESCUENTO_CLIENTE } from "@/lib/descuento-cliente";
import { enviarWebPushAUsuario } from "@/lib/webPush";
import { enviarPushExpo, tokensDeUsuario } from "@/lib/pushService";
import { sendEmail } from "@/lib/emailService";
import { normalizarTelefono } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

const MAX_POR_ENVIO = 40; // límite de subpeticiones del Worker
const HORAS_ENTRE_AVISOS = 48; // el envío masivo salta a quien ya recibió aviso hace poco

async function exigirAdmin() {
  const user = await currentUser();
  return user && isAdminServer(user) ? user : null;
}

function estadoDescuento(meta, testimonioEstado) {
  const d = meta?.descuento_cliente;
  if (!d) return testimonioEstado === "aprobado" ? "sin_activar" : "pendiente";
  return d.estado || "disponible";
}

async function contarPor(tabla) {
  try {
    const rows = await d1Select(
      `SELECT clerk_user_id, COUNT(*) AS n FROM ${tabla} WHERE clerk_user_id IS NOT NULL GROUP BY clerk_user_id`
    );
    return new Map(rows.map((r) => [r.clerk_user_id, r.n]));
  } catch {
    return new Map();
  }
}

// Usuarios que se registraron para calificar + estado de su descuento
async function cargarUsuarios() {
  const tests = await d1Select(
    `SELECT id, user_id, cliente_nombre, cliente_email, calificacion, estado, tipo, avatar_url, created_at
     FROM testimonios WHERE user_id IS NOT NULL AND user_id != '' ORDER BY created_at DESC LIMIT 500`
  );
  const porUsuario = new Map();
  for (const t of tests) {
    const prev = porUsuario.get(t.user_id);
    if (prev) prev.calificaciones += 1;
    else porUsuario.set(t.user_id, { ...t, calificaciones: 1 });
  }
  const ids = [...porUsuario.keys()];
  const client = await clerkClient();
  const clerk = new Map();
  for (let i = 0; i < ids.length; i += 100) {
    try {
      const lista = await client.users.getUserList({ userId: ids.slice(i, i + 100), limit: 100 });
      for (const u of lista.data || []) clerk.set(u.id, u);
    } catch (e) {
      console.warn("[descuentos] Clerk:", e?.message);
    }
  }
  const [web, app] = await Promise.all([contarPor("web_push_suscripciones"), contarPor("push_tokens")]);

  // Teléfonos conocidos (para WhatsApp): pedidos y clientes, por cuenta o correo
  const telPorUsuario = new Map();
  const telPorEmail = new Map();
  try {
    const ords = await d1Select(
      "SELECT clerk_user_id, LOWER(customer_email) AS e, customer_phone AS t FROM orders WHERE customer_phone IS NOT NULL AND customer_phone != '' ORDER BY created_at DESC LIMIT 2000"
    );
    for (const o of ords) {
      if (o.clerk_user_id && !telPorUsuario.has(o.clerk_user_id)) telPorUsuario.set(o.clerk_user_id, o.t);
      if (o.e && !telPorEmail.has(o.e)) telPorEmail.set(o.e, o.t);
    }
    const cls = await d1Select("SELECT LOWER(email) AS e, telefono AS t FROM clientes WHERE telefono IS NOT NULL AND telefono != '' LIMIT 2000");
    for (const c of cls) if (c.e && !telPorEmail.has(c.e)) telPorEmail.set(c.e, c.t);
  } catch {}

  return ids.map((id) => {
    const t = porUsuario.get(id);
    const u = clerk.get(id);
    const meta = u?.publicMetadata;
    const d = meta?.descuento_cliente;
    const email = u?.emailAddresses?.[0]?.emailAddress || t.cliente_email || null;
    const telefono = normalizarTelefono(
      u?.privateMetadata?.telefono_whatsapp ||
        u?.phoneNumbers?.[0]?.phoneNumber ||
        telPorUsuario.get(id) ||
        (email && telPorEmail.get(email.toLowerCase())) ||
        ""
    );
    return {
      telefono,
      user_id: id,
      nombre: [u?.firstName, u?.lastName].filter(Boolean).join(" ") || t.cliente_nombre || null,
      email: u?.emailAddresses?.[0]?.emailAddress || t.cliente_email || null,
      foto: u?.imageUrl || t.avatar_url || null,
      registrado: u?.createdAt || null,
      ultimo_acceso: u?.lastSignInAt || null,
      existe: !!u,
      calificacion: t.calificacion,
      calificaciones: t.calificaciones,
      tipo: t.tipo,
      testimonio_estado: t.estado,
      calificado_en: t.created_at,
      descuento: estadoDescuento(meta, t.estado),
      descuento_usable: !!descuentoUsable(meta),
      activado_at: d?.activado_at || null,
      usado_at: d?.usado_at || null,
      ultimo_aviso: d?.ultimo_aviso_at || null,
      avisos: d?.avisos || 0,
      canales: { web: web.get(id) || 0, app: app.get(id) || 0, email: !!(u?.emailAddresses?.length || t.cliente_email) },
    };
  });
}

export async function GET() {
  if (!(await exigirAdmin())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  try {
    const usuarios = await cargarUsuarios();
    // Ventas hechas con el descuento (siempre por ePayco/Davipay)
    const compras = await d1Select(
      `SELECT numero_orden, customer_name, customer_email, total, estado_pago, fecha_pago, created_at,
              CAST(json_extract(metadata, '$.descuento_cliente.monto') AS REAL) AS descuento_monto,
              json_extract(metadata, '$.descuento_cliente.user_id') AS user_id
       FROM orders
       WHERE json_extract(metadata, '$.descuento_cliente.monto') > 0
       ORDER BY created_at DESC LIMIT 100`
    ).catch(() => []);
    const pagadas = compras.filter((c) => c.estado_pago === "completado");
    const cuenta = (est) => usuarios.filter((u) => u.descuento === est).length;
    return NextResponse.json({
      porcentaje: PORCENTAJE_DESCUENTO_CLIENTE,
      usuarios,
      compras,
      ventas: {
        pagadas: pagadas.length,
        vendido: pagadas.reduce((a, c) => a + (c.total || 0), 0),
        descontado: pagadas.reduce((a, c) => a + (c.descuento_monto || 0), 0),
      },
      resumen: {
        total: usuarios.length,
        disponible: cuenta("disponible") + cuenta("reservado"),
        usado: cuenta("usado"),
        pendiente: cuenta("pendiente") + cuenta("sin_activar"),
        avisables: usuarios.filter((u) => u.descuento_usable).length,
      },
    });
  } catch (e) {
    console.error("[descuentos] GET", e);
    return NextResponse.json({ error: "No se pudo cargar" }, { status: 500 });
  }
}

const SITIO = process.env.NEXT_PUBLIC_SITE_URL || "https://neurai.dev";

function correoHtml(nombre, texto) {
  const hola = nombre ? `Hola ${nombre.split(" ")[0]},` : "Hola,";
  return `<!doctype html><html><body style="margin:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#111827">
<div style="max-width:520px;margin:0 auto;padding:24px">
<div style="background:#ffffff;border-radius:16px;padding:32px;border:1px solid #e5e7eb">
<p style="margin:0 0 8px;font-size:14px;color:#2563eb;font-weight:bold">neurai.dev</p>
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25">Tienes ${PORCENTAJE_DESCUENTO_CLIENTE}% de descuento esperándote</h1>
<p style="margin:0 0 12px;font-size:16px;line-height:1.5">${hola}</p>
<p style="margin:0 0 20px;font-size:16px;line-height:1.5">${texto}</p>
<p style="margin:0 0 24px;font-size:14px;line-height:1.5;color:#4b5563">Inicia sesión con la misma cuenta con la que nos calificaste y el descuento se aplica solo en tu carrito, en una compra pagando con ePayco (Davipay).</p>
<p style="margin:0 0 24px;font-size:14px;line-height:1.5;color:#4b5563"><strong>Novedad:</strong> ya puedes dejar tu WhatsApp en tu perfil para recibir noticias, productos nuevos y ofertas. Solo lo usamos para eso y puedes quitarlo cuando quieras.</p>
<a href="${SITIO}/perfil#whatsapp" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:10px">Dejar mi WhatsApp</a>
<a href="${SITIO}" style="display:inline-block;color:#2563eb;text-decoration:none;font-weight:bold;padding:12px 16px">Ir a la tienda</a>
</div>
<p style="text-align:center;font-size:12px;color:#6b7280;margin-top:16px">Recibes este correo porque calificaste a neurai.dev con tu cuenta.</p>
</div></body></html>`;
}

async function avisarUno(u, texto) {
  const titulo = `Tienes ${PORCENTAJE_DESCUENTO_CLIENTE}% de descuento en neurai.dev`;
  const res = { user_id: u.user_id, web: 0, app: 0, email: false };
  try {
    res.web = (await enviarWebPushAUsuario(u.user_id, { titulo, cuerpo: texto, url: "/perfil#whatsapp" })).enviados;
  } catch (e) {
    console.error("[descuentos] web", e?.message);
  }
  try {
    const tokens = await tokensDeUsuario(u.user_id);
    if (tokens.length) res.app = (await enviarPushExpo(tokens, { title: titulo, body: texto, data: { tipo: "descuento" } })).enviados;
  } catch (e) {
    console.error("[descuentos] app", e?.message);
  }
  if (u.email) {
    try {
      const r = await sendEmail({
        to: u.email,
        subject: `Tienes ${PORCENTAJE_DESCUENTO_CLIENTE}% de descuento en neurai.dev`,
        html: correoHtml(u.nombre, texto),
        text: `${texto}\n\nInicia sesión y se aplica solo en el carrito: ${SITIO}\nDeja tu WhatsApp en tu perfil: ${SITIO}/perfil#whatsapp`,
      });
      res.email = !!r?.success;
    } catch (e) {
      console.error("[descuentos] email", e?.message);
    }
  }
  // Solo cuenta como avisado si llegó por algún canal
  if (res.web || res.app || res.email) {
    try {
      const client = await clerkClient();
      const user = await client.users.getUser(u.user_id);
      const actual = user.publicMetadata?.descuento_cliente || {};
      await client.users.updateUserMetadata(u.user_id, {
        publicMetadata: {
          descuento_cliente: { ...actual, ultimo_aviso_at: new Date().toISOString(), avisos: (actual.avisos || 0) + 1 },
        },
      });
    } catch (e) {
      console.error("[descuentos] marcar aviso", e?.message);
    }
  }
  return res;
}

/**
 * POST { userIds?: string[], todos?: boolean, mensaje?: string }
 * Avisa del descuento por notificación web, push de la app y correo.
 * Solo a quienes tienen el descuento disponible o reservado.
 */
export async function POST(request) {
  if (!(await exigirAdmin())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  let body = {};
  try {
    body = await request.json();
  } catch {}
  // Guardar el WhatsApp de un usuario (Google/Facebook no lo entregan)
  if (body.accion === "telefono") {
    const tel = normalizarTelefono(body.telefono);
    if (!body.userId || !tel) return NextResponse.json({ error: "Número inválido" }, { status: 400 });
    try {
      const client = await clerkClient();
      await client.users.updateUserMetadata(String(body.userId), { privateMetadata: { telefono_whatsapp: tel } });
      return NextResponse.json({ ok: true, telefono: tel });
    } catch (e) {
      console.error("[descuentos] teléfono", e);
      return NextResponse.json({ error: "No se pudo guardar" }, { status: 500 });
    }
  }

  const texto =
    String(body.mensaje || "").trim().slice(0, 200) ||
    `Gracias por calificarnos: tienes ${PORCENTAJE_DESCUENTO_CLIENTE}% de descuento en tu próxima compra (pagando con ePayco). Y ya puedes dejar tu WhatsApp en tu perfil para recibir noticias.`;

  try {
    const usuarios = await cargarUsuarios();
    let objetivo;
    if (body.todos) {
      const limite = Date.now() - HORAS_ENTRE_AVISOS * 3600000;
      objetivo = usuarios.filter(
        (u) => u.descuento_usable && !(u.ultimo_aviso && new Date(u.ultimo_aviso).getTime() > limite)
      );
    } else {
      const pedidos = new Set(Array.isArray(body.userIds) ? body.userIds : []);
      objetivo = usuarios.filter((u) => pedidos.has(u.user_id) && u.descuento_usable);
    }
    const omitidos = (body.todos ? usuarios.filter((u) => u.descuento_usable).length : (body.userIds || []).length) - objetivo.length;
    const lote = objetivo.slice(0, MAX_POR_ENVIO);

    const resultados = [];
    for (let i = 0; i < lote.length; i += 5) {
      resultados.push(...(await Promise.all(lote.slice(i, i + 5).map((u) => avisarUno(u, texto)))));
    }
    return NextResponse.json({
      ok: true,
      avisados: resultados.filter((r) => r.web || r.app || r.email).length,
      web: resultados.reduce((s, r) => s + r.web, 0),
      app: resultados.reduce((s, r) => s + r.app, 0),
      email: resultados.filter((r) => r.email).length,
      pendientes: Math.max(0, objetivo.length - lote.length),
      omitidos: Math.max(0, omitidos),
    });
  } catch (e) {
    console.error("[descuentos] POST", e);
    return NextResponse.json({ error: "No se pudo enviar" }, { status: 500 });
  }
}
