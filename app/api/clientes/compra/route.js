import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { registrarCompraCliente } from '@/lib/clienteVenta';

// POST /api/clientes/compra
// Después de registrar una venta presencial: guarda al cliente en la lista de
// clientes frecuentes (o lo encuentra) y suma la compra a sus totales.
export async function POST(request) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { cliente_id, nombre, telefono, email, total, fecha } = body;

    if (!cliente_id && !String(nombre || '').trim() && !telefono && !email) {
      return NextResponse.json({ accion: 'omitido' });
    }

    const resultado = await registrarCompraCliente({
      clienteId: cliente_id || null,
      nombre,
      telefono,
      email,
      total,
      fecha,
    });

    return NextResponse.json({ success: true, ...resultado });
  } catch (error) {
    console.error('Error en POST /api/clientes/compra:', error);
    return NextResponse.json({ error: 'No se pudo guardar el cliente' }, { status: 500 });
  }
}
