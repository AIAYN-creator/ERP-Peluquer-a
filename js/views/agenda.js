import { getState, saveState, nextId, getCurrentUser, isOwnerSession, can } from "../store.js";
import { getContrastText } from "../theme.js";
import {
  todayISO,
  addDaysISO,
  formatDateES,
  addMinutesToTime,
  formatEUR,
  escapeHtml,
  buildIcsContent,
  downloadIcsFile,
} from "../utils.js";
import { findMatchingVoucher, checkoutAppointment } from "./pos.js";
import { validateAppointmentSlot, describeOpeningHours } from "../availability.js";

const STATUS_META = {
  pending: { label: "Pendiente", cls: "badge-warning" },
  confirmed: { label: "Confirmada", cls: "badge-primary" },
  done: { label: "Completada", cls: "badge-success" },
  cancelled: { label: "Cancelada", cls: "badge" },
  noshow: { label: "No-show", cls: "badge-danger" },
};

const CHANNEL_LABELS = {
  whatsapp: "WhatsApp",
  booksy: "Booksy",
  autocita: "Autocita",
  qr: "QR salón",
  telefono: "Teléfono",
};

let selectedDate = null; // se fija al primer render (hoy o el próximo día con citas)
let viewMode = "day"; // "day" | "week" | "month"
let weekBarberFilter = "all";
let dayBarberFilter = null; // null = sin decidir: el empleado ve lo suyo, el titular todo
let filterOwnerId = null; // de quién era la sesión cuando se fijó el filtro
let editingApptId = null;
let forceOutsideHours = false;

/** Al abrir la agenda: hoy si hay citas; si no, el próximo día con citas (máx. 14 días). */
function initialAgendaDate(state) {
  const today = todayISO();
  for (let i = 0; i <= 14; i++) {
    const iso = addDaysISO(today, i);
    if (state.appointments.some((a) => a.date === iso && a.status !== "cancelled")) return iso;
  }
  return today;
}

/** Filtro de profesional en la vista Día: cada empleado empieza viendo solo su columna. */
function ensureDayFilter() {
  const me = getCurrentUser();
  if (filterOwnerId !== me?.id) {
    filterOwnerId = me?.id || null;
    dayBarberFilter = isOwnerSession() ? "all" : me?.id || "all";
    weekBarberFilter = dayBarberFilter;
  }
}

function parseISODate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

function toISODate(dt) {
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function getWeekDates(iso) {
  const dt = parseISODate(iso);
  const day = dt.getDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(dt);
  monday.setDate(dt.getDate() + diffToMon);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return toISODate(d);
  });
}

function getMonthCells(iso) {
  const dt = parseISODate(iso);
  const year = dt.getFullYear();
  const month = dt.getMonth();
  const first = new Date(year, month, 1, 12, 0, 0);
  const startDay = first.getDay() === 0 ? 6 : first.getDay() - 1; // 0=Mon..6=Sun
  const start = new Date(first);
  start.setDate(first.getDate() - startDay);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return { iso: toISODate(d), dayNum: d.getDate(), inMonth: d.getMonth() === month };
  });
}

function shiftPeriod(dir) {
  if (viewMode === "day") {
    selectedDate = addDaysISO(selectedDate, dir);
  } else if (viewMode === "week") {
    selectedDate = addDaysISO(selectedDate, dir * 7);
  } else {
    const dt = parseISODate(selectedDate);
    dt.setMonth(dt.getMonth() + dir);
    selectedDate = toISODate(dt);
  }
}

function getPeriodLabel() {
  if (viewMode === "day") return formatDateES(selectedDate);
  if (viewMode === "week") {
    const wk = getWeekDates(selectedDate);
    return `${formatDateES(wk[0])} – ${formatDateES(wk[6])}`;
  }
  return parseISODate(selectedDate).toLocaleDateString("es-ES", { month: "long", year: "numeric" });
}

function getApptsForExport(state, onlyMine) {
  const me = getCurrentUser();
  let datesSet = null;
  if (viewMode === "day") {
    datesSet = new Set([selectedDate]);
  } else if (viewMode === "week") {
    datesSet = new Set(getWeekDates(selectedDate));
  } else {
    const prefix = selectedDate.slice(0, 7);
    return state.appointments.filter(
      (a) => a.date.startsWith(prefix) && a.status !== "cancelled" && (!onlyMine || a.barberId === me?.id)
    );
  }
  return state.appointments.filter(
    (a) => datesSet.has(a.date) && a.status !== "cancelled" && (!onlyMine || a.barberId === me?.id)
  );
}

function renderApptCard(appt, barber, state) {
  const client = state.clients.find((c) => c.id === appt.clientId);
  const service = state.services.find((s) => s.id === appt.serviceId);
  const st = STATUS_META[appt.status] || STATUS_META.pending;
  const endTime = addMinutesToTime(appt.start, service?.durationMin || 30);
  const canEdit = can("manage_appointments");

  return `
    <article class="appt-card" style="border-left-color:${barber.color};">
      <div class="appt-card-top">
        <span>${escapeHtml(appt.start)} – ${escapeHtml(endTime)}</span>
        <span class="badge ${st.cls}">${st.label}</span>
      </div>
      <div style="font-weight:700;">${escapeHtml(client?.name || "Cliente")}</div>
      <div class="text-muted" style="font-size:0.86rem;">
        ${escapeHtml(service?.name || "Servicio")} · ${formatEUR(service?.priceCents || 0)}
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
        <span class="badge">${CHANNEL_LABELS[appt.channel] || appt.channel}</span>
        ${appt.paymentMethod ? `<span class="badge badge-success">💶 ${escapeHtml(appt.paymentMethod)}</span>` : ""}
        ${appt.voucherId && !appt.paymentMethod ? `<span class="badge badge-accent">🎟️ Bono</span>` : ""}
        ${client && client.noShowCount > 0 ? `<span class="badge badge-danger">⚠️ ${client.noShowCount} no-show</span>` : ""}
      </div>
      ${
        canEdit
          ? `<div class="appt-actions">
              ${
                appt.status === "pending"
                  ? `<button type="button" class="btn btn-primary btn-sm" data-appt-status="${appt.id}:confirmed">Confirmar</button>`
                  : appt.status === "confirmed"
                    ? `<button type="button" class="btn btn-primary btn-sm" data-appt-pay="${appt.id}">Hecha · cobrar</button>`
                    : ""
              }
              <button type="button" class="btn btn-outline btn-sm" data-appt-edit="${appt.id}" aria-label="Más opciones de la cita de ${escapeHtml(client?.name || "cliente")}">Más…</button>
            </div>`
          : ""
      }
    </article>
  `;
}

function renderBarberFilter(activeBarbers, current, attr) {
  const me = getCurrentUser();
  return `
    <div class="barber-filter" role="group" aria-label="Filtrar por profesional">
      <span class="text-muted" style="font-size:0.85rem;font-weight:600;">Ver:</span>
      <button type="button" class="btn btn-sm ${current === "all" ? "btn-primary" : "btn-outline"}" ${attr}="all">Todos</button>
      ${activeBarbers
        .map(
          (b) => `<button type="button" class="btn btn-sm ${current === b.id ? "btn-primary" : "btn-outline"}" ${attr}="${b.id}">${b.id === me?.id ? "Mis citas" : escapeHtml(b.name)}</button>`
        )
        .join("")}
    </div>
  `;
}

function renderDayBody(state, activeBarbers) {
  const dayAppts = state.appointments.filter((a) => a.date === selectedDate);
  const me = getCurrentUser();
  const ordered = [...activeBarbers].sort((a, b) => (a.id === me?.id ? -1 : b.id === me?.id ? 1 : 0));
  const visible = dayBarberFilter === "all" ? ordered : ordered.filter((b) => b.id === dayBarberFilter);
  const hours = describeOpeningHours(state, selectedDate);
  const columnsHtml = visible
    .map((barber) => {
      const colAppts = dayAppts
        .filter((a) => a.barberId === barber.id)
        .sort((a, b) => a.start.localeCompare(b.start));

      return `
        <section class="agenda-col">
          <header class="agenda-col-header" style="background:${barber.color};color:${getContrastText(barber.color)};">
            <span>${escapeHtml(barber.name)}</span>
            <span class="badge" style="background:rgba(255,255,255,0.2);color:inherit;">${colAppts.length} citas</span>
          </header>
          <div class="agenda-col-body">
            ${
              colAppts.length
                ? colAppts.map((a) => renderApptCard(a, barber, state)).join("")
                : `<p class="text-muted" style="font-size:0.88rem;margin:8px 0;">${hours === "Cerrado" ? "El salón cierra este día." : "Sin citas para este día."}</p>`
            }
          </div>
        </section>
      `;
    })
    .join("");

  return `
    ${renderBarberFilter(activeBarbers, dayBarberFilter, "data-day-barber")}
    <p class="text-muted agenda-hours">Horario: ${escapeHtml(hours)}</p>
    <div class="agenda-board ${visible.length === 1 ? "is-single" : ""}">${columnsHtml || `<div class="card"><p class="text-muted">No hay profesionales activos.</p></div>`}</div>`;
}

function renderWeekBody(state, activeBarbers) {
  const weekDates = getWeekDates(selectedDate);
  const today = todayISO();

  const filterBar = renderBarberFilter(activeBarbers, weekBarberFilter, "data-week-barber");

  const colsHtml = weekDates
    .map((iso) => {
      const dayAppts = state.appointments
        .filter(
          (a) =>
            a.date === iso &&
            a.status !== "cancelled" &&
            (weekBarberFilter === "all" || a.barberId === weekBarberFilter)
        )
        .sort((a, b) => a.start.localeCompare(b.start));

      const eventsHtml = dayAppts
        .map((a) => {
          const client = state.clients.find((c) => c.id === a.clientId);
          const barber = state.barbers.find((b) => b.id === a.barberId);
          const service = state.services.find((s) => s.id === a.serviceId);
          const st = STATUS_META[a.status] || STATUS_META.pending;
          return `
            <button type="button" class="week-event" style="border-left-color:${barber?.color || "var(--primary)"};" data-appt-edit="${a.id}">
              <div style="display:flex;justify-content:space-between;gap:4px;font-weight:700;">
                <span>${escapeHtml(a.start)}</span>
                <span style="opacity:0.75;">${escapeHtml(barber?.name || "")}</span>
              </div>
              <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(client?.name || "Cliente")}</div>
              <div class="text-muted" style="font-size:0.72rem;display:flex;justify-content:space-between;gap:4px;">
                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(service?.name || "")}</span>
                <span>${st.label}</span>
              </div>
            </button>
          `;
        })
        .join("");

      return `
        <section class="week-day-col">
          <header class="week-day-head ${iso === today ? "is-today" : ""}" data-jump-day="${iso}" style="cursor:pointer;">
            <span>${formatDateES(iso)}</span>
            <span>${dayAppts.length}</span>
          </header>
          <div class="week-day-body">
            ${eventsHtml || `<span class="text-muted" style="font-size:0.78rem;">Libre</span>`}
          </div>
        </section>
      `;
    })
    .join("");

  return `${filterBar}<div class="week-grid">${colsHtml}</div>`;
}

function renderMonthBody(state) {
  const cells = getMonthCells(selectedDate);
  const today = todayISO();
  const weekdays = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
    .map((d) => `<div class="month-weekday">${d}</div>`)
    .join("");

  const cellsHtml = cells
    .map((cell) => {
      const dayAppts = state.appointments
        .filter((a) => a.date === cell.iso && a.status !== "cancelled")
        .sort((a, b) => a.start.localeCompare(b.start));

      const visibleDots = dayAppts.slice(0, 12).map((a) => {
        const barber = state.barbers.find((b) => b.id === a.barberId);
        return `<span class="cal-dot" style="background:${barber?.color || "var(--primary)"};" title="${escapeHtml(a.start)} ${escapeHtml(barber?.name || "")}"></span>`;
      });
      const extra = dayAppts.length > 12 ? `<span class="text-muted" style="font-size:0.7rem;">+${dayAppts.length - 12}</span>` : "";

      return `
        <button
          type="button"
          class="month-cell ${cell.inMonth ? "" : "is-outside"} ${cell.iso === today ? "is-today" : ""}"
          data-jump-day="${cell.iso}"
        >
          <div style="display:flex;justify-content:space-between;align-items:center;width:100%;">
            <strong>${cell.dayNum}</strong>
            ${dayAppts.length ? `<span class="text-muted" style="font-size:0.72rem;">${dayAppts.length}</span>` : ""}
          </div>
          <div class="dot-row">${visibleDots.join("")}${extra}</div>
        </button>
      `;
    })
    .join("");

  return `
    <div class="card" style="padding:14px;">
      <div class="month-grid" style="margin-bottom:6px;">${weekdays}</div>
      <div class="month-grid">${cellsHtml}</div>
      <div class="text-muted" style="font-size:0.8rem;margin-top:10px;">
        1 punto = 1 cita (color de cada profesional). Toca cualquier día para abrir su agenda en detalle.
      </div>
    </div>
  `;
}

export function renderAgendaView(container, ctx) {
  const state = getState();
  if (!selectedDate) selectedDate = initialAgendaDate(state);
  ensureDayFilter();
  const activeBarbers = state.barbers
    .filter((b) => b.active)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  let bodyHtml = "";
  if (viewMode === "day") bodyHtml = renderDayBody(state, activeBarbers);
  else if (viewMode === "week") bodyHtml = renderWeekBody(state, activeBarbers);
  else bodyHtml = renderMonthBody(state);

  container.innerHTML = `
    <div class="view-toolbar">
      <div class="toolbar-group">
        <div class="segmented" role="group" aria-label="Modo de vista">
          <button type="button" class="${viewMode === "day" ? "is-active" : ""}" data-agenda-mode="day">Día</button>
          <button type="button" class="${viewMode === "week" ? "is-active" : ""}" data-agenda-mode="week">Semana</button>
          <button type="button" class="${viewMode === "month" ? "is-active" : ""}" data-agenda-mode="month">Mes</button>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="agenda-prev-day">◀</button>
        <input type="date" class="input" id="agenda-date-input" value="${selectedDate}" style="width:auto;">
        <button type="button" class="btn btn-outline btn-sm" id="agenda-next-day">▶</button>
        <button type="button" class="btn btn-outline btn-sm" id="agenda-today">Hoy</button>
        <span class="badge" style="text-transform:capitalize;">${escapeHtml(getPeriodLabel())}</span>
      </div>
      <div class="toolbar-group">
        ${
          isOwnerSession()
            ? `<button type="button" class="btn btn-outline btn-sm" id="btn-export-day-ics">
                📅 Empresa (.ics)
              </button>
              <button type="button" class="btn btn-outline btn-sm" id="btn-export-my-ics">
                📅 Mis citas (.ics)
              </button>`
            : `<button type="button" class="btn btn-outline btn-sm" id="btn-export-my-ics">
                📅 Mi agenda (.ics)
              </button>`
        }
        ${
          can("manage_appointments")
            ? `<button type="button" class="btn btn-primary" id="btn-new-appt">+ Nueva cita</button>`
            : ""
        }
      </div>
    </div>

    ${bodyHtml}

    <div class="modal-backdrop" id="modal-appt" role="dialog" aria-modal="true">
      <div class="modal-dialog" style="max-width:540px;">
        <div class="modal-header">
          <h3 class="modal-title" id="modal-appt-title">Nueva cita</h3>
          <button type="button" class="btn btn-outline btn-sm" id="btn-close-appt-modal">✕</button>
        </div>
        <form id="appt-form">
          <div class="form-grid">
            <div class="form-field">
              <label for="appt-client">Cliente</label>
              <select id="appt-client" class="input" required></select>
            </div>
            <div class="form-field">
              <label for="appt-barber">Profesional</label>
              <select id="appt-barber" class="input" required></select>
            </div>
            <div class="form-field">
              <label for="appt-service">Servicio</label>
              <select id="appt-service" class="input" required></select>
            </div>
            <div class="form-field">
              <label for="appt-channel">Canal</label>
              <select id="appt-channel" class="input">
                <option value="whatsapp">WhatsApp</option>
                <option value="autocita">Autocita</option>
                <option value="qr">QR salón</option>
                <option value="telefono">Teléfono</option>
                <option value="booksy">Booksy</option>
              </select>
            </div>
            <div class="form-field">
              <label for="appt-date">Fecha</label>
              <input type="date" id="appt-date" class="input" required>
            </div>
            <div class="form-field">
              <label for="appt-start">Hora</label>
              <input type="time" id="appt-start" class="input" required>
            </div>
          </div>
          <div class="form-field" style="margin-top:12px;">
            <label for="appt-status">Estado</label>
            <select id="appt-status" class="input">
              <option value="confirmed">Confirmada</option>
              <option value="pending">Pendiente</option>
              <option value="done">Completada</option>
              <option value="cancelled">Cancelada</option>
              <option value="noshow">No-show</option>
            </select>
          </div>
          <div id="appt-form-error" class="form-error" role="alert"></div>
          <div class="modal-actions">
            <button type="button" class="btn btn-outline btn-sm" id="btn-appt-ics" title="Descargar la cita para Google Calendar o el calendario del móvil">📅 Añadir a calendario</button>
            <span style="flex:1;"></span>
            <button type="button" class="btn btn-danger" id="btn-delete-appt">Eliminar</button>
            <button type="submit" class="btn btn-primary">Guardar cita</button>
          </div>
        </form>
      </div>
    </div>

    <div class="modal-backdrop" id="modal-agenda-pay" role="dialog" aria-modal="true">
      <div class="modal-dialog">
        <div class="modal-header">
          <h3 class="modal-title">¿Cómo pagó?</h3>
          <button type="button" class="btn btn-outline btn-sm" id="btn-close-agenda-pay">✕</button>
        </div>
        <div id="agenda-pay-body"></div>
      </div>
    </div>
  `;

  bindAgendaEvents(ctx);
}

function openPayModal(apptId) {
  const state = getState();
  const appt = state.appointments.find((a) => a.id === apptId);
  if (!appt) return;

  const client = state.clients.find((c) => c.id === appt.clientId);
  const service = state.services.find((s) => s.id === appt.serviceId);
  const barber = state.barbers.find((b) => b.id === appt.barberId);
  const voucher = findMatchingVoucher(state, appt.clientId, appt.serviceId);
  const remaining = voucher ? voucher.sessionsTotal - voucher.sessionsUsed : 0;

  document.getElementById("agenda-pay-body").innerHTML = `
    <p style="margin:0 0 14px;">
      <strong>${escapeHtml(client?.name || "Cliente")}</strong> · ${escapeHtml(service?.name || "Servicio")}<br>
      <span class="text-muted">Atendido por ${escapeHtml(barber?.name || "")} · Total: <strong>${formatEUR(service?.priceCents || 0)}</strong></span>
    </p>
    <div style="display:flex;flex-direction:column;gap:8px;">
      ${
        voucher
          ? `<button type="button" class="btn btn-accent" data-agenda-pay-confirm="${appt.id}:Bono:${voucher.id}">
              🎟️ Canjear 1 sesión de bono (quedan ${remaining})
            </button>`
          : ""
      }
      <button type="button" class="btn btn-primary" data-agenda-pay-confirm="${appt.id}:Tarjeta:">💳 Tarjeta</button>
      <button type="button" class="btn btn-outline" data-agenda-pay-confirm="${appt.id}:Efectivo:">💵 Efectivo</button>
      <button type="button" class="btn btn-outline" data-agenda-pay-confirm="${appt.id}:Bizum:">📲 Bizum</button>
      <button type="button" class="btn btn-outline btn-sm" data-appt-status="${appt.id}:done" style="margin-top:4px;">Completar sin registrar cobro</button>
    </div>
  `;
  document.getElementById("modal-agenda-pay").classList.add("is-open");
}

function openApptModal(apptId = null) {
  const state = getState();
  editingApptId = apptId;
  const appt = apptId ? state.appointments.find((a) => a.id === apptId) : null;

  const modal = document.getElementById("modal-appt");
  const title = document.getElementById("modal-appt-title");
  if (title) title.textContent = appt ? "Editar cita" : "Nueva cita";
  forceOutsideHours = false;
  const errorEl = document.getElementById("appt-form-error");
  if (errorEl) errorEl.textContent = "";
  const deleteBtn = document.getElementById("btn-delete-appt");
  if (deleteBtn) deleteBtn.hidden = !appt;
  const icsBtn = document.getElementById("btn-appt-ics");
  if (icsBtn) icsBtn.hidden = !(appt && (isOwnerSession() || appt.barberId === getCurrentUser()?.id));

  const clientSel = document.getElementById("appt-client");
  const barberSel = document.getElementById("appt-barber");
  const serviceSel = document.getElementById("appt-service");

  clientSel.innerHTML = state.clients
    .map((c) => `<option value="${c.id}">${escapeHtml(c.name)} (${escapeHtml(c.phone)})</option>`)
    .join("");
  barberSel.innerHTML = state.barbers
    .filter((b) => b.active)
    .sort((a, b) => a.order - b.order)
    .map((b) => `<option value="${b.id}">${escapeHtml(b.name)}</option>`)
    .join("");
  serviceSel.innerHTML = state.services
    .filter((s) => s.active)
    .map((s) => `<option value="${s.id}">${escapeHtml(s.name)} · ${s.durationMin} min (${formatEUR(s.priceCents)})</option>`)
    .join("");

  document.getElementById("appt-date").value = appt ? appt.date : selectedDate;
  document.getElementById("appt-start").value = appt ? appt.start : "10:00";
  document.getElementById("appt-start").step = String((state.salon.slotMinutes || 15) * 60);
  document.getElementById("appt-channel").value = appt ? appt.channel : "whatsapp";
  document.getElementById("appt-status").value = appt ? appt.status : "confirmed";

  if (appt) {
    clientSel.value = appt.clientId;
    barberSel.value = appt.barberId;
    serviceSel.value = appt.serviceId;
  } else if (!isOwnerSession()) {
    barberSel.value = getCurrentUser()?.id || barberSel.value;
  }

  modal.classList.add("is-open");
}

function bindAgendaEvents(ctx) {
  const container = document.getElementById("main-content");
  if (!container) return;

  container.onclick = (e) => {
    const modeBtn = e.target.closest("[data-agenda-mode]");
    if (modeBtn) {
      viewMode = modeBtn.getAttribute("data-agenda-mode");
      ctx.render();
      return;
    }

    const dayBarberBtn = e.target.closest("[data-day-barber]");
    if (dayBarberBtn) {
      dayBarberFilter = dayBarberBtn.getAttribute("data-day-barber");
      weekBarberFilter = dayBarberFilter;
      ctx.render();
      return;
    }

    if (e.target.closest("#btn-appt-ics") && editingApptId) {
      const state = getState();
      const appt = state.appointments.find((a) => a.id === editingApptId);
      if (appt) {
        const ics = buildIcsContent({
          appointments: [appt],
          barbers: state.barbers,
          services: state.services,
          clients: state.clients,
          salon: state.salon,
        });
        downloadIcsFile(`cita-${appt.id}.ics`, ics);
        ctx.toast("Cita descargada: ábrela para añadirla a tu calendario");
      }
      return;
    }

    const weekBarberBtn = e.target.closest("[data-week-barber]");
    if (weekBarberBtn) {
      weekBarberFilter = weekBarberBtn.getAttribute("data-week-barber");
      dayBarberFilter = weekBarberFilter;
      ctx.render();
      return;
    }

    const jumpBtn = e.target.closest("[data-jump-day]");
    if (jumpBtn) {
      selectedDate = jumpBtn.getAttribute("data-jump-day");
      viewMode = "day";
      ctx.render();
      return;
    }

    if (e.target.closest("#agenda-prev-day")) {
      shiftPeriod(-1);
      ctx.render();
      return;
    }
    if (e.target.closest("#agenda-next-day")) {
      shiftPeriod(1);
      ctx.render();
      return;
    }
    if (e.target.closest("#agenda-today")) {
      selectedDate = todayISO();
      ctx.render();
      return;
    }
    if (e.target.closest("#btn-new-appt")) {
      openApptModal(null);
      return;
    }
    if (e.target.closest("#btn-close-appt-modal") || e.target.id === "modal-appt") {
      document.getElementById("modal-appt")?.classList.remove("is-open");
      return;
    }
    if (e.target.closest("#btn-export-day-ics") && isOwnerSession()) {
      const state = getState();
      const appts = getApptsForExport(state, false);
      if (!appts.length) {
        ctx.toast("No hay citas en este periodo para exportar.");
        return;
      }
      const ics = buildIcsContent({
        appointments: appts,
        barbers: state.barbers,
        services: state.services,
        clients: state.clients,
        salon: state.salon,
      });
      downloadIcsFile(`empresa-${viewMode}-${selectedDate}.ics`, ics);
      ctx.toast(`Exportadas ${appts.length} citas de toda la empresa (.ics)`);
      return;
    }

    if (e.target.closest("#btn-export-my-ics")) {
      const state = getState();
      const me = getCurrentUser();
      const appts = getApptsForExport(state, true);
      if (!appts.length) {
        ctx.toast("No tienes citas en este periodo para exportar.");
        return;
      }
      const ics = buildIcsContent({
        appointments: appts,
        barbers: state.barbers,
        services: state.services,
        clients: state.clients,
        salon: state.salon,
      });
      downloadIcsFile(`agenda-${me?.name?.toLowerCase() || "mia"}-${viewMode}-${selectedDate}.ics`, ics);
      ctx.toast(`Exportadas ${appts.length} citas de ${me?.name || "tu agenda"} (.ics)`);
      return;
    }

    const icsBtn = e.target.closest("[data-appt-ics]");
    if (icsBtn) {
      const state = getState();
      const appt = state.appointments.find((a) => a.id === icsBtn.getAttribute("data-appt-ics"));
      if (appt) {
        const ics = buildIcsContent({
          appointments: [appt],
          barbers: state.barbers,
          services: state.services,
          clients: state.clients,
          salon: state.salon,
        });
        downloadIcsFile(`cita-${appt.id}.ics`, ics);
        ctx.toast("Archivo .ics descargado para Google Calendar");
      }
      return;
    }

    const statusBtn = e.target.closest("[data-appt-status]");
    if (statusBtn && can("manage_appointments")) {
      document.getElementById("modal-agenda-pay")?.classList.remove("is-open");
      const [apptId, nextStatus] = statusBtn.getAttribute("data-appt-status").split(":");
      const state = getState();
      const appt = state.appointments.find((a) => a.id === apptId);
      if (appt) {
        const prev = appt.status;
        appt.status = nextStatus;
        if (nextStatus === "noshow" && prev !== "noshow") {
          const client = state.clients.find((c) => c.id === appt.clientId);
          if (client) client.noShowCount = (client.noShowCount || 0) + 1;
        }
        saveState();
        ctx.render();
        ctx.toast(`Cita actualizada a "${STATUS_META[nextStatus]?.label || nextStatus}"`);
      }
      return;
    }

    const payBtn = e.target.closest("[data-appt-pay]");
    if (payBtn && can("use_pos")) {
      openPayModal(payBtn.getAttribute("data-appt-pay"));
      return;
    }

    if (e.target.closest("#btn-close-agenda-pay") || e.target.id === "modal-agenda-pay") {
      document.getElementById("modal-agenda-pay")?.classList.remove("is-open");
      return;
    }

    const payConfirm = e.target.closest("[data-agenda-pay-confirm]");
    if (payConfirm && can("use_pos")) {
      const [apptId, method, voucherId] = payConfirm.getAttribute("data-agenda-pay-confirm").split(":");
      const res = checkoutAppointment(apptId, { method, voucherId: voucherId || null });
      document.getElementById("modal-agenda-pay")?.classList.remove("is-open");
      if (res.ok) ctx.render();
      ctx.toast(res.message);
      return;
    }

    const editBtn = e.target.closest("[data-appt-edit]");
    if (editBtn && can("manage_appointments")) {
      openApptModal(editBtn.getAttribute("data-appt-edit"));
      return;
    }

    if (e.target.closest("#btn-delete-appt") && editingApptId) {
      const state = getState();
      state.appointments = state.appointments.filter((a) => a.id !== editingApptId);
      saveState();
      document.getElementById("modal-appt")?.classList.remove("is-open");
      ctx.render();
      ctx.toast("Cita eliminada");
    }
  };

  const dateInput = document.getElementById("agenda-date-input");
  if (dateInput) {
    dateInput.onchange = () => {
      if (dateInput.value) {
        selectedDate = dateInput.value;
        ctx.render();
      }
    };
  }

  const form = document.getElementById("appt-form");
  if (form) {
    form.oninput = () => {
      forceOutsideHours = false;
      const errorEl = document.getElementById("appt-form-error");
      if (errorEl) errorEl.textContent = "";
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      const state = getState();
      const payload = {
        clientId: document.getElementById("appt-client").value,
        barberId: document.getElementById("appt-barber").value,
        serviceId: document.getElementById("appt-service").value,
        channel: document.getElementById("appt-channel").value,
        date: document.getElementById("appt-date").value,
        start: document.getElementById("appt-start").value,
        status: document.getElementById("appt-status").value,
      };
      const errorEl = document.getElementById("appt-form-error");
      const isActive = payload.status === "pending" || payload.status === "confirmed";
      if (isActive) {
        const check = validateAppointmentSlot(state, { ...payload, ignoreId: editingApptId });
        if (!check.ok) {
          if (check.conflict || !forceOutsideHours) {
            if (errorEl) {
              errorEl.textContent = check.conflict
                ? check.message
                : `${check.message} Si aun así quieres apuntarla, pulsa «Guardar cita» otra vez.`;
            }
            if (!check.conflict) forceOutsideHours = true;
            return;
          }
        }
      }
      if (editingApptId) {
        const existing = state.appointments.find((a) => a.id === editingApptId);
        if (existing) {
          if (payload.status === "noshow" && existing.status !== "noshow") {
            const client = state.clients.find((c) => c.id === existing.clientId);
            if (client) client.noShowCount = (client.noShowCount || 0) + 1;
          }
          Object.assign(existing, payload);
        }
      } else {
        state.appointments.push({ id: nextId("cit"), ...payload, voucherId: null });
      }
      selectedDate = payload.date;
      saveState();
      document.getElementById("modal-appt")?.classList.remove("is-open");
      ctx.render();
      ctx.toast(editingApptId ? "Cita actualizada" : "Cita creada en agenda");
    };
  }
}
