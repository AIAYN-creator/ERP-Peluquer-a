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

let selectedDate = todayISO();
let editingApptId = null;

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
              ${appt.status === "pending" ? `<button type="button" class="btn btn-outline btn-sm" data-appt-status="${appt.id}:confirmed">Confirmar</button>` : ""}
              ${appt.status !== "done" && appt.status !== "cancelled" ? `<button type="button" class="btn btn-primary btn-sm" data-appt-pay="${appt.id}">Hecha</button>` : ""}
              ${appt.status !== "noshow" && appt.status !== "done" && appt.status !== "cancelled" ? `<button type="button" class="btn btn-outline btn-sm" data-appt-status="${appt.id}:noshow">No-show</button>` : ""}
              <button type="button" class="btn btn-outline btn-sm" data-appt-edit="${appt.id}">Editar</button>
              ${
                isOwnerSession() || appt.barberId === getCurrentUser()?.id
                  ? `<button type="button" class="btn btn-outline btn-sm" data-appt-ics="${appt.id}" title="Descargar .ics para Google Calendar">📅 .ics</button>`
                  : ""
              }
            </div>`
          : ""
      }
    </article>
  `;
}

export function renderAgendaView(container, ctx) {
  const state = getState();
  const activeBarbers = state.barbers
    .filter((b) => b.active)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const dayAppts = state.appointments.filter((a) => a.date === selectedDate);

  const columnsHtml = activeBarbers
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
                : `<p class="text-muted" style="font-size:0.88rem;margin:8px 0;">Sin citas para este día.</p>`
            }
          </div>
        </section>
      `;
    })
    .join("");

  container.innerHTML = `
    <div class="view-toolbar">
      <div class="toolbar-group">
        <button type="button" class="btn btn-outline btn-sm" id="agenda-prev-day">◀</button>
        <input type="date" class="input" id="agenda-date-input" value="${selectedDate}" style="width:auto;">
        <button type="button" class="btn btn-outline btn-sm" id="agenda-next-day">▶</button>
        <button type="button" class="btn btn-outline btn-sm" id="agenda-today">Hoy (${formatDateES(todayISO())})</button>
      </div>
      <div class="toolbar-group">
        ${
          isOwnerSession()
            ? `<button type="button" class="btn btn-outline" id="btn-export-day-ics">
                📅 Exportar toda la empresa (.ics)
              </button>
              <button type="button" class="btn btn-outline btn-sm" id="btn-export-my-ics">
                📅 Solo mis citas (.ics)
              </button>`
            : `<button type="button" class="btn btn-outline" id="btn-export-my-ics">
                📅 Exportar mi agenda (.ics)
              </button>`
        }
        ${
          can("manage_appointments")
            ? `<button type="button" class="btn btn-primary" id="btn-new-appt">+ Nueva cita</button>`
            : ""
        }
      </div>
    </div>

    <div class="agenda-board">
      ${columnsHtml || `<div class="card"><p class="text-muted">No hay profesionales activos.</p></div>`}
    </div>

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
          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
            ${editingApptId ? `<button type="button" class="btn btn-danger" id="btn-delete-appt">Eliminar</button>` : ""}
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
  document.getElementById("appt-channel").value = appt ? appt.channel : "whatsapp";
  document.getElementById("appt-status").value = appt ? appt.status : "confirmed";

  if (appt) {
    clientSel.value = appt.clientId;
    barberSel.value = appt.barberId;
    serviceSel.value = appt.serviceId;
  }

  modal.classList.add("is-open");
}

function bindAgendaEvents(ctx) {
  const container = document.getElementById("main-content");
  if (!container) return;

  container.onclick = (e) => {
    if (e.target.closest("#agenda-prev-day")) {
      selectedDate = addDaysISO(selectedDate, -1);
      ctx.render();
      return;
    }
    if (e.target.closest("#agenda-next-day")) {
      selectedDate = addDaysISO(selectedDate, 1);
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
      const dayAppts = state.appointments.filter((a) => a.date === selectedDate);
      if (!dayAppts.length) {
        ctx.toast("No hay citas ese día para exportar.");
        return;
      }
      const ics = buildIcsContent({
        appointments: dayAppts,
        barbers: state.barbers,
        services: state.services,
        clients: state.clients,
        salon: state.salon,
      });
      downloadIcsFile(`empresa-${selectedDate}.ics`, ics);
      ctx.toast(`Exportadas ${dayAppts.length} citas de toda la empresa (.ics)`);
      return;
    }

    if (e.target.closest("#btn-export-my-ics")) {
      const state = getState();
      const me = getCurrentUser();
      const myAppts = state.appointments.filter(
        (a) => a.date === selectedDate && a.barberId === me?.id
      );
      if (!myAppts.length) {
        ctx.toast("No tienes citas ese día para exportar.");
        return;
      }
      const ics = buildIcsContent({
        appointments: myAppts,
        barbers: state.barbers,
        services: state.services,
        clients: state.clients,
        salon: state.salon,
      });
      downloadIcsFile(`agenda-${me?.name?.toLowerCase() || "mia"}-${selectedDate}.ics`, ics);
      ctx.toast(`Exportadas ${myAppts.length} citas de ${me?.name || "tu agenda"} (.ics)`);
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
      if (editingApptId) {
        const existing = state.appointments.find((a) => a.id === editingApptId);
        if (existing) Object.assign(existing, payload);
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
