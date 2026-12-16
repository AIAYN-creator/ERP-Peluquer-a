import { getState, saveState, nextId } from "../store.js";
import { todayISO, formatDateES, escapeHtml, fillTemplate } from "../utils.js";
import { STATUS_LABELS } from "../availability.js";
import { qrSvg } from "../qr.js";

let selectedApptForWa = null;

export function bookingPageUrl() {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}#reservar`;
}

export function renderBookingView(container, ctx) {
  const state = getState();
  const now = todayISO();
  const d = new Date();
  const nowHHMM = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const upcomingAppts = state.appointments
    .filter(
      (a) =>
        (a.status === "pending" || a.status === "confirmed") &&
        (a.date > now || (a.date === now && a.start >= nowHHMM))
    )
    .sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));

  if (!selectedApptForWa || !upcomingAppts.some((a) => a.id === selectedApptForWa)) {
    selectedApptForWa = upcomingAppts[0]?.id || null;
  }

  const waAppt = upcomingAppts.find((a) => a.id === selectedApptForWa);
  const waClient = waAppt ? state.clients.find((c) => c.id === waAppt.clientId) : null;
  const waBarber = waAppt ? state.barbers.find((b) => b.id === waAppt.barberId) : null;
  const waService = waAppt ? state.services.find((s) => s.id === waAppt.serviceId) : null;

  const waReminderText = waAppt
    ? fillTemplate(state.messageTemplates.reminder, {
        nombre: waClient?.name?.split(" ")[0] || "Cliente",
        salon: state.salon.name,
        fecha: formatDateES(waAppt.date),
        hora: waAppt.start,
        barbero: waBarber?.name || "",
        servicio: waService?.name || "",
      })
    : "";

  const ruleLabel = {
    whatsapp_code: "Los clientes nuevos confirman su número con un código por WhatsApp.",
    manual_approval: "Las reservas de clientes nuevos esperan a que las apruebes.",
    both: "Los clientes nuevos confirman su número y además esperan tu aprobación.",
  }[state.bookingSettings.newClientMode] || "Los clientes nuevos confirman su número por WhatsApp.";

  const blocked = state.clients.find((c) => c.blocked);
  const url = bookingPageUrl();

  container.innerHTML = `
    <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🗓️ Tu página de reservas</h2>
          <span class="badge badge-success">Sin comisiones</span>
        </div>
        <p style="margin:0 0 12px;">Tus clientes reservan desde el móvil, sin registrarse y solo en huecos libres de tu horario.</p>
        <div class="booking-share">
          <div class="booking-qr">${qrSvg(url, { sizePx: 150, label: "Código QR de la página de reservas" })}</div>
          <div style="display:flex;flex-direction:column;gap:8px;min-width:0;">
            <a class="btn btn-primary" href="#reservar" target="_blank" rel="noopener">📱 Abrir como cliente</a>
            <button type="button" class="btn btn-outline" id="btn-copy-booking-link">🔗 Copiar enlace</button>
            <button type="button" class="btn btn-accent" id="btn-open-qr-modal">🖨️ Cartel para el espejo</button>
          </div>
        </div>
        <ul class="booking-rules">
          <li>🛡️ ${escapeHtml(ruleLabel)}</li>
          <li>⚠️ Quien ya ha faltado ${state.bookingSettings.noShowAlertThreshold} vez o más entra como «Pendiente» para que lo revises.</li>
          <li>🚫 Los números bloqueados no pueden reservar online.</li>
          <li>⏱️ Con ${state.bookingSettings.minNoticeHours} h de antelación como mínimo y hasta ${state.bookingSettings.maxDaysAhead} días vista.</li>
        </ul>
        ${
          blocked
            ? `<p class="text-muted" style="font-size:0.82rem;margin:10px 0 0;">Para probarlo: reserva con el número de ${escapeHtml(blocked.name)} (${escapeHtml(blocked.phone)}), que está bloqueado.</p>`
            : ""
        }
      </section>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">💬 Recordatorios por WhatsApp</h2>
          <span class="badge badge-success">Sin coste por SMS</span>
        </div>
        ${
          upcomingAppts.length
            ? `
              <div class="form-field" style="margin-bottom:12px;">
                <label for="wa-appt-select">Cita a recordar</label>
                <select id="wa-appt-select" class="input">
                  ${upcomingAppts
                    .map((a) => {
                      const c = state.clients.find((x) => x.id === a.clientId);
                      return `<option value="${a.id}" ${a.id === selectedApptForWa ? "selected" : ""}>${formatDateES(a.date)} ${a.start} · ${escapeHtml(c?.name || "Cliente")} (${STATUS_LABELS[a.status] || a.status})</option>`;
                    })
                    .join("")}
                </select>
              </div>
              <div class="wa-preview">${escapeHtml(waReminderText)}</div>
              <p class="text-muted" style="font-size:0.8rem;margin:10px 0 6px;">Así le llega al cliente el día antes. Prueba qué pasa cuando responde:</p>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-primary btn-sm" id="btn-wa-confirm">✅ Responde «Sí»</button>
                <button type="button" class="btn btn-danger btn-sm" id="btn-wa-cancel">❌ Responde «No»</button>
              </div>
            `
            : `<p class="text-muted">No hay citas próximas pendientes o confirmadas.</p>`
        }
      </section>
    </div>

    <!-- Cartel imprimible para espejo y mostrador -->
    <div class="modal-backdrop" id="modal-qr" role="dialog" aria-modal="true" aria-labelledby="modal-qr-title">
      <div class="modal-dialog" style="text-align:center;">
        <div class="modal-header">
          <h3 class="modal-title" id="modal-qr-title">Cartel para espejo y mostrador</h3>
          <button type="button" class="btn btn-outline btn-sm" id="btn-close-qr" aria-label="Cerrar">✕</button>
        </div>
        <div class="qr-poster">
          <h4 style="margin:0 0 6px;font-size:1.25rem;">${escapeHtml(state.salon.name)}</h4>
          <p style="font-size:0.95rem;margin:0 0 12px;">Escanea y reserva tu próxima cita en 30 segundos</p>
          ${qrSvg(url, { sizePx: 220, label: "Código QR de la página de reservas" })}
          <div class="text-muted" style="font-size:0.78rem;margin-top:10px;">Sin registrarte · Recordatorio por WhatsApp</div>
        </div>
        <div style="display:flex;justify-content:center;gap:10px;margin-top:16px;">
          <button type="button" class="btn btn-primary" id="btn-print-qr">🖨️ Imprimir cartel</button>
        </div>
      </div>
    </div>
  `;

  bindBookingEvents(ctx, waAppt);
}

function bindBookingEvents(ctx, waAppt) {
  const container = document.getElementById("main-content");
  if (!container) return;

  document.getElementById("wa-appt-select")?.addEventListener("change", (e) => {
    selectedApptForWa = e.target.value;
    ctx.render();
  });


  container.onclick = (e) => {
    if (e.target.closest("#btn-wa-confirm") && waAppt) {
      const state = getState();
      const target = state.appointments.find((a) => a.id === waAppt.id);
      if (target) {
        target.status = "confirmed";
        state.messages.unshift({ id: nextId("msg"), clientId: target.clientId, type: "confirmation", sentAt: new Date().toISOString() });
        saveState();
        ctx.render();
        ctx.toast("Cliente confirmó por WhatsApp → Agenda actualizada a Confirmada");
      }
      return;
    }

    if (e.target.closest("#btn-wa-cancel") && waAppt) {
      const state = getState();
      const target = state.appointments.find((a) => a.id === waAppt.id);
      if (target) target.status = "cancelled";
      state.messages.unshift({ id: nextId("msg"), clientId: waAppt.clientId, type: "cancellation", sentAt: new Date().toISOString() });
      saveState();
      ctx.render();
      ctx.toast("Cliente canceló por WhatsApp → Cita marcada como Cancelada");
      return;
    }

    if (e.target.closest("#btn-copy-booking-link")) {
      const url = bookingPageUrl();
      if (!navigator.clipboard) {
        ctx.toast(url);
        return;
      }
      navigator.clipboard.writeText(url).then(
        () => ctx.toast("Enlace copiado: pégalo en tu WhatsApp, Instagram o Google"),
        () => ctx.toast(url)
      );
      return;
    }

    if (e.target.closest("#btn-open-qr-modal")) {
      document.getElementById("modal-qr")?.classList.add("is-open");
      return;
    }
    if (e.target.closest("#btn-close-qr") || e.target.id === "modal-qr") {
      document.getElementById("modal-qr")?.classList.remove("is-open");
      return;
    }
    if (e.target.closest("#btn-print-qr")) {
      document.body.classList.add("printing-qr");
      window.addEventListener("afterprint", () => document.body.classList.remove("printing-qr"), { once: true });
      window.print();
      return;
    }
  };
}
