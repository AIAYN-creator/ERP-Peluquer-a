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

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard ROI", icon: "📊", requires: "view_dashboard" },
  { id: "agenda", label: "Agenda", icon: "📅", requires: "view_agenda" },
  { id: "barbers", label: "Equipo y Servicios", icon: "✂️", requires: "view_agenda" },
  { id: "clients", label: "Clientes", icon: "👤", requires: "manage_clients" },
  { id: "vouchers", label: "Bonos", icon: "🎟️", requires: "use_pos" },
  { id: "pos", label: "Caja", icon: "💶", requires: "use_pos" },
  { id: "booking", label: "Autocita y QR", icon: "📱", requires: "view_booking" },
  { id: "settings", label: "Ajustes", icon: "⚙️", requires: "view_settings" },
];

let activeView = "dashboard";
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

function renderActiveView() {
  const container = document.getElementById("main-content");
  if (!container) return;

  const state = getState();
  const user = getCurrentUser();
  const roleLabel = isOwnerSession() ? "Titular" : "Empleado";
  const ctx = { render: renderAll, toast: showToast };

  if (activeView === "agenda") {
    renderAgendaView(container, ctx);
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
  if (activeView === "settings") {
    renderSettingsShellView(container, state, user, roleLabel);
    return;
  }

  const navInfo = NAV_ITEMS.find((i) => i.id === activeView);
  const activeBarbers = state.barbers.filter((b) => b.active).length;

  container.innerHTML = `
    <section class="card">
      <div class="card-header">
        <h2 class="card-title">${navInfo?.icon || ""} ${navInfo?.label || activeView}</h2>
        <span class="badge badge-primary">${roleLabel}: ${user.name}</span>
      </div>
      <p class="text-muted">
        Módulo preparado sobre el shell de <strong>${state.brand.saasName}</strong> para
        <strong>${state.salon.name}</strong> (${activeBarbers} profesionales activos,
        ${state.services.length} servicios, ${state.clients.length} clientes y
        ${state.appointments.length} citas en <code>localStorage</code>).
      </p>
      <div class="grid-3" style="margin-top: 16px;">
        <div class="card">
          <div class="text-muted" style="font-size:0.85rem;">Permiso Dashboard ROI</div>
          <div style="margin-top:6px;font-weight:700;">${can("view_dashboard") ? "✅ Permitido" : "🔒 Oculto para empleado"}</div>
        </div>
        <div class="card">
          <div class="text-muted" style="font-size:0.85rem;">Permiso Apariencia y Precios</div>
          <div style="margin-top:6px;font-weight:700;">${can("manage_appearance") ? "✅ Permitido" : "🔒 Solo titular"}</div>
        </div>
        <div class="card">
          <div class="text-muted" style="font-size:0.85rem;">Permiso Agenda y Caja</div>
          <div style="margin-top:6px;font-weight:700;">${can("manage_appointments") ? "✅ Permitido" : "🔒 Bloqueado"}</div>
        </div>
      </div>
    </section>
  `;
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
            ? `<p class="text-muted">Prueba un ambiente predefinido: los colores se aplican en vivo mediante variables CSS y se guardan en <code>localStorage</code>.</p>`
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
  applySalonTheme(getState().salon.theme);
  activeView = "dashboard";
  renderAll();
  showToast("Demo restaurada a los datos iniciales de Peluquería Pozas.");
}

function renderAll() {
  applySalonTheme(getState().salon.theme);
  renderShellHeaderAndNav();
  renderActiveView();
}

function bindEvents() {
  document.addEventListener("click", (event) => {
    const navBtn = event.target.closest("[data-nav]");
    if (navBtn) {
      activeView = navBtn.getAttribute("data-nav");
      renderAll();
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
