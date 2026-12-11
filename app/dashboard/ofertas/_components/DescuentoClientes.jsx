"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Gift, Loader2, RefreshCw, Send, Search, Star, Bell, Smartphone, Mail, MessageCircle } from "lucide-react";

const COP = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const PAGO_TXT = { completado: "Pagada", pendiente: "Sin pagar", rechazado: "Rechazada", en_revision: "En revisión" };

const DESCUENTO_TXT = {
  disponible: "Disponible",
  reservado: "En un pago",
  usado: "Usado",
  sin_activar: "Sin activar",
  pendiente: "Calificación por aprobar",
};
const FILTROS = [
  { id: "todos", titulo: "Todos" },
  { id: "disponible", titulo: "Con descuento" },
  { id: "usado", titulo: "Ya compraron" },
  { id: "pendiente", titulo: "Por aprobar" },
];

function fecha(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
}

function Estrellas({ n }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-blue-600" aria-label={`${n} de 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={13} className={i <= n ? "fill-current" : "text-gray-300 dark:text-gray-600"} />
      ))}
    </span>
  );
}

function Canal({ activo, icon: Icon, titulo }) {
  return (
    <span
      title={`${titulo}: ${activo ? "puede recibir avisos" : "no disponible"}`}
      className={activo ? "text-blue-600 dark:text-blue-400" : "text-gray-300 dark:text-gray-600"}
    >
      <Icon size={16} aria-label={titulo} />
    </span>
  );
}

export default function DescuentoClientes() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState("todos");
  const [busca, setBusca] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [enviando, setEnviando] = useState(null); // user_id | "todos"
  const [aviso, setAviso] = useState("");

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/descuentos", { cache: "no-store" });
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

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (data?.usuarios || []).filter((u) => {
      if (filtro === "disponible" && !u.descuento_usable) return false;
      if (filtro === "usado" && u.descuento !== "usado") return false;
      if (filtro === "pendiente" && !["pendiente", "sin_activar"].includes(u.descuento)) return false;
      if (!q) return true;
      return `${u.nombre || ""} ${u.email || ""}`.toLowerCase().includes(q);
    });
  }, [data, filtro, busca]);

  async function enviar(payload, quien) {
    if (payload.todos && !confirm(`¿Avisar del ${data?.porcentaje}% a todos los que tienen el descuento disponible?`)) return;
    setEnviando(quien);
    setAviso("");
    try {
      const res = await fetch("/api/admin/descuentos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, mensaje }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "No se pudo enviar");
      const partes = [];
      if (d.web) partes.push(`${d.web} notificación${d.web === 1 ? "" : "es"} web`);
      if (d.app) partes.push(`${d.app} en la app`);
      if (d.email) partes.push(`${d.email} correo${d.email === 1 ? "" : "s"}`);
      setAviso(
        d.avisados
          ? `Avisados ${d.avisados}: ${partes.join(", ")}.` +
              (d.pendientes ? ` Quedan ${d.pendientes} por avisar: vuelve a pulsar el botón.` : "") +
              (d.omitidos ? ` ${d.omitidos} omitidos (ya avisados hace menos de 48 h).` : "")
          : d.omitidos
          ? `No se envió a nadie: ${d.omitidos} ya recibieron aviso hace menos de 48 h o no tienen descuento disponible.`
          : "No había a quién avisar."
      );
      await cargar();
    } catch (e) {
      setAviso(e.message);
    } finally {
      setEnviando(null);
    }
  }

  const r = data?.resumen;

  const textoWhatsApp = (u) =>
    (mensaje.trim() ||
      `Hola ${(u.nombre || "").split(" ")[0] || ""}, gracias por calificar a neurai.dev. Tienes ${data?.porcentaje}% de descuento en tu próxima compra. Inicia sesión con la misma cuenta y se aplica solo en el carrito al pagar con ePayco (Davipay). ¡Aprovéchalo! https://neurai.dev`).replace("Hola ,", "Hola,");

  async function abrirWhatsApp(u) {
    let tel = u.telefono;
    if (!tel) {
      const n = window.prompt(`WhatsApp de ${u.nombre || u.email} (con o sin 57):`);
      if (!n) return;
      const res = await fetch("/api/admin/descuentos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "telefono", userId: u.user_id, telefono: n }),
      });
      const d = await res.json();
      if (!res.ok) {
        setAviso(d.error || "No se pudo guardar el número");
        return;
      }
      tel = d.telefono;
      cargar();
    }
    window.open(`https://wa.me/${tel}?text=${encodeURIComponent(textoWhatsApp(u))}`, "_blank", "noopener");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-gray-900 dark:text-white">
            <Gift className="text-blue-600" /> Descuento {data?.porcentaje || 15}% para clientes que califican
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-gray-600 dark:text-gray-400">
            Personas que iniciaron sesión con Google o Facebook para calificar. Al aprobar su calificación
            reciben el descuento para una compra; desde aquí les avisas para animarlas a comprar.{" "}
            <Link href="/dashboard/calificaciones" className="text-blue-600 underline dark:text-blue-400">
              Aprobar calificaciones
            </Link>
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
            {[
              ["Registrados al calificar", r.total],
              ["Con descuento disponible", r.disponible],
              ["Ya lo usaron", r.usado],
              ["Calificación por aprobar", r.pendiente],
            ].map(([t, v]) => (
              <div key={t} className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
                <p className="text-sm text-gray-500 dark:text-gray-400">{t}</p>
                <p className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">{v}</p>
              </div>
            ))}
          </div>

          <p className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-900/20 dark:text-blue-100">
            <strong>Reglas:</strong> el descuento es de <strong>una sola compra</strong> por persona y solo se aplica
            pagando con <strong>ePayco (Davipay)</strong>. Al confirmarse el pago pasa a «Usado» y no se vuelve a
            activar. Nequi y los pedidos por WhatsApp no lo reciben.
          </p>

          <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-white">
              <Send size={18} className="text-blue-600" /> Enviar aviso del descuento
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Llega por notificación del navegador (si aceptaron), por la app móvil y por correo. Solo se avisa a quien
              tiene el descuento disponible. El envío masivo salta a quien ya recibió aviso hace menos de 48 h.
            </p>
            <label className="mt-3 block text-sm font-medium text-gray-700 dark:text-gray-300" htmlFor="msg-desc">
              Mensaje (opcional)
            </label>
            <textarea
              id="msg-desc"
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
              maxLength={200}
              rows={2}
              placeholder={`Gracias por calificarnos: tienes ${data.porcentaje}% de descuento en tu próxima compra (pagando con ePayco). Y ya puedes dejar tu WhatsApp en tu perfil para recibir noticias.`}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white p-2 text-sm text-gray-900 dark:border-gray-600 dark:bg-gray-900 dark:text-white"
            />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                onClick={() => enviar({ todos: true }, "todos")}
                disabled={!!enviando || !r.avisables}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {enviando === "todos" ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                Avisar a todos ({r.avisables})
              </button>
              {aviso && <p className="text-sm text-gray-700 dark:text-gray-300" role="status">{aviso}</p>}
            </div>
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {FILTROS.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setFiltro(f.id)}
                    className={`rounded-full px-3 py-1 text-sm ${
                      filtro === f.id
                        ? "bg-blue-600 text-white"
                        : "border border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
                    }`}
                  >
                    {f.titulo}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search size={16} className="absolute left-2.5 top-2.5 text-gray-400" />
                <input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar nombre o correo"
                  className="rounded-lg border border-gray-300 bg-white py-2 pl-8 pr-3 text-sm text-gray-900 dark:border-gray-600 dark:bg-gray-900 dark:text-white"
                />
              </div>
            </div>

            {lista.length === 0 ? (
              <p className="mt-6 text-sm text-gray-500">No hay usuarios en este filtro.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-gray-500 dark:text-gray-400">
                    <tr>
                      <th className="py-2 pr-3">Usuario</th>
                      <th className="py-2 pr-3">Calificación</th>
                      <th className="py-2 pr-3">Descuento</th>
                      <th className="py-2 pr-3">Canales</th>
                      <th className="py-2 pr-3">Último aviso</th>
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {lista.map((u) => (
                      <tr key={u.user_id} className="align-middle">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-3">
                            {u.foto ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={u.foto} alt="" className="h-9 w-9 rounded-full object-cover" />
                            ) : (
                              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-sm font-semibold text-blue-600 dark:bg-blue-900/40">
                                {(u.nombre || u.email || "?")[0].toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-medium text-gray-900 dark:text-white">{u.nombre || "Sin nombre"}</p>
                              <p className="truncate text-xs text-gray-500">{u.email || "Sin correo"}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <Estrellas n={u.calificacion || 0} />
                          <p className="text-xs text-gray-500">
                            {fecha(u.calificado_en)} · {u.tipo || "web"}
                          </p>
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              u.descuento_usable
                                ? "bg-blue-600 text-white"
                                : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200"
                            }`}
                          >
                            {DESCUENTO_TXT[u.descuento] || u.descuento}
                          </span>
                          {u.usado_at && <p className="mt-0.5 text-xs text-gray-500">Usado {fecha(u.usado_at)}</p>}
                        </td>
                        <td className="py-3 pr-3">
                          <div className="flex gap-2">
                            <Canal activo={u.canales.web > 0} icon={Bell} titulo="Notificación del navegador" />
                            <Canal activo={u.canales.app > 0} icon={Smartphone} titulo="App móvil" />
                            <Canal activo={u.canales.email} icon={Mail} titulo="Correo" />
                          </div>
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap text-gray-600 dark:text-gray-400">
                          {u.ultimo_aviso ? `${fecha(u.ultimo_aviso)} (${u.avisos})` : "Nunca"}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          {u.descuento_usable && (
                            <button
                              onClick={() => abrirWhatsApp(u)}
                              title={u.telefono ? `WhatsApp ${u.telefono}` : "Falta el número: se pide al pulsar"}
                              className="mr-2 inline-flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
                            >
                              <MessageCircle size={14} />
                              WhatsApp
                            </button>
                          )}
                          {u.descuento_usable && (
                            <button
                              onClick={() => enviar({ userIds: [u.user_id] }, u.user_id)}
                              disabled={!!enviando}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-600 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50 disabled:opacity-50 dark:hover:bg-blue-900/30"
                            >
                              {enviando === u.user_id ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                              Avisar
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-white">
              <Gift size={18} className="text-blue-600" /> Compras hechas con el descuento
            </h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {data.ventas.pagadas} pagada{data.ventas.pagadas === 1 ? "" : "s"} · vendido {COP.format(data.ventas.vendido)} ·
              descontado {COP.format(data.ventas.descontado)}. El detalle de cada pedido está en{" "}
              <Link href="/dashboard/pedidos" className="text-blue-600 underline dark:text-blue-400">Pedidos</Link>.
            </p>
            {data.compras.length === 0 ? (
              <p className="mt-4 text-sm text-gray-500">Todavía nadie ha usado el descuento.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-gray-500 dark:text-gray-400">
                    <tr>
                      <th className="py-2 pr-3">Pedido</th>
                      <th className="py-2 pr-3">Cliente</th>
                      <th className="py-2 pr-3 text-right">Descuento</th>
                      <th className="py-2 pr-3 text-right">Total pagado</th>
                      <th className="py-2 pr-3">Pago</th>
                      <th className="py-2 pr-3">Fecha</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {data.compras.map((c) => (
                      <tr key={c.numero_orden}>
                        <td className="py-2 pr-3 font-mono text-xs text-gray-700 dark:text-gray-300">{c.numero_orden}</td>
                        <td className="py-2 pr-3 text-gray-900 dark:text-white">
                          {c.customer_name}
                          <div className="text-xs text-gray-500">{c.customer_email}</div>
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums">−{COP.format(c.descuento_monto || 0)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums font-medium text-gray-900 dark:text-white">{COP.format(c.total || 0)}</td>
                        <td className="py-2 pr-3">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${c.estado_pago === "completado" ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200"}`}>
                            {PAGO_TXT[c.estado_pago] || c.estado_pago}
                          </span>
                        </td>
                        <td className="py-2 pr-3 whitespace-nowrap text-gray-600 dark:text-gray-400">{fecha(c.fecha_pago || c.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
