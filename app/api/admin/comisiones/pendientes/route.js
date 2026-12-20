import { NextResponse } from "next/server";
import { d1Select } from "@/lib/db-d1";
import { authenticateRequest } from "@/lib/auth/api-auth";
import { referenciasRegistradas } from "@/lib/comisiones";
import { PEDIDO_PAGADO, itemsDePedido } from "@/lib/compras-cliente";

export const dynamic = "force-dynamic";

// GET /api/admin/comisiones/pendientes?dias=60
// Productos vendidos (ventas del dashboard y pedidos online pagados) que aún no
// tienen su comisión registrada, para elegirlos en el formulario.
export async function GET(request) {
  const { userId, isAdmin } = await authenticateRequest(request);
  if (!userId || !isAdmin) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  try {
    const dias = Math.min(365, Math.max(1, parseInt(new URL(request.url).searchParams.get("dias"), 10) || 60));
    const desde = new Date(Date.now() - dias * 86400000).toISOString();
    const registradas = await referenciasRegistradas();

    const [ventas, pedidos] = await Promise.all([
      d1Select(
        `SELECT id, numero_venta, fecha_venta, producto_id, producto_nombre, cantidad, subtotal_venta, metodo_pago
         FROM ventas WHERE fecha_venta >= ? ORDER BY fecha_venta DESC LIMIT 500`,
        [desde]
      ),
      d1Select(
        `SELECT * FROM orders WHERE created_at >= ? ORDER BY created_at DESC LIMIT 300`,
        [desde]
      ),
    ]);

    const pendientes = [];

    for (const v of ventas) {
      if (registradas.has(`venta|${v.id}`)) continue;
      pendientes.push({
        origen: "venta",
        referencia_id: v.id,
        referencia_label: v.numero_venta || "Venta",
        producto_id: v.producto_id || null,
        producto_nombre: v.producto_nombre || "Producto",
        cantidad: Number(v.cantidad) || 1,
        valor_pagado: Number(v.subtotal_venta) || 0,
        metodo_pago: v.metodo_pago || null,
        fecha_pago: v.fecha_venta,
      });
    }

    for (const p of pedidos.filter(PEDIDO_PAGADO)) {
      itemsDePedido(p).forEach((item, i) => {
        const ref = `${p.numero_orden}:${i}`;
        if (registradas.has(`orden|${ref}`)) return;
        pendientes.push({
          origen: "orden",
          referencia_id: ref,
          referencia_label: p.numero_orden,
          producto_id: item.producto_id || null,
          producto_nombre: item.nombre_producto,
          cantidad: item.cantidad,
          valor_pagado: item.subtotal,
          metodo_pago: p.metodo_pago || null,
          fecha_pago: p.fecha_pago || p.created_at,
        });
      });
    }

    pendientes.sort((a, b) => String(b.fecha_pago).localeCompare(String(a.fecha_pago)));
    return NextResponse.json({ pendientes });
  } catch (e) {
    console.error("[admin/comisiones/pendientes]", e);
    return NextResponse.json({ error: "No se pudieron cargar las ventas" }, { status: 500 });
  }
}
