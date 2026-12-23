"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useUser } from "@clerk/nextjs";

// Comisiones por producto: el admin registra el pago completo de cada producto
// vendido, el porcentaje que le cobran y queda guardado el valor descontado y el
// neto. El porcentaje por defecto se edita arriba y se puede cambiar en cada registro.

const formatoPesos = (v) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", minimumFractionDigits: 0 }).format(
    Math.round(Number(v) || 0)
  );

const formatoFecha = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" })
    : "";

const hoyLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const mesActual = () => hoyLocal().slice(0, 7);

const aFechaInput = (iso) => {
  if (!iso) return hoyLocal();
  const d = new Date(iso);
  if (isNaN(d)) return hoyLocal();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Mediodía local para que la fecha no se corra de día al pasar a UTC
const deFechaInput = (valor) => (valor ? new Date(`${valor}T12:00:00`).toISOString() : new Date().toISOString());

const calcular = (pagado, porcentaje) => {
  const p = Math.round(Number(pagado) || 0);
  const comision = Math.round((p * (Number(porcentaje) || 0)) / 100);
  return { pagado: p, comision, neto: p - comision };
};

const ETIQUETA_ORIGEN = { venta: "Venta en tienda", orden: "Pedido online", manual: "Manual" };

const formularioVacio = (config) => ({
  origen: "manual",
  referencia_id: "",
  referencia_label: "",
  producto_id: "",
  producto_nombre: "",
  cantidad: 1,
  valor_pagado: "",
  porcentaje: config?.porcentaje ?? 0,
  concepto: config?.concepto ?? "",
  metodo_pago: "",
  fecha_pago: hoyLocal(),
  notas: "",
});

const input =
  "w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 py-2 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500";
const etiqueta = "block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1";
const tarjeta = "bg-white dark:bg-gray-800 rounded-lg shadow p-6";

export default function ComisionesPage() {
  const { isLoaded, isSignedIn } = useUser();

  const [config, setConfig] = useState({ porcentaje: 0, concepto: "" });
  const [configEdit, setConfigEdit] = useState({ porcentaje: "0", concepto: "" });
  const [guardandoConfig, setGuardandoConfig] = useState(false);

  const [mes, setMes] = useState(mesActual());
  const [registros, setRegistros] = useState([]);
  const [totales, setTotales] = useState({ registros: 0, valor_pagado: 0, valor_comision: 0, valor_neto: 0 });
  const [pendientes, setPendientes] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [form, setForm] = useState(formularioVacio());
  const [pendienteSel, setPendienteSel] = useState("");
  const [editandoId, setEditandoId] = useState(null);
  const [guardando, setGuardando] = useState(false);

  const [mensaje, setMensaje] = useState(null); // { tipo: 'ok' | 'error', texto }

  const avisar = (tipo, texto) => {
    setMensaje({ tipo, texto });
    if (tipo === "ok") setTimeout(() => setMensaje(null), 4000);
  };

  const cargarRegistros = useCallback(async () => {
    const res = await fetch(`/api/admin/comisiones?mes=${mes}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Error cargando registros");
    setRegistros(data.registros || []);
    setTotales(data.totales || { registros: 0, valor_pagado: 0, valor_comision: 0, valor_neto: 0 });
  }, [mes]);

  const cargarPendientes = useCallback(async () => {
    const res = await fetch(`/api/admin/comisiones/pendientes?dias=90`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Error cargando ventas");
    setPendientes(data.pendientes || []);
  }, []);

  // Configuración (solo una vez)
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    (async () => {
      try {
        const res = await fetch("/api/admin/comisiones/config");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Error cargando configuración");
        setConfig(data);
        setConfigEdit({ porcentaje: String(data.porcentaje ?? 0), concepto: data.concepto || "" });
        setForm((f) => (f.valor_pagado === "" && !f.producto_nombre ? formularioVacio(data) : f));
      } catch (e) {
        avisar("error", e.message);
      }
    })();
  }, [isLoaded, isSignedIn]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    setCargando(true);
    Promise.all([cargarRegistros(), cargarPendientes()])
      .catch((e) => avisar("error", e.message))
      .finally(() => setCargando(false));
  }, [isLoaded, isSignedIn, cargarRegistros, cargarPendientes]);

  const vistaPrevia = useMemo(() => calcular(form.valor_pagado, form.porcentaje), [form.valor_pagado, form.porcentaje]);

  const cambiar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  const elegirPendiente = (e) => {
    const clave = e.target.value;
    setPendienteSel(clave);
    if (!clave) {
      setForm(formularioVacio(config));
      return;
    }
    const p = pendientes.find((x) => `${x.origen}|${x.referencia_id}` === clave);
    if (!p) return;
    setForm({
      ...formularioVacio(config),
      origen: p.origen,
      referencia_id: p.referencia_id,
      referencia_label: p.referencia_label || "",
      producto_id: p.producto_id || "",
      producto_nombre: p.producto_nombre,
      cantidad: p.cantidad,
      valor_pagado: String(Math.round(p.valor_pagado)),
      metodo_pago: p.metodo_pago || "",
      fecha_pago: aFechaInput(p.fecha_pago),
    });
  };

  const cancelarEdicion = () => {
    setEditandoId(null);
    setPendienteSel("");
    setForm(formularioVacio(config));
  };

  const guardarConfig = async (e) => {
    e.preventDefault();
    const pct = Number(configEdit.porcentaje);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      avisar("error", "El porcentaje debe estar entre 0 y 100");
      return;
    }
    setGuardandoConfig(true);
    try {
      const res = await fetch("/api/admin/comisiones/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ porcentaje: pct, concepto: configEdit.concepto }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo guardar");
      setConfig(data);
      // Si el formulario no se ha tocado, toma el nuevo porcentaje
      if (!editandoId) setForm((f) => ({ ...f, porcentaje: data.porcentaje, concepto: f.concepto || data.concepto }));
      avisar("ok", "Porcentaje por defecto guardado");
    } catch (err) {
      avisar("error", err.message);
    } finally {
      setGuardandoConfig(false);
    }
  };

  const guardarRegistro = async (e) => {
    e.preventDefault();
    if (!form.producto_nombre.trim()) return avisar("error", "Escribe el nombre del producto");
    if (!(Number(form.valor_pagado) > 0)) return avisar("error", "El valor pagado debe ser mayor a 0");
    const pct = Number(form.porcentaje);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return avisar("error", "El porcentaje debe estar entre 0 y 100");

    setGuardando(true);
    try {
      const cuerpo = {
        ...form,
        cantidad: Number(form.cantidad) || 1,
        valor_pagado: Number(form.valor_pagado),
        porcentaje: pct,
        fecha_pago: deFechaInput(form.fecha_pago),
      };
      const res = await fetch(editandoId ? `/api/admin/comisiones?id=${editandoId}` : "/api/admin/comisiones", {
        method: editandoId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo guardar");
      avisar("ok", editandoId ? "Registro actualizado" : "Pago y comisión registrados");
      cancelarEdicion();
      await Promise.all([cargarRegistros(), cargarPendientes()]);
    } catch (err) {
      avisar("error", err.message);
    } finally {
      setGuardando(false);
    }
  };

  const editar = (r) => {
    setEditandoId(r.id);
    setPendienteSel("");
    setForm({
      origen: r.origen,
      referencia_id: r.referencia_id || "",
      referencia_label: r.referencia_label || "",
      producto_id: r.producto_id || "",
      producto_nombre: r.producto_nombre,
      cantidad: r.cantidad,
      valor_pagado: String(Math.round(r.valor_pagado)),
      porcentaje: r.porcentaje,
      concepto: r.concepto || "",
      metodo_pago: r.metodo_pago || "",
      fecha_pago: aFechaInput(r.fecha_pago),
      notas: r.notas || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const eliminar = async (r) => {
    if (!window.confirm(`¿Eliminar el registro de «${r.producto_nombre}»?`)) return;
    try {
      const res = await fetch(`/api/admin/comisiones?id=${r.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo eliminar");
      if (editandoId === r.id) cancelarEdicion();
      avisar("ok", "Registro eliminado");
      await Promise.all([cargarRegistros(), cargarPendientes()]);
    } catch (err) {
      avisar("error", err.message);
    }
  };

  if (!isLoaded || !isSignedIn) return <div className="p-6">Cargando...</div>;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Comisiones por producto</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Registra el pago completo de cada producto, el porcentaje que te cobran y lo que te queda neto.
          </p>
        </div>

        {mensaje && (
          <div
            className={`p-4 rounded-lg border ${
              mensaje.tipo === "ok"
                ? "bg-green-50 dark:bg-green-900/30 border-green-300 dark:border-green-700 text-green-800 dark:text-green-300"
                : "bg-red-50 dark:bg-red-900/30 border-red-300 dark:border-red-700 text-red-800 dark:text-red-300"
            }`}
          >
            {mensaje.texto}
          </div>
        )}

        {/* Porcentaje por defecto */}
        <form onSubmit={guardarConfig} className={tarjeta}>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Porcentaje por defecto</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className={etiqueta} htmlFor="cfg-pct">
                Porcentaje que se cobra (%)
              </label>
              <input
                id="cfg-pct"
                type="number"
                min="0"
                max="100"
                step="0.01"
                className={input}
                value={configEdit.porcentaje}
                onChange={(e) => setConfigEdit((c) => ({ ...c, porcentaje: e.target.value }))}
              />
            </div>
            <div>
              <label className={etiqueta} htmlFor="cfg-concepto">
                Quién lo cobra (opcional)
              </label>
              <input
                id="cfg-concepto"
                type="text"
                maxLength={80}
                placeholder="Ej: ePayco, datáfono, plataforma"
                className={input}
                value={configEdit.concepto}
                onChange={(e) => setConfigEdit((c) => ({ ...c, concepto: e.target.value }))}
              />
            </div>
            <button
              type="submit"
              disabled={guardandoConfig}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium"
            >
              {guardandoConfig ? "Guardando..." : "Guardar porcentaje"}
            </button>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-3">
            Se usa para llenar cada registro nuevo. Puedes cambiarlo en un registro sin tocar este valor.
          </p>
        </form>

        {/* Registrar pago */}
        <form onSubmit={guardarRegistro} className={tarjeta}>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            {editandoId ? "Editar registro" : "Registrar pago y comisión"}
          </h2>

          {!editandoId && (
            <div className="mb-4">
              <label className={etiqueta} htmlFor="pendiente">
                Producto vendido (ventas y pedidos online de los últimos 90 días sin registrar)
              </label>
              <select id="pendiente" className={input} value={pendienteSel} onChange={elegirPendiente}>
                <option value="">Registro manual</option>
                {pendientes.map((p) => (
                  <option key={`${p.origen}|${p.referencia_id}`} value={`${p.origen}|${p.referencia_id}`}>
                    {formatoFecha(p.fecha_pago)} · {ETIQUETA_ORIGEN[p.origen]} {p.referencia_label} · {p.producto_nombre}
                    {p.cantidad > 1 ? ` x${p.cantidad}` : ""} · {formatoPesos(p.valor_pagado)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-2">
              <label className={etiqueta} htmlFor="producto">
                Producto
              </label>
              <input
                id="producto"
                type="text"
                className={input}
                value={form.producto_nombre}
                onChange={cambiar("producto_nombre")}
                disabled={Boolean(editandoId) || form.origen !== "manual"}
                required
              />
            </div>
            <div>
              <label className={etiqueta} htmlFor="cantidad">
                Cantidad
              </label>
              <input
                id="cantidad"
                type="number"
                min="1"
                className={input}
                value={form.cantidad}
                onChange={cambiar("cantidad")}
                disabled={Boolean(editandoId) || form.origen !== "manual"}
              />
            </div>
            <div>
              <label className={etiqueta} htmlFor="fecha">
                Fecha del pago
              </label>
              <input id="fecha" type="date" className={input} value={form.fecha_pago} onChange={cambiar("fecha_pago")} />
            </div>
            <div>
              <label className={etiqueta} htmlFor="valor">
                Pago completo (COP)
              </label>
              <input
                id="valor"
                type="number"
                min="1"
                step="1"
                className={input}
                value={form.valor_pagado}
                onChange={cambiar("valor_pagado")}
                required
              />
            </div>
            <div>
              <label className={etiqueta} htmlFor="pct">
                Porcentaje (%)
              </label>
              <input
                id="pct"
                type="number"
                min="0"
                max="100"
                step="0.01"
                className={input}
                value={form.porcentaje}
                onChange={cambiar("porcentaje")}
                required
              />
            </div>
            <div>
              <label className={etiqueta} htmlFor="concepto">
                Quién lo cobra
              </label>
              <input
                id="concepto"
                type="text"
                maxLength={80}
                className={input}
                value={form.concepto}
                onChange={cambiar("concepto")}
              />
            </div>
            <div>
              <label className={etiqueta} htmlFor="notas">
                Notas
              </label>
              <input id="notas" type="text" maxLength={500} className={input} value={form.notas} onChange={cambiar("notas")} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
            <div className="rounded-lg bg-gray-50 dark:bg-gray-700/50 p-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">Pago completo</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{formatoPesos(vistaPrevia.pagado)}</p>
            </div>
            <div className="rounded-lg bg-red-50 dark:bg-red-900/20 p-4">
              <p className="text-sm text-red-700 dark:text-red-300">Se descuenta ({Number(form.porcentaje) || 0}%)</p>
              <p className="text-2xl font-bold text-red-700 dark:text-red-300">- {formatoPesos(vistaPrevia.comision)}</p>
            </div>
            <div className="rounded-lg bg-green-50 dark:bg-green-900/20 p-4">
              <p className="text-sm text-green-700 dark:text-green-300">Te queda</p>
              <p className="text-2xl font-bold text-green-700 dark:text-green-300">{formatoPesos(vistaPrevia.neto)}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 mt-6">
            <button
              type="submit"
              disabled={guardando}
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium"
            >
              {guardando ? "Guardando..." : editandoId ? "Guardar cambios" : "Registrar"}
            </button>
            {(editandoId || pendienteSel) && (
              <button
                type="button"
                onClick={cancelarEdicion}
                className="px-5 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 font-medium"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>

        {/* Historial */}
        <div className={tarjeta}>
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Registros</h2>
            <div className="flex items-center gap-2">
              <label htmlFor="mes" className="text-sm text-gray-600 dark:text-gray-400">
                Mes
              </label>
              <input id="mes" type="month" className={input} value={mes} onChange={(e) => setMes(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">Pagos completos ({totales.registros})</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{formatoPesos(totales.valor_pagado)}</p>
            </div>
            <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">Total descontado</p>
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">{formatoPesos(totales.valor_comision)}</p>
            </div>
            <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">Total neto</p>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">{formatoPesos(totales.valor_neto)}</p>
            </div>
          </div>

          {cargando ? (
            <div className="text-center py-10">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto" />
            </div>
          ) : registros.length === 0 ? (
            <p className="text-center py-10 text-gray-500 dark:text-gray-400">No hay registros en este mes.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-600 dark:text-gray-400 border-b border-gray-200 dark:border-gray-700">
                    <th className="py-2 pr-4">Fecha</th>
                    <th className="py-2 pr-4">Producto</th>
                    <th className="py-2 pr-4">Origen</th>
                    <th className="py-2 pr-4 text-right">Pago completo</th>
                    <th className="py-2 pr-4 text-right">%</th>
                    <th className="py-2 pr-4 text-right">Descontado</th>
                    <th className="py-2 pr-4 text-right">Neto</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody>
                  {registros.map((r) => (
                    <tr key={r.id} className="border-b border-gray-100 dark:border-gray-700/60 text-gray-900 dark:text-gray-100">
                      <td className="py-2 pr-4 whitespace-nowrap">{formatoFecha(r.fecha_pago)}</td>
                      <td className="py-2 pr-4">
                        {r.producto_nombre}
                        {r.cantidad > 1 ? ` x${r.cantidad}` : ""}
                        {r.concepto && <span className="block text-xs text-gray-500 dark:text-gray-400">{r.concepto}</span>}
                      </td>
                      <td className="py-2 pr-4 whitespace-nowrap">
                        {ETIQUETA_ORIGEN[r.origen] || r.origen}
                        {r.referencia_label && (
                          <span className="block text-xs text-gray-500 dark:text-gray-400">{r.referencia_label}</span>
                        )}
                      </td>
                      <td className="py-2 pr-4 text-right whitespace-nowrap">{formatoPesos(r.valor_pagado)}</td>
                      <td className="py-2 pr-4 text-right">{Number(r.porcentaje)}%</td>
                      <td className="py-2 pr-4 text-right whitespace-nowrap text-red-600 dark:text-red-400">
                        - {formatoPesos(r.valor_comision)}
                      </td>
                      <td className="py-2 pr-4 text-right whitespace-nowrap font-semibold text-green-600 dark:text-green-400">
                        {formatoPesos(r.valor_neto)}
                      </td>
                      <td className="py-2 whitespace-nowrap text-right">
                        <button type="button" onClick={() => editar(r)} className="text-blue-600 dark:text-blue-400 hover:underline mr-3">
                          Editar
                        </button>
                        <button type="button" onClick={() => eliminar(r)} className="text-red-600 dark:text-red-400 hover:underline">
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
