import {
  getState,
  saveState,
  resetDemoData,
  getCurrentUser,
  isOwnerSession,
  switchUser,
  can,
} from "./store.js";
import { applySalonTheme, getContrastText } from "./theme.js";
import { renderAgendaView } from "./views/agenda.js";
import { renderBarbersView } from "./views/barbers.js";
import { renderClientsView } from "./views/clients.js";
import { renderVouchersView } from "./views/vouchers.js";
import { renderPosView } from "./views/pos.js";
import { renderBookingView } from "./views/booking.js";
import { renderDashboardView } from "./views/dashboard.js";
import { renderSettingsView } from "./views/settings.js";
import { renderPublicBookingView, resetPublicBooking } from "./views/public-booking.js";

const NAV_ITEMS = [
  { id: "agenda", label: "Agenda", icon: "📅", requires: "view_agenda" },
  { id: "dashboard", label: "Tu ahorro", icon: "📊", requires: "view_dashboard" },
  { id: "barbers", label: "Equipo y Servicios", icon: "✂️", requires: "view_agenda" },
  { id: "clients", label: "Clientes", icon: "👤", requires: "manage_clients" },
  { id: "vouchers", label: "Bonos", icon: "🎟️", requires: "use_pos" },
  { id: "pos", label: "Caja", icon: "💶", requires: "view_daily_cash" },
  { id: "booking", label: "Reservas online", icon: "📱", requires: "view_booking" },
  { id: "settings", label: "Ajustes", icon: "⚙️", requires: "manage_appearance" },
];

let activeView = "agenda";

function isPublicRoute() {
  return window.location.hash === "#reservar";
}
let pendingOwnerTargetId = null;

function getInitials(name) {
  return String(name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
}

function showToast(message) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("is-visible");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.remove("is-visible"), 2600);
}

function getVisibleNavItems() {
  return NAV_ITEMS.filter((item) => can(item.requires));
}

function renderShellHeaderAndNav() {
  const state = getState();
  const visibleItems = getVisibleNavItems();

  if (!visibleItems.some((item) => item.id === activeView)) {
    activeView = visibleItems[0]?.id || "agenda";
  }

  // Marca del salón en sidebar
  const logoEl = document.getElementById("salon-logo");
  const nameEl = document.getElementById("salon-name");
  const cityEl = document.getElementById("salon-city");
  if (logoEl) {
    if (state.salon.theme?.logoDataUrl) {
      logoEl.innerHTML = `<img src="${state.salon.theme.logoDataUrl}" alt="Logo de ${state.salon.name}">`;
    } else {
      logoEl.textContent = getInitials(state.salon.name);
    }
  }
  if (nameEl) nameEl.textContent = state.salon.name;
  if (cityEl) cityEl.textContent = state.salon.city;

  // Navegación sidebar + móvil
  const navHtml = visibleItems
    .map(
      (item) => `
      <button
        type="button"
        class="nav-item ${item.id === activeView ? "is-active" : ""}"
        data-nav="${item.id}"
      >
        <span class="nav-icon" aria-hidden="true">${item.icon}</span>
        <span>${item.label}</span>
      </button>`
    )
    .join("");

  const sidebarNav = document.getElementById("sidebar-nav");
  const mobileNav = document.getElementById("mobile-nav");
  if (sidebarNav) sidebarNav.innerHTML = navHtml;
  if (mobileNav) mobileNav.innerHTML = navHtml;

  // Título superior
  const currentNav = visibleItems.find((i) => i.id === activeView);
  const titleEl = document.getElementById("topbar-view-title");
  if (titleEl && currentNav) titleEl.textContent = currentNav.label;

  // Botón reset demo en sidebar (solo titular)
  const resetBtn = document.getElementById("btn-reset-demo");
  if (resetBtn) {
    resetBtn.style.display = can("reset_demo") ? "inline-flex" : "none";
  }

  // Chip de usuario activo
  const user = getCurrentUser();
  const userAvatar = document.getElementById("current-user-avatar");
  const userName = document.getElementById("current-user-name");
  const userRole = document.getElementById("current-user-role");
  if (user && userAvatar && userName && userRole) {
    userAvatar.textContent = getInitials(user.name);
    userAvatar.style.backgroundColor = user.color;
    userAvatar.style.color = getContrastText(user.color);
    userName.textContent = user.name;
    userRole.textContent = isOwnerSession() ? "Titular" : "Empleado";
  }

  // Pie de página Umpolung
  const footerBrand = document.getElementById("footer-brand");
  if (footerBrand) {
    footerBrand.textContent = `${state.brand.saasName} · ${state.brand.tagline}`;
  }
}

function renderWelcomeGuide() {
  const state = getState();
  if (state.ui?.welcomeDismissed) return "";
  const owner = isOwnerSession();
  return `
    <section class="card welcome-guide" aria-labelledby="welcome-title">
      <div class="card-header">
        <h2 class="card-title" id="welcome-title">👋 Prueba la demo en 3 minutos</h2>
        <button type="button" class="btn btn-outline btn-sm" data-guide="dismiss">Ocultar</button>
      </div>
      <p class="text-muted" style="margin:0 0 12px;">Estás dentro como <strong>${escapeText(getCurrentUser()?.name || "")}</strong>${owner ? ", el titular" : ""}. Los datos son de ejemplo y se guardan solo en este dispositivo.</p>
      <ol class="welcome-steps">
        <li><a href="#reservar">Reserva una cita como si fueras un cliente</a> <span class="text-muted">(lo que verá al escanear el QR)</span></li>
        ${
          owner
            ? `<li><button type="button" class="link-btn" data-guide="employee">Entra como ${escapeText(firstEmployeeName())}, un empleado</button> <span class="text-muted">y mira su agenda en el móvil</span></li>`
            : `<li>Como empleado solo ves <strong>tus citas</strong>: pulsa «Todos» para ver las del resto</li>`
        }
        <li>Cobra una cita con <strong>«Hecha · cobrar»</strong> <span class="text-muted">(tarjeta, efectivo, Bizum o bono)</span></li>
        <li>${
          owner
            ? `<button type="button" class="link-btn" data-nav="dashboard">Mira cuánto te ahorrarías</button> <span class="text-muted">con tus números</span>`
            : `Vuelve a Pozas (PIN <strong>1234</strong>) y mira <strong>«Tu ahorro»</strong>`
        }</li>
        <li><button type="button" class="link-btn" data-open-feedback>Cuéntanos qué te ha parecido</button></li>
      </ol>
    </section>
  `;
}

function firstEmployeeName() {
  return getState().barbers.find((b) => b.active && b.accessRole !== "owner")?.name || "un empleado";
}

function escapeText(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function renderActiveView() {
  const container = document.getElementById("main-content");
  if (!container) return;

  const ctx = { render: renderAll, toast: showToast };

  if (isPublicRoute()) {
    renderPublicBookingView(container, ctx);
    return;
  }

  if (activeView === "dashboard") {
    renderDashboardView(container, ctx);
    return;
  }
  if (activeView === "agenda") {
    renderAgendaView(container, ctx);
    container.insertAdjacentHTML("afterbegin", renderWelcomeGuide());
    return;
  }
  if (activeView === "barbers") {
    renderBarbersView(container, ctx);
    return;
  }
  if (activeView === "clients") {
    renderClientsView(container, ctx);
    return;
  }
  if (activeView === "vouchers") {
    renderVouchersView(container, ctx);
    return;
  }
  if (activeView === "pos") {
    renderPosView(container, ctx);
    return;
  }
  if (activeView === "booking") {
    renderBookingView(container, ctx);
    return;
  }
  if (activeView === "settings") {
    renderSettingsView(container, ctx);
  }
}

function renderSettingsShellView(container, state) {
  const canAppearance = can("manage_appearance");
  const canReset = can("reset_demo");

  const presetsHtml = state.themePresets
    .map(
      (preset) => `
      <button
        type="button"
        class="btn ${state.salon.theme.preset === preset.id ? "btn-primary" : "btn-outline"}"
        data-preset="${preset.id}"
        ${canAppearance ? "" : "disabled"}
      >
        <span style="width:14px;height:14px;border-radius:50%;background:${preset.primary};border:1px solid rgba(0,0,0,0.2);"></span>
        ${preset.name}
      </button>`
    )
    .join("");

  container.innerHTML = `
    <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🎨 Apariencia del salón</h2>
          <span class="badge">${state.salon.theme.mode === "dark" ? "Modo oscuro" : "Modo claro"}</span>
        </div>
        ${
          canAppearance
            ? `<p class="text-muted">Prueba un ambiente predefinido: los colores se aplican al momento y se guardan en este dispositivo.</p>`
            : `<div class="locked-notice">🔒 Solo el titular puede cambiar esto.</div>`
        }
        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;">
          ${presetsHtml}
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🔄 Datos de la demo</h2>
          <span class="badge badge-accent">${state.meta.storageKey}</span>
        </div>
        <p class="text-muted">
          Restaura los datos iniciales de <strong>${state.salon.name}</strong> (citas relativas a hoy, 3 barberos, bonos, clientes y apariencia Clásico).
        </p>
        ${
          canReset
            ? `<button type="button" class="btn btn-danger" id="btn-reset-demo-inline">Resetear datos de la demo</button>`
            : `<div class="locked-notice">🔒 Solo el titular puede cambiar esto.</div>`
        }
      </section>
    </div>
  `;
}

function openUserModal() {
  const state = getState();
  const current = getCurrentUser();
  const listEl = document.getElementById("user-list");
  const modal = document.getElementById("modal-user");
  const pinBox = document.getElementById("pin-box");
  const pinInput = document.getElementById("pin-input");
  const pinError = document.getElementById("pin-error");

  pendingOwnerTargetId = null;
  if (pinBox) pinBox.style.display = "none";
  if (pinInput) pinInput.value = "";
  if (pinError) pinError.textContent = "";

  if (listEl) {
    listEl.innerHTML = state.barbers
      .filter((b) => b.active)
      .map(
        (b) => `
        <button type="button" class="user-option ${b.id === current.id ? "is-current" : ""}" data-switch-user="${b.id}">
          <span style="display:flex;align-items:center;gap:12px;">
            <span class="avatar" style="background:${b.color};color:${getContrastText(b.color)};">${getInitials(b.name)}</span>
            <span>
              <strong>${b.name}</strong><br>
              <small class="text-muted">${b.role}</small>
            </span>
          </span>
          <span class="badge ${b.accessRole === "owner" ? "badge-primary" : ""}">
            ${b.accessRole === "owner" ? "🔑 Titular" : "✂️ Empleado"}
          </span>
        </button>`
      )
      .join("");
  }
  if (modal) modal.classList.add("is-open");
}

function closeUserModal() {
  const modal = document.getElementById("modal-user");
  if (modal) modal.classList.remove("is-open");
  pendingOwnerTargetId = null;
}

function handleUserSelect(barberId) {
  const state = getState();
  const target = state.barbers.find((b) => b.id === barberId);
  if (!target) return;

  if (target.accessRole === "owner") {
    pendingOwnerTargetId = target.id;
    const pinBox = document.getElementById("pin-box");
    const pinInput = document.getElementById("pin-input");
    const pinError = document.getElementById("pin-error");
    if (pinBox) pinBox.style.display = "block";
    if (pinError) pinError.textContent = "";
    if (pinInput) {
      pinInput.value = "";
      pinInput.focus();
    }
    return;
  }

  const res = switchUser(barberId);
  if (res.ok) {
    closeUserModal();
    renderAll();
    showToast(`Sesión cambiada a ${res.user.name} (Empleado)`);
  }
}

function handlePinSubmit(event) {
  event.preventDefault();
  if (!pendingOwnerTargetId) return;
  const pinInput = document.getElementById("pin-input");
  const pinError = document.getElementById("pin-error");
  const res = switchUser(pendingOwnerTargetId, pinInput ? pinInput.value : "");
  if (!res.ok) {
    if (pinError) pinError.textContent = res.reason;
    return;
  }
  closeUserModal();
  renderAll();
  showToast(`Sesión de titular desbloqueada (${res.user.name})`);
}

function handleResetDemo() {
  if (!can("reset_demo")) {
    showToast("Solo el titular puede resetear la demo.");
    return;
  }
  resetDemoData();
  resetPublicBooking();
  applySalonTheme(getState().salon.theme);
  activeView = "agenda";
  renderAll();
  showToast("Demo restaurada a los datos iniciales de Peluquería Pozas.");
}

function renderAll() {
  applySalonTheme(getState().salon.theme);
  document.body.classList.toggle("is-public", isPublicRoute());
  renderShellHeaderAndNav();
  renderActiveView();
}

/* ---------- Opiniones de quien prueba la demo ---------- */

const FEEDBACK_FIELDS = [
  { id: "fb-who", label: "¿Quién eres?", type: "select", options: ["Titular de peluquería o barbería", "Empleado o empleada", "Cliente", "Otro"] },
  { id: "fb-pay", label: "¿Cuánto pagas hoy al mes por tu agenda (Booksy u otra)?", type: "text", placeholder: "Ej. 60 € + SMS" },
  { id: "fb-noshow", label: "¿Cuántos clientes te fallan al mes, más o menos?", type: "text", placeholder: "Ej. 10" },
  { id: "fb-switch", label: "¿Te cambiarías por 30 €/mes?", type: "select", options: ["Sí", "Puede, depende de…", "No"] },
  { id: "fb-missing", label: "¿Qué echas en falta o qué cambiarías?", type: "textarea" },
  { id: "fb-liked", label: "¿Qué es lo que más te ha gustado?", type: "textarea" },
];

function ensureFeedbackModal() {
  if (document.getElementById("modal-feedback")) return;
  const fields = FEEDBACK_FIELDS.map((f) => {
    let control = "";
    if (f.type === "select") {
      control = `<select id="${f.id}" class="input"><option value="">—</option>${f.options.map((o) => `<option>${escapeText(o)}</option>`).join("")}</select>`;
    } else if (f.type === "textarea") {
      control = `<textarea id="${f.id}" class="input" rows="3"></textarea>`;
    } else {
      control = `<input id="${f.id}" class="input" placeholder="${escapeText(f.placeholder || "")}">`;
    }
    return `<div class="form-field"><label for="${f.id}">${escapeText(f.label)}</label>${control}</div>`;
  }).join("");

  document.body.insertAdjacentHTML(
    "beforeend",
    `<div class="modal-backdrop" id="modal-feedback" role="dialog" aria-modal="true" aria-labelledby="modal-feedback-title">
      <div class="modal-dialog modal-scroll" style="max-width:520px;">
        <div class="modal-header">
          <h3 class="modal-title" id="modal-feedback-title">¿Qué te ha parecido?</h3>
          <button type="button" class="btn btn-outline btn-sm" data-close-feedback aria-label="Cerrar">✕</button>
        </div>
        <p class="text-muted" style="margin:0 0 12px;font-size:0.88rem;">Dos minutos. Responde solo lo que quieras: todo ayuda.</p>
        <form id="feedback-form" style="display:flex;flex-direction:column;gap:12px;">
          ${fields}
          <div class="modal-actions">
            <button type="button" class="btn btn-outline" id="btn-feedback-copy">Copiar respuestas</button>
            <span style="flex:1;"></span>
            <button type="submit" class="btn btn-primary">Enviar por WhatsApp</button>
          </div>
        </form>
      </div>
    </div>`
  );

  document.getElementById("feedback-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const text = buildFeedbackText();
    if (!text) {
      showToast("Escribe al menos una respuesta.");
      return;
    }
    const phone = String(getState().brand?.feedbackPhone || "").replace(/\D/g, "");
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener");
    document.getElementById("modal-feedback").classList.remove("is-open");
    showToast("¡Gracias! Se abre WhatsApp con tus respuestas.");
  });

  document.getElementById("btn-feedback-copy").addEventListener("click", () => {
    const text = buildFeedbackText();
    if (!text) {
      showToast("Escribe al menos una respuesta.");
      return;
    }
    if (!navigator.clipboard) {
      showToast("Tu navegador no deja copiar: usa «Enviar por WhatsApp».");
      return;
    }
    navigator.clipboard.writeText(text).then(
      () => showToast("Respuestas copiadas. ¡Gracias!"),
      () => showToast("No se pudo copiar: usa «Enviar por WhatsApp».")
    );
  });
}

function buildFeedbackText() {
  const lines = FEEDBACK_FIELDS.map((f) => {
    const value = document.getElementById(f.id)?.value.trim();
    return value ? `• ${f.label}\n${value}` : "";
  }).filter(Boolean);
  if (!lines.length) return "";
  return [`Opinión sobre la demo de ${getState().brand.saasName}:`, ...lines].join("\n\n");
}

function openFeedbackModal() {
  ensureFeedbackModal();
  document.getElementById("modal-feedback").classList.add("is-open");
}

function closeAllModals() {
  document.querySelectorAll(".modal-backdrop.is-open").forEach((m) => m.classList.remove("is-open"));
  pendingOwnerTargetId = null;
}

function bindEvents() {
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeAllModals();
  });

  window.addEventListener("hashchange", () => {
    renderAll();
    window.scrollTo(0, 0);
  });

  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-open-feedback]")) {
      openFeedbackModal();
      return;
    }
    if (event.target.closest("[data-close-feedback]") || event.target.id === "modal-feedback") {
      document.getElementById("modal-feedback")?.classList.remove("is-open");
      return;
    }

    const guideBtn = event.target.closest("[data-guide]");
    if (guideBtn) {
      const action = guideBtn.getAttribute("data-guide");
      const state = getState();
      if (action === "dismiss") {
        state.ui = { ...(state.ui || {}), welcomeDismissed: true };
        saveState();
        renderAll();
        return;
      }
      if (action === "employee") {
        const employee = state.barbers.find((b) => b.active && b.accessRole !== "owner");
        if (employee) {
          switchUser(employee.id);
          activeView = "agenda";
          renderAll();
          showToast(`Ahora eres ${employee.name}, empleado: empiezas en tus citas y no ves los números del negocio`);
        }
        return;
      }
    }

    const navBtn = event.target.closest("[data-nav]");
    if (navBtn) {
      activeView = navBtn.getAttribute("data-nav");
      renderAll();
      window.scrollTo(0, 0);
      return;
    }

    const presetBtn = event.target.closest("[data-preset]");
    if (presetBtn && can("manage_appearance")) {
      const presetId = presetBtn.getAttribute("data-preset");
      const state = getState();
      const preset = state.themePresets.find((p) => p.id === presetId);
      if (preset) {
        state.salon.theme = {
          ...state.salon.theme,
          preset: preset.id,
          primary: preset.primary,
          accent: preset.accent,
          background: preset.background,
          surface: preset.surface,
          mode: preset.mode,
        };
        saveState();
        renderAll();
        showToast(`Ambiente "${preset.name}" aplicado`);
      }
      return;
    }

    const switchBtn = event.target.closest("[data-switch-user]");
    if (switchBtn) {
      handleUserSelect(switchBtn.getAttribute("data-switch-user"));
      return;
    }

    if (event.target.closest("#btn-open-user-modal")) {
      openUserModal();
      return;
    }

    if (event.target.closest("#btn-close-user-modal") || event.target.id === "modal-user") {
      closeUserModal();
      return;
    }

    if (event.target.closest("#btn-reset-demo") || event.target.closest("#btn-reset-demo-inline")) {
      handleResetDemo();
    }
  });

  const pinForm = document.getElementById("pin-form");
  if (pinForm) {
    pinForm.addEventListener("submit", handlePinSubmit);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  bindEvents();
  renderAll();
});
