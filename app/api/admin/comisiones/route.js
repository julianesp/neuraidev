import { NextResponse } from "next/server";
import { d1Execute, d1Select, d1SelectOne } from "@/lib/db-d1";
import { authenticateRequest } from "@/lib/auth/api-auth";
import {
  asegurarTablaComisiones,
  calcularComision,
  validarPorcentaje,
} from "@/lib/comisiones";

export const dynamic = "force-dynamic";

const ORIGENES = ["venta", "orden", "manual"];
const texto = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : null) || null;

async function admin(request) {
  const { userId, user, isAdmin } = await authenticateRequest(request);
  if (!userId || !isAdmin) return null;
  return {
    userId,
    nombre: user?.fullName || user?.emailAddresses?.[0]?.emailAddress || "Admin",
  };
}

const noAutorizado = () => NextResponse.json({ error: "No autorizado" }, { status: 403 });

// GET /api/admin/comisiones?mes=YYYY-MM  (o ?desde=YYYY-MM-DD&hasta=YYYY-MM-DD)
// Registros de comisiones y totales del período.
export async function GET(request) {
  if (!(await admin(request))) return noAutorizado();
  try {
    await asegurarTablaComisiones();
    const params = new URL(request.url).searchParams;
    const mes = params.get("mes");
    const desde = params.get("desde");
    const hasta = params.get("hasta");

    const condiciones = [];
    const valores = [];
    if (mes && /^\d{4}-\d{2}$/.test(mes)) {
      const [y, m] = mes.split("-").map(Number);
      const ultimo = new Date(y, m, 0).getDate();
      condiciones.push("fecha_pago >= ? AND fecha_pago <= ?");
      valores.push(`${mes}-01T00:00:00`, `${mes}-${String(ultimo).padStart(2, "0")}T23:59:59.999Z`);
    } else {
      if (desde) {
        condiciones.push("fecha_pago >= ?");
        valores.push(`${desde}T00:00:00`);
      }
      if (hasta) {
        condiciones.push("fecha_pago <= ?");
        valores.push(`${hasta}T23:59:59.999Z`);
      }
    }
    const where = condiciones.length ? `WHERE ${condiciones.join(" AND ")}` : "";

    const registros = await d1Select(
      `SELECT * FROM comisiones ${where} ORDER BY fecha_pago DESC, created_at DESC LIMIT 1000`,
      valores
    );

    const totales = registros.reduce(
      (t, r) => ({
        registros: t.registros + 1,
        valor_pagado: t.valor_pagado + (Number(r.valor_pagado) || 0),
        valor_comision: t.valor_comision + (Number(r.valor_comision) || 0),
        valor_neto: t.valor_neto + (Number(r.valor_neto) || 0),
      }),
      { registros: 0, valor_pagado: 0, valor_comision: 0, valor_neto: 0 }
    );

    return NextResponse.json({ registros, totales });
  } catch (e) {
    console.error("[admin/comisiones GET]", e);
    return NextResponse.json({ error: "No se pudieron cargar las comisiones" }, { status: 500 });
  }
}

// POST /api/admin/comisiones — registra el pago completo de un producto y su comisión
export async function POST(request) {
  const quien = await admin(request);
  if (!quien) return noAutorizado();
  try {
    await asegurarTablaComisiones();
    const b = await request.json();

    const origen = ORIGENES.includes(b.origen) ? b.origen : "manual";
    const referenciaId = origen === "manual" ? null : texto(b.referencia_id, 120);
    if (origen !== "manual" && !referenciaId) {
      return NextResponse.json({ error: "Falta la venta u orden de referencia" }, { status: 400 });
    }

    const productoNombre = texto(b.producto_nombre);
    if (!productoNombre) return NextResponse.json({ error: "Falta el nombre del producto" }, { status: 400 });

    const cantidad = Math.max(1, parseInt(b.cantidad, 10) || 1);
    const valorPagado = Number(b.valor_pagado);
    if (!Number.isFinite(valorPagado) || valorPagado <= 0) {
      return NextResponse.json({ error: "El valor pagado debe ser mayor a 0" }, { status: 400 });
    }
    if (!validarPorcentaje(b.porcentaje)) {
      return NextResponse.json({ error: "El porcentaje debe estar entre 0 y 100" }, { status: 400 });
    }

    const calculo = calcularComision(valorPagado, b.porcentaje);
    const ahora = new Date().toISOString();
    const fechaPago = b.fecha_pago && !isNaN(Date.parse(b.fecha_pago)) ? new Date(b.fecha_pago).toISOString() : ahora;

    const registro = {
      id: crypto.randomUUID(),
      origen,
      referencia_id: referenciaId,
      referencia_label: texto(b.referencia_label, 80),
      producto_id: texto(b.producto_id, 120),
      producto_nombre: productoNombre,
      cantidad,
      ...calculo,
      concepto: texto(b.concepto, 80),
      metodo_pago: texto(b.metodo_pago, 40),
      fecha_pago: fechaPago,
      notas: texto(b.notas, 500),
      registrado_por: quien.nombre,
      created_at: ahora,
      updated_at: ahora,
    };

    const columnas = Object.keys(registro);
    try {
      await d1Execute(
        `INSERT INTO comisiones (${columnas.join(", ")}) VALUES (${columnas.map(() => "?").join(", ")})`,
        columnas.map((c) => registro[c])
      );
    } catch (e) {
      if (/UNIQUE/i.test(String(e?.message))) {
        return NextResponse.json({ error: "Ese producto ya tiene su comisión registrada" }, { status: 409 });
      }
      throw e;
    }

    return NextResponse.json({ registro }, { status: 201 });
  } catch (e) {
    console.error("[admin/comisiones POST]", e);
    return NextResponse.json({ error: "No se pudo guardar el registro" }, { status: 500 });
  }
}

// PATCH /api/admin/comisiones?id=… — corrige pago, porcentaje, concepto, fecha o notas
export async function PATCH(request) {
  if (!(await admin(request))) return noAutorizado();
  try {
    await asegurarTablaComisiones();
    const id = new URL(request.url).searchParams.get("id");
    const actual = id && (await d1SelectOne(`SELECT * FROM comisiones WHERE id = ?`, [id]));
    if (!actual) return NextResponse.json({ error: "Registro no encontrado" }, { status: 404 });

    const b = await request.json();
    const valorPagado = b.valor_pagado !== undefined ? Number(b.valor_pagado) : Number(actual.valor_pagado);
    const porcentaje = b.porcentaje !== undefined ? b.porcentaje : actual.porcentaje;
    if (!Number.isFinite(valorPagado) || valorPagado <= 0) {
      return NextResponse.json({ error: "El valor pagado debe ser mayor a 0" }, { status: 400 });
    }
    if (!validarPorcentaje(porcentaje)) {
      return NextResponse.json({ error: "El porcentaje debe estar entre 0 y 100" }, { status: 400 });
    }
    const calculo = calcularComision(valorPagado, porcentaje);
    const fechaPago =
      b.fecha_pago && !isNaN(Date.parse(b.fecha_pago)) ? new Date(b.fecha_pago).toISOString() : actual.fecha_pago;

    await d1Execute(
      `UPDATE comisiones SET valor_pagado = ?, porcentaje = ?, valor_comision = ?, valor_neto = ?,
         concepto = ?, fecha_pago = ?, notas = ?, updated_at = ? WHERE id = ?`,
      [
        calculo.valor_pagado,
        calculo.porcentaje,
        calculo.valor_comision,
        calculo.valor_neto,
        b.concepto !== undefined ? texto(b.concepto, 80) : actual.concepto,
        fechaPago,
        b.notas !== undefined ? texto(b.notas, 500) : actual.notas,
        new Date().toISOString(),
        id,
      ]
    );
    const registro = await d1SelectOne(`SELECT * FROM comisiones WHERE id = ?`, [id]);
    return NextResponse.json({ registro });
  } catch (e) {
    console.error("[admin/comisiones PATCH]", e);
    return NextResponse.json({ error: "No se pudo actualizar el registro" }, { status: 500 });
  }
}

// DELETE /api/admin/comisiones?id=…
export async function DELETE(request) {
  if (!(await admin(request))) return noAutorizado();
  try {
    await asegurarTablaComisiones();
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Falta el id" }, { status: 400 });
    await d1Execute(`DELETE FROM comisiones WHERE id = ?`, [id]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[admin/comisiones DELETE]", e);
    return NextResponse.json({ error: "No se pudo eliminar el registro" }, { status: 500 });
  }
}
