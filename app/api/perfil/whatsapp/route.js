import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { normalizarTelefono } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

// WhatsApp del cliente para recibir noticias y avisos (descuento, productos
// nuevos). Se guarda en el privateMetadata de su cuenta: solo lo ve el admin.

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const client = await clerkClient();
  const u = await client.users.getUser(userId);
  return NextResponse.json({ telefono: u.privateMetadata?.telefono_whatsapp || null });
}

export async function POST(request) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  let body = {};
  try {
    body = await request.json();
  } catch {}
  const tel = normalizarTelefono(body.telefono);
  if (!tel) {
    return NextResponse.json({ error: "Escribe un celular válido (10 dígitos, ej. 3001234567)" }, { status: 400 });
  }
  const client = await clerkClient();
  await client.users.updateUserMetadata(userId, {
    privateMetadata: { telefono_whatsapp: tel, whatsapp_acepto_at: new Date().toISOString() },
  });
  return NextResponse.json({ ok: true, telefono: tel });
}

export async function DELETE() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const client = await clerkClient();
  await client.users.updateUserMetadata(userId, {
    privateMetadata: { telefono_whatsapp: null, whatsapp_acepto_at: null },
  });
  return NextResponse.json({ ok: true });
}
