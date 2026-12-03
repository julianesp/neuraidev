import { NextResponse } from "next/server";
import { currentUser, clerkClient } from "@clerk/nextjs/server";
import { d1Select, d1SelectOne } from "@/lib/db-d1";
import { isAdminServer } from "@/lib/auth/server-roles";

// Resumen de cookies para /dashboard/cookies (solo admins).
export async function GET() {
  const user = await currentUser();
  if (!user || !isAdminServer(user)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  try {
    const hace30 = new Date(Date.now() - 30 * 86400000).toISOString();
    const hace24h = new Date(Date.now() - 86400000).toISOString();

    const [totales, acciones, porDia, temas, dispositivos, recientes, carritosResumen, carritos] =
      await Promise.all([
        d1SelectOne(
          `SELECT COUNT(*) AS total,
                  COALESCE(SUM(preferencias),0) AS preferencias,
                  COALESCE(SUM(estadisticas),0) AS estadisticas,
                  COALESCE(SUM(publicidad),0) AS publicidad,
                  COALESCE(SUM(CASE WHEN clerk_user_id IS NOT NULL THEN 1 ELSE 0 END),0) AS con_sesion
           FROM cookie_consentimientos`
        ),
        d1Select(`SELECT accion, COUNT(*) AS n FROM cookie_consentimientos GROUP BY accion`),
        d1Select(
          `SELECT substr(created_at,1,10) AS dia, COUNT(*) AS n,
                  SUM(publicidad) AS publicidad, SUM(estadisticas) AS estadisticas
           FROM cookie_consentimientos WHERE created_at >= ?
           GROUP BY dia ORDER BY dia`,
          [hace30]
        ),
        d1Select(
          `SELECT tema, COUNT(*) AS n FROM cookie_consentimientos
           WHERE preferencias = 1 AND tema IS NOT NULL GROUP BY tema`
        ),
        d1Select(`SELECT dispositivo, COUNT(*) AS n FROM cookie_consentimientos GROUP BY dispositivo`),
        d1Select(
          `SELECT vid, preferencias, estadisticas, publicidad, accion, tema, dispositivo, pais,
                  clerk_user_id, cambios, created_at, updated_at
           FROM cookie_consentimientos ORDER BY updated_at DESC LIMIT 40`
        ),
        d1SelectOne(
          `SELECT
             COALESCE(SUM(CASE WHEN items_count > 0 THEN 1 ELSE 0 END),0) AS activos,
             COALESCE(SUM(CASE WHEN items_count > 0 AND updated_at < ? THEN 1 ELSE 0 END),0) AS abandonados,
             COALESCE(SUM(CASE WHEN items_count > 0 THEN total ELSE 0 END),0) AS valor
           FROM cookie_carritos`,
          [hace24h]
        ),
        d1Select(
          `SELECT vid, clerk_user_id, items_json, items_count, total, dispositivo, created_at, updated_at
           FROM cookie_carritos WHERE items_count > 0 ORDER BY updated_at DESC LIMIT 200`
        ),
      ]);

    // Productos que más se quedan en carritos
    const conteo = new Map();
    for (const c of carritos) {
      let items = [];
      try {
        items = JSON.parse(c.items_json || "[]");
      } catch {}
      c.items = items;
      for (const it of items) {
        const k = it.id || it.nombre;
        const prev = conteo.get(k) || { nombre: it.nombre, carritos: 0, unidades: 0 };
        prev.carritos += 1;
        prev.unidades += it.cantidad || 0;
        conteo.set(k, prev);
      }
      delete c.items_json;
    }
    const productosTop = [...conteo.values()]
      .sort((a, b) => b.carritos - a.carritos || b.unidades - a.unidades)
      .slice(0, 10);

    // Nombre/email de los visitantes con sesión iniciada
    const ids = [
      ...new Set(
        [...carritos.slice(0, 60), ...recientes]
          .map((r) => r.clerk_user_id)
          .filter(Boolean)
      ),
    ].slice(0, 100);
    const usuarios = {};
    if (ids.length) {
      try {
        const client = await clerkClient();
        const lista = await client.users.getUserList({ userId: ids, limit: 100 });
        for (const u of lista.data || []) {
          usuarios[u.id] = {
            nombre: [u.firstName, u.lastName].filter(Boolean).join(" ") || null,
            email: u.emailAddresses?.[0]?.emailAddress || null,
          };
        }
      } catch (e) {
        console.warn("[cookies/resumen] Clerk:", e?.message);
      }
    }

    return NextResponse.json({
      totales,
      acciones,
      porDia,
      temas,
      dispositivos,
      recientes,
      carritosResumen,
      carritos: carritos.slice(0, 60),
      productosTop,
      usuarios,
    });
  } catch (e) {
    console.error("[cookies/resumen]", e);
    const sinTabla = /no such table/i.test(String(e?.message));
    return NextResponse.json(
      { error: sinTabla ? "Falta aplicar la migración migrations/add-cookies.sql" : "Error al cargar" },
      { status: 500 }
    );
  }
}
