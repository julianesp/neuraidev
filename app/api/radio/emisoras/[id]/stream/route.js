import { NextResponse } from "next/server";
import { obtenerEmisora, pedirStream, parsearUrlStream } from "@/lib/radio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/radio/emisoras/:id/stream
 * Reproduce la transmisión de una emisora APROBADA por https.
 *  - Si la emisora transmite por https, redirige directo a su enlace
 *    (el audio no pasa por neurai.dev).
 *  - Si transmite por http, la retransmite tal cual: el navegador en
 *    neurai.dev y Android bloquean audio http dentro de páginas/apps https.
 * Solo sirve el enlace guardado de la emisora, nunca uno que venga en la petición.
 */
export async function GET(_request, { params }) {
  const { id } = await params;
  const emisora = await obtenerEmisora(id).catch(() => null);
  if (!emisora || emisora.estado !== "aprobada") {
    return NextResponse.json({ error: "Emisora no encontrada" }, { status: 404 });
  }

  if (/^https:\/\//i.test(emisora.stream_url)) {
    return NextResponse.redirect(emisora.stream_url, 302);
  }
  if (emisora.stream_tipo === "hls") {
    return NextResponse.json({ error: "Transmisión no disponible" }, { status: 502 });
  }

  const p = parsearUrlStream(emisora.stream_url);
  if (p.error) return NextResponse.json({ error: "Transmisión no disponible" }, { status: 502 });

  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), 10000);
  let r;
  try {
    r = await pedirStream(p.url, { signal: control.signal });
  } catch {
    return NextResponse.json({ error: "La emisora no está transmitiendo ahora" }, { status: 502 });
  } finally {
    clearTimeout(reloj);
  }
  if (!r.ok || !r.body) {
    try { await r.body?.cancel(); } catch {}
    return NextResponse.json({ error: "La emisora no está transmitiendo ahora" }, { status: 502 });
  }

  const tipo = r.headers.get("content-type") || "audio/mpeg";
  return new NextResponse(r.body, {
    status: 200,
    headers: {
      "Content-Type": tipo.startsWith("text/") ? "audio/mpeg" : tipo,
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
