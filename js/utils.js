/**
 * Utilidades compartidas: formateo de moneda, fechas, plantillas WhatsApp y exportación .ics.
 */

const eurFormatter = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
});

export function formatEUR(cents) {
  return eurFormatter.format((Number(cents) || 0) / 100);
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDaysISO(baseIso, offsetDays) {
  const [y, m, d] = (baseIso || todayISO()).split("-").map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  dt.setDate(dt.getDate() + offsetDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

export function formatDateES(isoDate) {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  return dt.toLocaleDateString("es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function addMinutesToTime(hhmm, minutes) {
  const [h, m] = String(hhmm || "09:00").split(":").map(Number);
  const total = h * 60 + m + (Number(minutes) || 30);
  const nh = Math.floor(total / 60) % 24;
  const nm = total % 60;
  return `${String(nh).padStart(2, "0")}:${String(nm).padStart(2, "0")}`;
}

export function fillTemplate(template, vars) {
  let out = String(template || "");
  for (const [key, val] of Object.entries(vars || {})) {
    out = out.replaceAll(`{${key}}`, String(val ?? ""));
  }
  return out;
}

const ICS_STATUS_LABELS = {
  pending: "Pendiente",
  confirmed: "Confirmada",
  done: "Completada",
  cancelled: "Cancelada",
  noshow: "No-show",
};

function icsEscape(text) {
  return String(text || "")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function toIcsDateTime(isoDate, hhmm) {
  const datePart = String(isoDate || todayISO()).replace(/-/g, "");
  const [h, m] = String(hhmm || "09:00").split(":");
  return `${datePart}T${String(h).padStart(2, "0")}${String(m).padStart(2, "0")}00`;
}

/**
 * Genera contenido iCalendar (.ics) válido RFC 5545 para sincronizar con Google Calendar.
 */
export function buildIcsContent({ appointments, barbers, services, clients, salon }) {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Umpolung//Agenda Peluqueria//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsEscape(salon?.name || "Peluquería")}`,
  ];

  for (const appt of appointments) {
    const barber = barbers.find((b) => b.id === appt.barberId);
    const service = services.find((s) => s.id === appt.serviceId);
    const client = clients.find((c) => c.id === appt.clientId);
    const duration = service?.durationMin || 30;
    const endTime = addMinutesToTime(appt.start, duration);

    const summary = `${service?.name || "Cita"} - ${client?.name || "Cliente"} (${barber?.name || "Barbero"})`;
    const desc = `Profesional: ${barber?.name || "-"}\\nCliente: ${client?.name || "-"} (${client?.phone || "-"})\\nEstado: ${ICS_STATUS_LABELS[appt.status] || appt.status}`;

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${appt.id}@umpolung.app`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART:${toIcsDateTime(appt.date, appt.start)}`);
    lines.push(`DTEND:${toIcsDateTime(appt.date, endTime)}`);
    lines.push(`SUMMARY:${icsEscape(summary)}`);
    lines.push(`DESCRIPTION:${desc}`);
    lines.push(`LOCATION:${icsEscape(`${salon?.name || ""}, ${salon?.city || ""}`)}`);
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function downloadIcsFile(filename, content) {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
