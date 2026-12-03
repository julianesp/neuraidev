// Avisos de días con descuento: un modal al entrar al sitio, una vez al día,
// mientras la fecha esté dentro de la ventana de aviso. Para agregar otro día,
// añadir un objeto a DESCUENTOS_FECHA. Las fechas son de calendario en Colombia.
//
//   fecha        día del descuento
//   avisarDesde  primer día en que se muestra el aviso (inclusive)
//   porcentaje   % que se anuncia
//
// OJO: esto solo AVISA. El descuento real se configura como campaña en
// /dashboard/ofertas (productos y fechas).
import { fechaColombia } from "@/lib/temporadas";

export const DESCUENTOS_FECHA = [
  {
    id: "2026-12-07",
    fecha: { anio: 2026, mes: 12, dia: 7 },
    avisarDesde: { anio: 2026, mes: 12, dia: 3 }, // desde que se anuncia
    porcentaje: 15,
  },
  {
    id: "2026-12-24",
    fecha: { anio: 2026, mes: 12, dia: 24 },
    avisarDesde: { anio: 2026, mes: 12, dia: 21 }, // 3 días antes
    porcentaje: 15,
  },
];

const DIA_MS = 24 * 60 * 60 * 1000;
const aUTC = ({ anio, mes, dia }) => Date.UTC(anio, mes - 1, dia);

export const claveDia = ({ anio, mes, dia }) =>
  `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;

/** Días que faltan para la fecha (0 = hoy, 1 = mañana). */
export function diasFaltan(descuento, hoy = fechaColombia()) {
  return Math.round((aUTC(descuento.fecha) - aUTC(hoy)) / DIA_MS);
}

/** Descuento a avisar hoy (el más próximo) o null. */
export function descuentoParaAvisar(hoy = fechaColombia()) {
  const activos = DESCUENTOS_FECHA.filter(
    (d) => aUTC(hoy) >= aUTC(d.avisarDesde) && aUTC(hoy) <= aUTC(d.fecha)
  );
  activos.sort((a, b) => aUTC(a.fecha) - aUTC(b.fecha));
  return activos[0] || null;
}

/** «lunes 7 de diciembre» */
export function fechaLarga(descuento) {
  const f = descuento.fecha;
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(Date.UTC(f.anio, f.mes - 1, f.dia)));
}
