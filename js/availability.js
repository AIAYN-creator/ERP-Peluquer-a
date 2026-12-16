/**
 * Disponibilidad: horario del salón, huecos libres y solapes entre citas.
 * La usan la agenda (nueva cita / editar), la página de reservas de clientes
 * y la vista de reservas del titular.
 */
import { todayISO, addDaysISO } from "./utils.js";

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export const STATUS_LABELS = {
  pending: "Pendiente",
  confirmed: "Confirmada",
  done: "Completada",
  cancelled: "Cancelada",
  noshow: "No-show",
};

export function toMinutes(hhmm) {
  const [h, m] = String(hhmm || "0:0").split(":").map(Number);
  return h * 60 + m;
}

export function fromMinutes(total) {
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function weekdayOf(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).getDay();
}

/** Tramos abiertos del día como pares [inicio, fin] en minutos. Vacío si cierra. */
export function getOpeningRanges(state, iso) {
  const hours = state.salon?.openingHours?.[DAY_KEYS[weekdayOf(iso)]];
  if (!Array.isArray(hours) || hours.length < 2) return [];
  const ranges = [];
  for (let i = 0; i + 1 < hours.length; i += 2) {
    ranges.push([toMinutes(hours[i]), toMinutes(hours[i + 1])]);
  }
  return ranges;
}

export function isOpenDay(state, iso) {
  return getOpeningRanges(state, iso).length > 0;
}

/** Texto del horario del día, p. ej. «09:30–14:00 y 16:30–20:30» o «Cerrado». */
export function describeOpeningHours(state, iso) {
  const ranges = getOpeningRanges(state, iso);
  if (!ranges.length) return "Cerrado";
  return ranges.map(([a, b]) => `${fromMinutes(a)}–${fromMinutes(b)}`).join(" y ");
}

function serviceDuration(state, serviceId) {
  return state.services.find((s) => s.id === serviceId)?.durationMin || 30;
}

/** ¿Cabe la cita entera dentro de un tramo abierto? */
export function isWithinOpeningHours(state, iso, start, durationMin) {
  const from = toMinutes(start);
  const to = from + durationMin;
  return getOpeningRanges(state, iso).some(([a, b]) => from >= a && to <= b);
}

/** Primera cita del mismo profesional que se solapa, o null. Ignora canceladas. */
export function findConflict(state, { barberId, date, start, durationMin, ignoreId = null }) {
  const from = toMinutes(start);
  const to = from + durationMin;
  return (
    state.appointments.find((a) => {
      if (a.id === ignoreId || a.barberId !== barberId || a.date !== date) return false;
      if (a.status === "cancelled") return false;
      const aFrom = toMinutes(a.start);
      const aTo = aFrom + serviceDuration(state, a.serviceId);
      return from < aTo && aFrom < to;
    }) || null
  );
}

function nowMinutes() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

/** Horas de inicio libres para un profesional y servicio en un día. */
export function getFreeSlots(state, { barberId, serviceId, date }) {
  const step = state.salon?.slotMinutes || 15;
  const duration = serviceDuration(state, serviceId);
  const minNotice = (state.bookingSettings?.minNoticeHours || 0) * 60;
  const today = todayISO();
  if (date < today) return [];
  const earliest = date === today ? nowMinutes() + minNotice : -1;

  const slots = [];
  for (const [a, b] of getOpeningRanges(state, date)) {
    for (let t = a; t + duration <= b; t += step) {
      if (t < earliest) continue;
      const start = fromMinutes(t);
      if (!findConflict(state, { barberId, date, start, durationMin: duration })) slots.push(start);
    }
  }
  return slots;
}

/** Profesionales activos que hacen ese servicio. */
export function barbersForService(state, serviceId) {
  return state.barbers
    .filter((b) => b.active && (!b.serviceIds || b.serviceIds.includes(serviceId)))
    .sort((a, b) => (a.order || 0) - (b.order || 0));
}

/**
 * Huecos para «cualquier profesional»: cada hora con el primer profesional libre.
 * Devuelve [{ start, barberId }].
 */
export function getFreeSlotsAnyBarber(state, { serviceId, date, barbers }) {
  const byStart = new Map();
  for (const barber of barbers) {
    for (const start of getFreeSlots(state, { barberId: barber.id, serviceId, date })) {
      if (!byStart.has(start)) byStart.set(start, barber.id);
    }
  }
  return [...byStart.entries()]
    .sort((x, y) => x[0].localeCompare(y[0]))
    .map(([start, barberId]) => ({ start, barberId }));
}

/** Próximos días abiertos dentro del margen de reserva del salón. */
export function getBookableDays(state, limit = 14) {
  const maxAhead = state.bookingSettings?.maxDaysAhead || 30;
  const days = [];
  for (let i = 0; i <= maxAhead && days.length < limit; i++) {
    const iso = addDaysISO(todayISO(), i);
    if (isOpenDay(state, iso)) days.push(iso);
  }
  return days;
}

/**
 * Comprueba una cita antes de guardarla. Devuelve { ok, conflict, outsideHours, closedDay, message }.
 */
export function validateAppointmentSlot(state, { barberId, serviceId, date, start, ignoreId = null }) {
  const durationMin = serviceDuration(state, serviceId);
  const conflict = findConflict(state, { barberId, date, start, durationMin, ignoreId });
  if (conflict) {
    const client = state.clients.find((c) => c.id === conflict.clientId);
    const barber = state.barbers.find((b) => b.id === barberId);
    return {
      ok: false,
      conflict,
      message: `${barber?.name || "Ese profesional"} ya tiene a ${client?.name || "otro cliente"} a las ${conflict.start}. Elige otra hora u otro profesional.`,
    };
  }
  if (!isOpenDay(state, date)) {
    return { ok: false, closedDay: true, message: "Ese día el salón está cerrado." };
  }
  if (!isWithinOpeningHours(state, date, start, durationMin)) {
    return {
      ok: false,
      outsideHours: true,
      message: `Queda fuera del horario de ese día (${describeOpeningHours(state, date)}).`,
    };
  }
  return { ok: true };
}
