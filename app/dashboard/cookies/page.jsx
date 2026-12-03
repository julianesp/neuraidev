"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Cookie,
  Loader2,
  RefreshCw,
  ShoppingCart,
  BarChart3,
  Megaphone,
  SlidersHorizontal,
  KeyRound,
} from "lucide-react";

const COP = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

function haceCuanto(iso) {
  if (!iso) return "";
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return `hace ${d} día${d === 1 ? "" : "s"}`;
}

const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);

const ACCION_TXT = {
  aceptar_todo: "Aceptó todas",
  solo_necesarias: "Solo necesarias",
  personalizado: "Personalizó",
};
const TEMA_TXT = { auto: "Automático (según la hora)", light: "Siempre claro", dark: "Siempre oscuro" };
const DISP_TXT = { mobile: "Celular", desktop: "Computador", tablet: "Tablet" };

function Tarjeta({ icon: Icon, titulo, valor, detalle }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
      <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
        <Icon size={16} className="text-blue-600 dark:text-blue-400" />
        {titulo}
      </div>
      <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">{valor}</p>
      {detalle && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{detalle}</p>}
    </div>
  );
}

function Barra({ etiqueta, n, total }) {
  const p = pct(n, total);
  return (
    <div>
      <div className="flex justify-between text-sm text-gray-700 dark:text-gray-300">
        <span>{etiqueta}</span>
        <span className="tabular-nums">
          {n} · {p}%
        </span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-gray-100 dark:bg-gray-700">
        <div className="h-2 rounded-full bg-blue-600" style={{ width: `${p}%` }} />
      </div>
    </div>
  );
}

function Seccion({ icon: Icon, titulo, descripcion, children }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-white">
        <Icon size={18} className="text-blue-600 dark:text-blue-400" />
        {titulo}
      </h2>
      {descripcion && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{descripcion}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function CookiesDashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(true);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await fetch("/api/cookies/resumen", { cache: "no-store" });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Error al cargar");
      setData(d);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const t = data?.totales || {};
  const total = t.total || 0;
  const cr = data?.carritosResumen || {};
  const usuarios = data?.usuarios || {};
  const quien = (id) =>
    id ? usuarios[id]?.nombre || usuarios[id]?.email || "Usuario con sesión" : "Visitante anónimo";
  const maxDia = Math.max(1, ...(data?.porDia || []).map((d) => d.n));

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-white">
            <Cookie className="text-blue-600" /> Cookies
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-gray-600 dark:text-gray-400">
            Qué aceptan los visitantes en el banner de cookies, qué dejan en el carrito, sus
            preferencias y cuántos pueden recibir anuncios de remarketing.
          </p>
        </div>
        <button
          onClick={cargar}
          disabled={cargando}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-60 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
        >
          <RefreshCw size={16} className={cargando ? "animate-spin" : ""} /> Actualizar
        </button>
      </div>

      {cargando && !data && (
        <div className="flex justify-center py-20">
          <Loader2 className="animate-spin text-blue-600" size={32} />
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-gray-300 bg-gray-50 p-4 text-sm text-gray-800 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200">
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tarjeta icon={Cookie} titulo="Visitantes que decidieron" valor={total} detalle={`${t.con_sesion || 0} con sesión iniciada`} />
            <Tarjeta icon={ShoppingCart} titulo="Carritos con productos" valor={cr.activos || 0} detalle={`Valor: ${COP.format(cr.valor || 0)}`} />
            <Tarjeta icon={ShoppingCart} titulo="Carritos abandonados" valor={cr.abandonados || 0} detalle="Sin cambios hace más de 24 h" />
            <Tarjeta icon={Megaphone} titulo="Audiencia de remarketing" valor={t.publicidad || 0} detalle={`${pct(t.publicidad, total)}% aceptó publicidad`} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Seccion icon={Cookie} titulo="Consentimiento por categoría" descripcion="Las necesarias (sesión y carrito) están siempre activas.">
              <div className="space-y-3">
                <Barra etiqueta="Necesarias (sesión, carrito)" n={total} total={total} />
                <Barra etiqueta="Preferencias" n={t.preferencias || 0} total={total} />
                <Barra etiqueta="Estadísticas" n={t.estadisticas || 0} total={total} />
                <Barra etiqueta="Publicidad y remarketing" n={t.publicidad || 0} total={total} />
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {(data.acciones || []).map((a) => (
                  <span key={a.accion} className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-900 dark:bg-blue-900/30 dark:text-blue-200">
                    {ACCION_TXT[a.accion] || a.accion}: <strong>{a.n}</strong>
                  </span>
                ))}
              </div>
            </Seccion>

            <Seccion icon={BarChart3} titulo="Nuevas decisiones (últimos 30 días)">
              {(data.porDia || []).length === 0 ? (
                <p className="text-sm text-gray-500">Aún no hay datos.</p>
              ) : (
                <div className="flex h-40 items-end gap-1">
                  {data.porDia.map((d) => (
                    <div key={d.dia} className="group relative flex-1">
                      <div
                        className="w-full rounded-t bg-blue-600/80 hover:bg-blue-600"
                        style={{ height: `${Math.max(4, (d.n / maxDia) * 150)}px` }}
                        title={`${d.dia}: ${d.n} visitantes · ${d.publicidad || 0} aceptaron publicidad`}
                      />
                    </div>
                  ))}
                </div>
              )}
              <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                Las visitas por página siguen en el{" "}
                <Link href="/dashboard" className="text-blue-600 underline dark:text-blue-400">
                  inicio del panel
                </Link>
                .
              </p>
            </Seccion>
          </div>

          <Seccion
            icon={ShoppingCart}
            titulo="Carritos recordados"
            descripcion="Carritos de visitantes que aceptaron estadísticas. Los que llevan más de 24 h sin cambios son abandonados."
          >
            {(data.productosTop || []).length > 0 && (
              <div className="mb-5">
                <h3 className="mb-2 text-sm font-semibold text-gray-700 dark:text-gray-300">Productos que más se quedan en carritos</h3>
                <div className="flex flex-wrap gap-2">
                  {data.productosTop.map((p) => (
                    <span key={p.nombre} className="rounded-lg border border-gray-200 px-3 py-1 text-xs text-gray-700 dark:border-gray-600 dark:text-gray-300">
                      {p.nombre} · <strong>{p.carritos}</strong> carrito{p.carritos === 1 ? "" : "s"}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {(data.carritos || []).length === 0 ? (
              <p className="text-sm text-gray-500">No hay carritos con productos.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-gray-500 dark:text-gray-400">
                    <tr>
                      <th className="py-2 pr-3">Visitante</th>
                      <th className="py-2 pr-3">Productos</th>
                      <th className="py-2 pr-3 text-right">Total</th>
                      <th className="py-2 pr-3">Último cambio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {data.carritos.map((c) => {
                      const abandonado = Date.now() - new Date(c.updated_at).getTime() > 86400000;
                      return (
                        <tr key={c.vid} className="align-top">
                          <td className="py-2 pr-3 text-gray-900 dark:text-white">
                            {quien(c.clerk_user_id)}
                            {c.clerk_user_id && usuarios[c.clerk_user_id]?.email && usuarios[c.clerk_user_id]?.nombre && (
                              <div className="text-xs text-gray-500">{usuarios[c.clerk_user_id].email}</div>
                            )}
                            <div className="text-xs text-gray-500">{DISP_TXT[c.dispositivo] || c.dispositivo}</div>
                          </td>
                          <td className="py-2 pr-3 text-gray-700 dark:text-gray-300">
                            {(c.items || []).map((it, i) => (
                              <div key={i}>
                                {it.cantidad}× {it.nombre}
                                {it.variacion ? ` (${it.variacion})` : ""}
                              </div>
                            ))}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums text-gray-900 dark:text-white">{COP.format(c.total || 0)}</td>
                          <td className="py-2 pr-3 whitespace-nowrap text-gray-600 dark:text-gray-400">
                            {haceCuanto(c.updated_at)}
                            {abandonado && (
                              <span className="ml-2 rounded-full bg-blue-600 px-2 py-0.5 text-xs text-white">Abandonado</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Seccion>

          <div className="grid gap-6 lg:grid-cols-2">
            <Seccion icon={SlidersHorizontal} titulo="Preferencias guardadas" descripcion="Tema elegido por quienes aceptaron cookies de preferencias.">
              <div className="space-y-3">
                {(data.temas || []).length === 0 && <p className="text-sm text-gray-500">Aún no hay datos.</p>}
                {(data.temas || []).map((x) => (
                  <Barra key={x.tema} etiqueta={TEMA_TXT[x.tema] || x.tema} n={x.n} total={t.preferencias || 0} />
                ))}
              </div>
              <h3 className="mb-2 mt-5 text-sm font-semibold text-gray-700 dark:text-gray-300">Dispositivos</h3>
              <div className="space-y-3">
                {(data.dispositivos || []).map((x) => (
                  <Barra key={x.dispositivo || "otro"} etiqueta={DISP_TXT[x.dispositivo] || "Otro"} n={x.n} total={total} />
                ))}
              </div>
            </Seccion>

            <Seccion icon={KeyRound} titulo="Sesiones y publicidad">
              <ul className="space-y-3 text-sm text-gray-700 dark:text-gray-300">
                <li>
                  <strong>Sesiones abiertas:</strong> {t.con_sesion || 0} de {total} visitantes decidieron con su
                  cuenta iniciada (Clerk mantiene la sesión con cookies necesarias). Los inicios de sesión están en{" "}
                  <Link href="/dashboard/usuarios" className="text-blue-600 underline dark:text-blue-400">Accesos</Link>.
                </li>
                <li>
                  <strong>Remarketing:</strong> {t.publicidad || 0} visitantes aceptaron publicidad. Para ellos se activan
                  TikTok Pixel y las cookies de anuncios de Google; para los demás quedan bloqueadas.
                </li>
                <li>
                  <strong>Estadísticas:</strong> Google Analytics solo guarda cookies de quienes aceptaron estadísticas
                  ({t.estadisticas || 0}).
                </li>
              </ul>
            </Seccion>
          </div>

          <Seccion icon={Cookie} titulo="Últimas decisiones">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-gray-500 dark:text-gray-400">
                  <tr>
                    <th className="py-2 pr-3">Visitante</th>
                    <th className="py-2 pr-3">Elección</th>
                    <th className="py-2 pr-3">Pref.</th>
                    <th className="py-2 pr-3">Estad.</th>
                    <th className="py-2 pr-3">Public.</th>
                    <th className="py-2 pr-3">Cuándo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {(data.recientes || []).map((r) => (
                    <tr key={r.vid}>
                      <td className="py-2 pr-3 text-gray-900 dark:text-white">
                        {quien(r.clerk_user_id)}
                        <div className="text-xs text-gray-500">
                          {[DISP_TXT[r.dispositivo] || r.dispositivo, r.pais].filter(Boolean).join(" · ")}
                        </div>
                      </td>
                      <td className="py-2 pr-3 text-gray-700 dark:text-gray-300">
                        {ACCION_TXT[r.accion] || r.accion}
                        {r.cambios > 0 && <span className="text-xs text-gray-500"> · cambió {r.cambios}×</span>}
                      </td>
                      {["preferencias", "estadisticas", "publicidad"].map((k) => (
                        <td key={k} className="py-2 pr-3">
                          <span className={r[k] ? "font-semibold text-blue-600 dark:text-blue-400" : "text-gray-400"}>
                            {r[k] ? "Sí" : "No"}
                          </span>
                        </td>
                      ))}
                      <td className="py-2 pr-3 whitespace-nowrap text-gray-600 dark:text-gray-400">{haceCuanto(r.updated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Seccion>
        </>
      )}
    </div>
  );
}
