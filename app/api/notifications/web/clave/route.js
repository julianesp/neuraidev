import { NextResponse } from "next/server";
import { claveVapidPublica } from "@/lib/webPush";

export const dynamic = "force-dynamic";

// Clave pública VAPID para que el navegador pueda suscribirse.
export async function GET() {
  return NextResponse.json({ clave: claveVapidPublica() });
}
