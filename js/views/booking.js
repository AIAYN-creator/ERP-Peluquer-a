import { getState, saveState, nextId } from "../store.js";
import { getContrastText } from "../theme.js";
import { todayISO, formatDateES, formatEUR, escapeHtml, fillTemplate } from "../utils.js";

let selectedSkillFilter = "all";
let selectedApptForWa = null;
let pendingOtpBooking = null;

function generateQrSvg(seedText) {
  const size = 21;
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const cells = [];
  const isFinder = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      let dark = false;
      if (isFinder(r, c)) {
        const lr = r >= size - 7 ? r - (size - 7) : r;
        const lc = c >= size - 7 ? c - (size - 7) : c;
        dark = lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
      } else {
        hash ^= (r * 31 + c * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        dark = (hash >>> 0) % 2 === 0;
      }
      if (dark) {
        cells.push(`<rect x="${c}" y="${r}" width="1" height="1" fill="#0B132B"/>`);
      }
    }
  }
  return `<svg viewBox="0 0 ${size} ${size}" width="180" height="180" style="background:#fff;padding:10px;border-radius:12px;border:1px solid var(--border);" role="img" aria-label="Código QR de reserva">${cells.join("")}</svg>`;
}

export function renderBookingView(container, ctx) {
  const state = getState();
  const upcomingAppts = state.appointments
    .filter((a) => a.status === "pending" || a.status === "confirmed")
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

  const activeBarbers = state.barbers
    .filter((b) => b.active)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const filteredBarbers =
    selectedSkillFilter === "all"
      ? activeBarbers
      : activeBarbers.filter((b) => (b.skills || []).some((s) => s.skillId === selectedSkillFilter));

  const barberCardsHtml = filteredBarbers
    .map((b) => {
      const skHtml = (b.skills || [])
        .map((bs) => {
          const sk = state.skills.find((s) => s.id === bs.skillId);
          return sk ? `<span class="skill-chip">${escapeHtml(sk.emoji || "")} ${escapeHtml(sk.name)}</span>` : "";
        })
        .join("");
      return `
        <div class="card" style="padding:14px;border-top:4px solid ${b.color};">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
            <span class="avatar" style="background:${b.color};color:${getContrastText(b.color)};">${escapeHtml(b.name.slice(0, 2).toUpperCase())}</span>
            <div>
              <strong>${escapeHtml(b.name)}</strong>
              <div class="text-muted" style="font-size:0.8rem;">${b.acceptsNewClients ? "Acepta nuevos" : "Solo habituales"}</div>
            </div>
          </div>
          <p class="text-muted" style="font-size:0.84rem;margin:0 0 8px;">${escapeHtml(b.bio || "")}</p>
          <div class="chip-list">${skHtml}</div>
        </div>
      `;
    })
    .join("");

  const ruleLabel = {
    whatsapp_code: "Código WhatsApp para nuevos",
    manual_approval: "Aprobación manual para nuevos",
    both: "Código WhatsApp + Aprobación manual",
  }[state.bookingSettings.newClientMode] || "Código WhatsApp";

  container.innerHTML = `
    <div class="view-toolbar">
      <h2 class="card-title" style="font-size:1.2rem;">📱 WhatsApp, Autocita anti-troll y QR de salón</h2>
      <button type="button" class="btn btn-accent" id="btn-open-qr-modal">🖨️ Ver / Imprimir QR del salón</button>
    </div>

    <div class="grid-2">
      <!-- Simulador WhatsApp -->
      <section class="card">
        <div class="card-header">
          <h3 class="card-title">💬 Recordatorios por WhatsApp (UTF-8)</h3>
          <span class="badge badge-success">Sin SMS · Con tildes</span>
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
                      return `<option value="${a.id}" ${a.id === selectedApptForWa ? "selected" : ""}>${formatDateES(a.date)} ${a.start} · ${escapeHtml(c?.name || "Cliente")} (${a.status})</option>`;
                    })
                    .join("")}
                </select>
              </div>
              <div class="wa-preview">${escapeHtml(waReminderText)}
<div style="margin-top:8px;font-size:0.78rem;opacity:0.75;">Enviado con ${escapeHtml(state.brand.saasName)}</div></div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
                <button type="button" class="btn btn-primary btn-sm" id="btn-wa-confirm">✅ Simular respuesta "Sí" (Confirmar)</button>
                <button type="button" class="btn btn-danger btn-sm" id="btn-wa-cancel">❌ Simular respuesta "No" (Cancelar)</button>
              </div>
            `
            : `<p class="text-muted">No hay citas pendientes o confirmadas para simular.</p>`
        }
      </section>

      <!-- Simulador Autocita Anti-Troll -->
      <section class="card">
        <div class="card-header">
          <h3 class="card-title">🛡️ Simulador de Autocita Anti-Troll</h3>
          <span class="badge badge-primary">${ruleLabel}</span>
        </div>

        <div class="form-field" style="margin-bottom:10px;">
          <label for="booking-skill-filter">Filtrar profesional por especialidad</label>
          <select id="booking-skill-filter" class="input">
            <option value="all">Todas las especialidades</option>
            ${state.skills
              .map((sk) => `<option value="${sk.id}" ${selectedSkillFilter === sk.id ? "selected" : ""}>${escapeHtml(sk.emoji || "")} ${escapeHtml(sk.name)}</option>`)
              .join("")}
          </select>
        </div>

        <form id="self-booking-form">
          <div class="form-grid">
            <div class="form-field">
              <label for="bk-barber">Elige profesional</label>
              <select id="bk-barber" class="input" required>
                ${filteredBarbers.map((b) => `<option value="${b.id}">${escapeHtml(b.name)}</option>`).join("")}
              </select>
            </div>
            <div class="form-field">
              <label for="bk-service">Servicio</label>
              <select id="bk-service" class="input" required>
                ${state.services
                  .filter((s) => s.active)
                  .map((s) => `<option value="${s.id}">${escapeHtml(s.name)} (${formatEUR(s.priceCents)})</option>`)
                  .join("")}
              </select>
            </div>
            <div class="form-field">
              <label for="bk-date">Fecha</label>
              <input type="date" id="bk-date" class="input" value="${todayISO()}" required>
            </div>
            <div class="form-field">
              <label for="bk-start">Hora</label>
              <input type="time" id="bk-start" class="input" value="18:00" required>
            </div>
            <div class="form-field">
              <label for="bk-name">Tu nombre</label>
              <input type="text" id="bk-name" class="input" placeholder="Ej. Carlos López" required>
            </div>
            <div class="form-field">
              <label for="bk-phone">Tu WhatsApp</label>
              <input type="text" id="bk-phone" class="input" placeholder="+34 611 111 107 (bloqueado) o nuevo" required>
            </div>
          </div>
          <div id="bk-feedback" style="margin-top:10px;"></div>
          <div style="display:flex;justify-content:flex-end;margin-top:12px;">
            <button type="submit" class="btn btn-primary">Solicitar cita</button>
          </div>
        </form>
      </section>
    </div>

    <section style="margin-top:20px;">
      <h3 class="card-title" style="margin-bottom:12px;">¿Con quién quieres reservar? (Fichas visibles para clientes nuevos)</h3>
      <div class="grid-3">${barberCardsHtml}</div>
    </section>

    <!-- Modal OTP WhatsApp para cliente nuevo -->
    <div class="modal-backdrop" id="modal-otp" role="dialog" aria-modal="true">
      <div class="modal-dialog">
        <div class="modal-header">
          <h3 class="modal-title">Verificación anti-troll por WhatsApp</h3>
          <button type="button" class="btn btn-outline btn-sm" id="btn-close-otp">✕</button>
        </div>
        <div id="otp-wa-bubble" class="wa-preview" style="margin-bottom:12px;"></div>
        <form id="otp-form">
          <div class="form-field">
            <label for="otp-input">Introduce el código de 4 dígitos</label>
            <input type="text" id="otp-input" class="input" maxlength="4" placeholder="Código" required>
          </div>
          <div id="otp-error" style="color:var(--danger);font-size:0.85rem;margin-top:6px;"></div>
          <div style="display:flex;justify-content:flex-end;margin-top:14px;">
            <button type="submit" class="btn btn-primary">Verificar y reservar</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal QR imprimible para espejo/mostrador -->
    <div class="modal-backdrop" id="modal-qr" role="dialog" aria-modal="true">
      <div class="modal-dialog" style="text-align:center;">
        <div class="modal-header">
          <h3 class="modal-title">QR para espejo y mostrador</h3>
          <button type="button" class="btn btn-outline btn-sm" id="btn-close-qr">✕</button>
        </div>
        <div style="padding:14px;border:1px dashed var(--border);border-radius:var(--radius-md);">
          <h4 style="margin:0 0 6px;font-size:1.15rem;">${escapeHtml(state.salon.name)}</h4>
          <p class="text-muted" style="font-size:0.88rem;margin:0 0 12px;">Escanea y reserva tu próxima cita directo por WhatsApp (sin comisiones)</p>
          ${generateQrSvg(`${state.salon.name}-${state.salon.phone}`)}
          <div class="text-muted" style="font-size:0.78rem;margin-top:10px;">Con ${escapeHtml(state.brand.saasName)}</div>
        </div>
        <div style="display:flex;justify-content:center;gap:10px;margin-top:16px;">
          <button type="button" class="btn btn-primary" id="btn-print-qr">🖨️ Imprimir cartel</button>
        </div>
      </div>
    </div>
  `;

  bindBookingEvents(ctx, waAppt);
}

function normalizePhone(phone) {
  return String(phone || "").replace(/\D/g, "");
}

function finalizeSelfBooking(state, payload, status, ctx) {
  let client = state.clients.find((c) => normalizePhone(c.phone) === normalizePhone(payload.phone));
  if (!client) {
    client = {
      id: nextId("cli"),
      name: payload.name,
      phone: payload.phone,
      preferredBarberId: payload.barberId,
      source: "autocita",
      visits: 0,
      noShowCount: 0,
      notes: "Alta desde autocita online.",
      blocked: false,
      createdDate: todayISO(),
    };
    state.clients.push(client);
  }
  state.appointments.push({
    id: nextId("cit"),
    clientId: client.id,
    barberId: payload.barberId,
    serviceId: payload.serviceId,
    date: payload.date,
    start: payload.start,
    status,
    channel: "autocita",
    voucherId: null,
  });
  saveState();
  ctx.render();
  ctx.toast(
    status === "pending"
      ? "Reserva recibida como Pendiente de aprobación en Agenda"
      : "Cita confirmada y añadida a la Agenda"
  );
}

function bindBookingEvents(ctx, waAppt) {
  const container = document.getElementById("main-content");
  if (!container) return;

  document.getElementById("wa-appt-select")?.addEventListener("change", (e) => {
    selectedApptForWa = e.target.value;
    ctx.render();
  });

  document.getElementById("booking-skill-filter")?.addEventListener("change", (e) => {
    selectedSkillFilter = e.target.value;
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

    if (e.target.closest("#btn-open-qr-modal")) {
      document.getElementById("modal-qr")?.classList.add("is-open");
      return;
    }
    if (e.target.closest("#btn-close-qr") || e.target.id === "modal-qr") {
      document.getElementById("modal-qr")?.classList.remove("is-open");
      return;
    }
    if (e.target.closest("#btn-print-qr")) {
      window.print();
      return;
    }
    if (e.target.closest("#btn-close-otp") || e.target.id === "modal-otp") {
      document.getElementById("modal-otp")?.classList.remove("is-open");
      pendingOtpBooking = null;
    }
  };

  document.getElementById("self-booking-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const state = getState();
    const feedback = document.getElementById("bk-feedback");
    const payload = {
      barberId: document.getElementById("bk-barber").value,
      serviceId: document.getElementById("bk-service").value,
      date: document.getElementById("bk-date").value,
      start: document.getElementById("bk-start").value,
      name: document.getElementById("bk-name").value.trim(),
      phone: document.getElementById("bk-phone").value.trim(),
    };

    const normalizedPhone = normalizePhone(payload.phone);
    if (normalizedPhone.length < 9) {
      feedback.innerHTML = `<div class="badge badge-danger" style="padding:10px 12px;border-radius:8px;width:100%;">📱 Introduce un número de WhatsApp válido (mínimo 9 dígitos).</div>`;
      return;
    }

    const existingClient = state.clients.find(
      (c) => normalizePhone(c.phone) === normalizedPhone
    );

    if (existingClient?.blocked) {
      feedback.innerHTML = `<div class="badge badge-danger" style="padding:10px 12px;border-radius:8px;width:100%;">🚫 Reserva bloqueada por el escudo anti-troll (historial de ${existingClient.noShowCount} no-shows).</div>`;
      return;
    }

    if (existingClient && existingClient.noShowCount >= state.bookingSettings.noShowAlertThreshold) {
      feedback.innerHTML = `<div class="badge badge-warning" style="padding:10px 12px;border-radius:8px;width:100%;margin-bottom:8px;">⚠️ Alerta: cliente con ${existingClient.noShowCount} no-shows previos. Entra como Pendiente de aprobación.</div>`;
      finalizeSelfBooking(state, payload, "pending", ctx);
      return;
    }

    if (!existingClient) {
      const mode = state.bookingSettings.newClientMode;
      if (mode === "manual_approval") {
        finalizeSelfBooking(state, payload, "pending", ctx);
        return;
      }
      const code = String(Math.floor(1000 + Math.random() * 9000));
      pendingOtpBooking = { payload, code, mode };
      document.getElementById("otp-wa-bubble").textContent = fillTemplate(
        state.messageTemplates.verificationCode,
        { salon: state.salon.name, codigo: code }
      );
      document.getElementById("otp-input").value = "";
      document.getElementById("otp-error").textContent = "";
      document.getElementById("modal-otp").classList.add("is-open");
      return;
    }

    finalizeSelfBooking(state, payload, "confirmed", ctx);
  });

  document.getElementById("otp-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!pendingOtpBooking) return;
    const entered = document.getElementById("otp-input").value.trim();
    if (entered !== pendingOtpBooking.code) {
      document.getElementById("otp-error").textContent = `Código incorrecto (en el mensaje simulado es ${pendingOtpBooking.code}).`;
      return;
    }
    const status = pendingOtpBooking.mode === "both" ? "pending" : "confirmed";
    const payload = pendingOtpBooking.payload;
    pendingOtpBooking = null;
    document.getElementById("modal-otp")?.classList.remove("is-open");
    finalizeSelfBooking(getState(), payload, status, ctx);
  });
}
