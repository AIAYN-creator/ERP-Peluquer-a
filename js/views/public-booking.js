/**
 * Página de reservas para clientes (#reservar): lo que ve un cliente al escanear el QR.
 * Móvil primero, sin menús del salón. Solo ofrece huecos libres dentro del horario.
 */
import { getState, saveState, nextId } from "../store.js";
import { getContrastText } from "../theme.js";
import {
  formatDateES,
  formatEUR,
  escapeHtml,
  fillTemplate,
  todayISO,
  addMinutesToTime,
  buildIcsContent,
  downloadIcsFile,
} from "../utils.js";
import {
  barbersForService,
  getBookableDays,
  getFreeSlots,
  getFreeSlotsAnyBarber,
  describeOpeningHours,
  validateAppointmentSlot,
} from "../availability.js";

const ANY = "any";

let pick = { serviceId: null, barberId: null, date: null, start: null, slotBarberId: null };
let form = { name: "", phone: "" };
let step = "choose"; // "choose" | "otp" | "done"
let pendingOtp = null; // { code, status }
let result = null; // { appointmentId, status }
let message = "";

function normalizePhone(phone) {
  return String(phone || "").replace(/\D/g, "");
}

function getInitials(name) {
  return String(name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
}

export function resetPublicBooking() {
  pick = { serviceId: null, barberId: null, date: null, start: null, slotBarberId: null };
  form = { name: "", phone: "" };
  step = "choose";
  pendingOtp = null;
  result = null;
  message = "";
}

function sectionHead(num, title, done) {
  return `<h2 class="pb-step"><span class="pb-step-num ${done ? "is-done" : ""}">${done ? "✓" : num}</span>${title}</h2>`;
}

function renderServices(state) {
  return state.services
    .filter((s) => s.active)
    .map(
      (s) => `
        <button type="button" class="pb-option ${pick.serviceId === s.id ? "is-selected" : ""}" data-pb-service="${s.id}">
          <span class="pb-option-main">${escapeHtml(s.name)}</span>
          <span class="pb-option-meta">${s.durationMin} min · <strong>${formatEUR(s.priceCents)}</strong></span>
        </button>`
    )
    .join("");
}

function renderBarbers(state) {
  const barbers = barbersForService(state, pick.serviceId);
  const anyBtn = `
    <button type="button" class="pb-option ${pick.barberId === ANY ? "is-selected" : ""}" data-pb-barber="${ANY}">
      <span class="pb-option-main">Me da igual</span>
      <span class="pb-option-meta">El primer hueco libre</span>
    </button>`;
  const cards = barbers
    .map((b) => {
      const skills = (b.skills || [])
        .slice(0, 3)
        .map((bs) => state.skills.find((s) => s.id === bs.skillId))
        .filter(Boolean)
        .map((sk) => `<span class="skill-chip">${escapeHtml(sk.emoji || "")} ${escapeHtml(sk.name)}</span>`)
        .join("");
      return `
        <button type="button" class="pb-option pb-barber ${pick.barberId === b.id ? "is-selected" : ""}" data-pb-barber="${b.id}">
          <span class="avatar" style="background:${b.color};color:${getContrastText(b.color)};">${escapeHtml(getInitials(b.name))}</span>
          <span style="flex:1;min-width:0;">
            <span class="pb-option-main">${escapeHtml(b.name)}${b.acceptsNewClients ? "" : ` <span class="badge" style="font-size:0.7rem;">Solo clientes habituales</span>`}</span>
            <span class="pb-option-meta">${escapeHtml(b.bio || "")}</span>
            <span class="chip-list" style="margin-top:6px;">${skills}</span>
          </span>
        </button>`;
    })
    .join("");
  return anyBtn + cards;
}

function slotsFor(state, date) {
  if (pick.barberId === ANY) {
    return getFreeSlotsAnyBarber(state, {
      serviceId: pick.serviceId,
      date,
      // Primero quien acepta clientes nuevos, para no asignar a un nuevo a quien solo atiende habituales.
      barbers: [...barbersForService(state, pick.serviceId)].sort(
        (a, b) => Number(b.acceptsNewClients) - Number(a.acceptsNewClients)
      ),
    });
  }
  return getFreeSlots(state, { barberId: pick.barberId, serviceId: pick.serviceId, date }).map((start) => ({
    start,
    barberId: pick.barberId,
  }));
}

function renderDays(state) {
  const days = getBookableDays(state, 14);
  if (!pick.date || !days.includes(pick.date)) {
    pick.date = days.find((d) => slotsFor(state, d).length) || days[0] || null;
  }
  const chips = days
    .map((iso) => {
      const free = slotsFor(state, iso).length;
      return `
        <button type="button" class="pb-day ${pick.date === iso ? "is-selected" : ""}" data-pb-date="${iso}" ${free ? "" : "disabled"}>
          <span class="pb-day-name">${iso === todayISO() ? "Hoy" : escapeHtml(formatDateES(iso).split(" ")[0])}</span>
          <span class="pb-day-num">${Number(iso.slice(8, 10))}</span>
          <span class="pb-day-free">${free ? `${free} huecos` : "Completo"}</span>
        </button>`;
    })
    .join("");

  const slots = pick.date ? slotsFor(state, pick.date) : [];
  const slotsHtml = slots.length
    ? slots
        .map(
          (s) => `<button type="button" class="pb-slot ${pick.start === s.start ? "is-selected" : ""}" data-pb-slot="${s.start}|${s.barberId}">${s.start}</button>`
        )
        .join("")
    : `<p class="text-muted">No quedan huecos este día. Prueba otro.</p>`;

  return `
    <div class="pb-days">${chips}</div>
    ${pick.date ? `<p class="text-muted pb-hours">${escapeHtml(formatDateES(pick.date))} · Horario ${escapeHtml(describeOpeningHours(state, pick.date))}</p>` : ""}
    <div class="pb-slots">${slotsHtml}</div>
  `;
}

function renderSummary(state) {
  const service = state.services.find((s) => s.id === pick.serviceId);
  const barber = state.barbers.find((b) => b.id === pick.slotBarberId);
  return `
    <div class="pb-summary">
      <strong>${escapeHtml(service?.name || "")}</strong> con <strong>${escapeHtml(barber?.name || "")}</strong><br>
      ${escapeHtml(formatDateES(pick.date))} a las ${escapeHtml(pick.start)} · ${formatEUR(service?.priceCents || 0)}
    </div>`;
}

function chosenRow(label, change) {
  return `
    <div class="pb-chosen">
      <span>${label}</span>
      <button type="button" class="btn btn-outline btn-sm" data-pb-change="${change}">Cambiar</button>
    </div>`;
}

function renderChoose(state) {
  const hasService = Boolean(pick.serviceId);
  const hasBarber = hasService && Boolean(pick.barberId);
  const hasSlot = hasBarber && Boolean(pick.start);
  const service = state.services.find((s) => s.id === pick.serviceId);
  const barberName =
    pick.barberId === ANY ? "Me da igual" : state.barbers.find((b) => b.id === pick.barberId)?.name || "";
  return `
    <section class="pb-card" id="pb-service-section">
      ${sectionHead(1, "¿Qué te hacemos?", hasService)}
      ${
        hasService
          ? chosenRow(`<strong>${escapeHtml(service?.name || "")}</strong> · ${service?.durationMin || 0} min · ${formatEUR(service?.priceCents || 0)}`, "service")
          : `<div class="pb-options">${renderServices(state)}</div>`
      }
    </section>

    ${
      hasService
        ? `<section class="pb-card" id="pb-barber-section">
            ${sectionHead(2, "¿Con quién?", hasBarber)}
            ${
              hasBarber
                ? chosenRow(`<strong>${escapeHtml(barberName)}</strong>`, "barber")
                : `<div class="pb-options">${renderBarbers(state)}</div>`
            }
          </section>`
        : ""
    }

    ${
      hasBarber
        ? `<section class="pb-card" id="pb-day-section">
            ${sectionHead(3, "¿Cuándo?", hasSlot)}
            ${renderDays(state)}
          </section>`
        : ""
    }

    ${
      hasSlot
        ? `<section class="pb-card" id="pb-form-section">
            ${sectionHead(4, "Tus datos", false)}
            ${renderSummary(state)}
            <form id="pb-form" class="pb-form" novalidate>
              <label for="pb-name">Nombre</label>
              <input id="pb-name" class="input" autocomplete="given-name" placeholder="Ej. Carlos" value="${escapeHtml(form.name)}" required>
              <label for="pb-phone">WhatsApp</label>
              <input id="pb-phone" class="input" type="tel" inputmode="tel" autocomplete="tel" placeholder="+34 600 000 000" value="${escapeHtml(form.phone)}" required>
              <p class="text-muted" style="font-size:0.8rem;margin:2px 0 0;">Te enviamos un recordatorio por WhatsApp el día antes. Nada de publicidad.</p>
              ${message ? `<div class="pb-message" role="alert">${message}</div>` : ""}
              <button type="submit" class="btn btn-primary pb-submit">Reservar cita</button>
            </form>
          </section>`
        : ""
    }
  `;
}

function renderOtp(state) {
  const text = fillTemplate(state.messageTemplates.verificationCode, {
    salon: state.salon.name,
    codigo: pendingOtp.code,
  });
  return `
    <section class="pb-card">
      ${sectionHead(5, "Confirma tu número", false)}
      ${renderSummary(state)}
      <p style="margin:12px 0 6px;">Te hemos enviado un código por WhatsApp a <strong>${escapeHtml(form.phone)}</strong>.</p>
      <div class="wa-preview" style="margin-bottom:12px;">${escapeHtml(text)}</div>
      <p class="text-muted" style="font-size:0.78rem;margin:0 0 10px;">Demo: el mensaje se simula aquí arriba; en la versión real llega a tu WhatsApp.</p>
      <form id="pb-otp-form" class="pb-form" novalidate>
        <label for="pb-otp">Código de 4 cifras</label>
        <input id="pb-otp" class="input pb-otp" inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="····" required>
        ${message ? `<div class="pb-message" role="alert">${message}</div>` : ""}
        <button type="submit" class="btn btn-primary pb-submit">Confirmar reserva</button>
        <button type="button" class="btn btn-outline" data-pb-back>Cambiar datos</button>
      </form>
    </section>`;
}

function renderDone(state) {
  const appt = state.appointments.find((a) => a.id === result?.appointmentId);
  const service = state.services.find((s) => s.id === appt?.serviceId);
  const barber = state.barbers.find((b) => b.id === appt?.barberId);
  const pending = result?.status === "pending";
  return `
    <section class="pb-card pb-done">
      <div class="pb-done-icon" aria-hidden="true">${pending ? "⏳" : "✅"}</div>
      <h2 style="margin:0 0 6px;">${pending ? "Solicitud enviada" : "¡Cita reservada!"}</h2>
      <p class="text-muted" style="margin:0 0 14px;">
        ${
          pending
            ? `${escapeHtml(state.salon.name)} la revisará y te confirmará por WhatsApp.`
            : "Te llegará un recordatorio por WhatsApp el día antes."
        }
      </p>
      ${
        appt
          ? `<div class="pb-summary" style="text-align:left;">
              <strong>${escapeHtml(service?.name || "")}</strong> con <strong>${escapeHtml(barber?.name || "")}</strong><br>
              ${escapeHtml(formatDateES(appt.date))} · ${escapeHtml(appt.start)}–${escapeHtml(addMinutesToTime(appt.start, service?.durationMin || 30))}<br>
              ${escapeHtml(state.salon.name)} · ${escapeHtml(state.salon.address || state.salon.city || "")}
            </div>`
          : ""
      }
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px;">
        ${appt && !pending ? `<button type="button" class="btn btn-outline" data-pb-ics>📅 Añadir a mi calendario</button>` : ""}
        <button type="button" class="btn btn-primary" data-pb-again>Hacer otra reserva</button>
      </div>
    </section>`;
}

export function renderPublicBookingView(container, ctx) {
  const state = getState();
  const logo = state.salon.theme?.logoDataUrl
    ? `<img src="${state.salon.theme.logoDataUrl}" alt="">`
    : escapeHtml(getInitials(state.salon.name));

  let body = "";
  if (step === "otp" && pendingOtp) body = renderOtp(state);
  else if (step === "done") body = renderDone(state);
  else body = renderChoose(state);

  container.innerHTML = `
    <div class="pb-demo-bar">
      <span>👀 Así lo ve tu cliente al escanear el QR</span>
      <a href="#" class="pb-demo-back">Volver al panel</a>
    </div>
    <div class="pb-wrap">
      <header class="pb-header">
        <div class="salon-logo">${logo}</div>
        <div>
          <h1 class="pb-title">${escapeHtml(state.salon.name)}</h1>
          <div class="text-muted" style="font-size:0.88rem;">${escapeHtml(state.salon.city || "")} · Reserva online sin registrarte</div>
        </div>
      </header>
      ${body}
      <footer class="pb-footer">
        Reservas con ${escapeHtml(state.brand.saasName)} · Sin comisiones para tu peluquería
        <button type="button" class="pb-feedback-link" data-open-feedback>¿Qué te ha parecido? Opina</button>
      </footer>
    </div>
  `;

  bindPublicEvents(container, ctx);
}

function scrollToId(id) {
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
}

function createAppointment(state, status) {
  const normalized = normalizePhone(form.phone);
  let client = state.clients.find((c) => normalizePhone(c.phone) === normalized);
  if (!client) {
    client = {
      id: nextId("cli"),
      name: form.name.trim(),
      phone: form.phone.trim(),
      preferredBarberId: pick.slotBarberId,
      source: "autocita",
      visits: 0,
      noShowCount: 0,
      notes: "Alta desde la página de reservas.",
      blocked: false,
      createdDate: todayISO(),
    };
    state.clients.push(client);
  }
  const appt = {
    id: nextId("cit"),
    clientId: client.id,
    barberId: pick.slotBarberId,
    serviceId: pick.serviceId,
    date: pick.date,
    start: pick.start,
    status,
    channel: "autocita",
    voucherId: null,
  };
  state.appointments.push(appt);
  saveState();
  result = { appointmentId: appt.id, status };
  step = "done";
  message = "";
}

function handleSubmit(ctx) {
  const state = getState();
  form.name = document.getElementById("pb-name")?.value || "";
  form.phone = document.getElementById("pb-phone")?.value || "";
  const normalized = normalizePhone(form.phone);

  if (!form.name.trim()) {
    message = "Escribe tu nombre.";
    return ctx.render();
  }
  if (normalized.length < 9) {
    message = "Revisa el número de WhatsApp: necesita al menos 9 cifras.";
    return ctx.render();
  }

  // El hueco pudo ocuparse mientras el cliente rellenaba el formulario.
  const check = validateAppointmentSlot(state, {
    barberId: pick.slotBarberId,
    serviceId: pick.serviceId,
    date: pick.date,
    start: pick.start,
  });
  if (!check.ok) {
    pick.start = null;
    message = "";
    ctx.toast("Ese hueco se acaba de ocupar. Elige otro.");
    ctx.render();
    return scrollToId("pb-day-section");
  }

  const existing = state.clients.find((c) => normalizePhone(c.phone) === normalized);
  const barber = state.barbers.find((b) => b.id === pick.slotBarberId);
  const settings = state.bookingSettings;

  if (existing?.blocked) {
    message = `No podemos reservar online con este número. Llama a ${escapeHtml(state.salon.name)}${state.salon.phone ? ` (${escapeHtml(state.salon.phone)})` : ""} y te buscamos hueco.`;
    return ctx.render();
  }
  if (!existing && barber && !barber.acceptsNewClients) {
    message = `${escapeHtml(barber.name)} solo atiende a clientes habituales. Elige «Me da igual» u otro profesional.`;
    return ctx.render();
  }
  if (existing) {
    const status = existing.noShowCount >= settings.noShowAlertThreshold ? "pending" : "confirmed";
    createAppointment(state, status);
    return ctx.render();
  }
  if (settings.newClientMode === "manual_approval") {
    createAppointment(state, "pending");
    return ctx.render();
  }
  pendingOtp = {
    code: String(Math.floor(1000 + Math.random() * 9000)),
    status: settings.newClientMode === "both" ? "pending" : "confirmed",
  };
  step = "otp";
  message = "";
  ctx.render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function bindPublicEvents(container, ctx) {
  container.onclick = (e) => {
    const service = e.target.closest("[data-pb-service]");
    if (service) {
      pick = { serviceId: service.dataset.pbService, barberId: null, date: pick.date, start: null, slotBarberId: null };
      ctx.render();
      return scrollToId("pb-barber-section");
    }
    const change = e.target.closest("[data-pb-change]");
    if (change) {
      if (change.dataset.pbChange === "service") pick.serviceId = null;
      pick.barberId = null;
      pick.start = null;
      ctx.render();
      return scrollToId(change.dataset.pbChange === "service" ? "pb-service-section" : "pb-barber-section");
    }
    const barber = e.target.closest("[data-pb-barber]");
    if (barber) {
      pick.barberId = barber.dataset.pbBarber;
      pick.start = null;
      ctx.render();
      return scrollToId("pb-day-section");
    }
    const day = e.target.closest("[data-pb-date]");
    if (day && !day.disabled) {
      pick.date = day.dataset.pbDate;
      pick.start = null;
      return ctx.render();
    }
    const slot = e.target.closest("[data-pb-slot]");
    if (slot) {
      const [start, barberId] = slot.dataset.pbSlot.split("|");
      pick.start = start;
      pick.slotBarberId = barberId;
      message = "";
      ctx.render();
      return scrollToId("pb-form-section");
    }
    if (e.target.closest("[data-pb-back]")) {
      step = "choose";
      pendingOtp = null;
      message = "";
      return ctx.render();
    }
    if (e.target.closest("[data-pb-again]")) {
      resetPublicBooking();
      ctx.render();
      return window.scrollTo({ top: 0, behavior: "smooth" });
    }
    if (e.target.closest("[data-pb-ics]")) {
      const state = getState();
      const appt = state.appointments.find((a) => a.id === result?.appointmentId);
      if (appt) {
        downloadIcsFile(
          `cita-${state.salon.name.toLowerCase().replace(/\s+/g, "-")}.ics`,
          buildIcsContent({ appointments: [appt], barbers: state.barbers, services: state.services, clients: state.clients, salon: state.salon })
        );
      }
    }
  };

  container.oninput = (e) => {
    if (e.target.id === "pb-name") form.name = e.target.value;
    if (e.target.id === "pb-phone") form.phone = e.target.value;
  };

  document.getElementById("pb-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    handleSubmit(ctx);
  });

  document.getElementById("pb-otp-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const entered = document.getElementById("pb-otp")?.value.trim();
    if (entered !== pendingOtp?.code) {
      message = "El código no coincide. Míralo en el mensaje de arriba.";
      return ctx.render();
    }
    createAppointment(getState(), pendingOtp.status);
    pendingOtp = null;
    ctx.render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}
