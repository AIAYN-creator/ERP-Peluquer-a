import { getState, saveState, can } from "../store.js";
import { escapeHtml } from "../utils.js";

export function renderSettingsView(container, ctx) {
  const state = getState();
  const canAppearance = can("manage_appearance");
  const canSalonInfo = can("manage_salon_info");
  const canBooking = can("manage_booking_rules");
  const canMessages = can("manage_messages");
  const canPerms = can("manage_permissions");
  const canReset = can("reset_demo");

  const presetsHtml = state.themePresets
    .map(
      (preset) => `
      <button
        type="button"
        class="btn ${state.salon.theme.preset === preset.id ? "btn-primary" : "btn-outline"} btn-sm"
        data-preset="${preset.id}"
        ${canAppearance ? "" : "disabled"}
      >
        <span style="width:12px;height:12px;border-radius:50%;background:${preset.primary};border:1px solid rgba(0,0,0,0.2);"></span>
        ${escapeHtml(preset.name)}
      </button>`
    )
    .join("");

  const barberColorsHtml = state.barbers
    .map(
      (b) => `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;">
        <span>${escapeHtml(b.name)}</span>
        <input type="color" data-barber-color="${b.id}" value="${b.color}" ${canAppearance ? "" : "disabled"} style="width:48px;height:36px;border:1px solid var(--border);border-radius:6px;">
      </div>`
    )
    .join("");

  container.innerHTML = `
    <div class="grid-2">
      <!-- Apariencia White-label -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🎨 Apariencia y Marca blanca</h2>
          <span class="badge">${state.salon.theme.mode === "dark" ? "Modo oscuro" : "Modo claro"}</span>
        </div>
        ${!canAppearance ? `<div class="locked-notice" style="margin-bottom:12px;">🔒 Solo el titular puede cambiar esto.</div>` : ""}
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">${presetsHtml}</div>

        <div class="form-grid">
          <div class="form-field">
            <label for="set-primary">Color principal</label>
            <input type="color" id="set-primary" class="input" value="${state.salon.theme.primary}" ${canAppearance ? "" : "disabled"} style="padding:4px;">
          </div>
          <div class="form-field">
            <label for="set-accent">Color acento</label>
            <input type="color" id="set-accent" class="input" value="${state.salon.theme.accent}" ${canAppearance ? "" : "disabled"} style="padding:4px;">
          </div>
          <div class="form-field">
            <label for="set-bg">Fondo app</label>
            <input type="color" id="set-bg" class="input" value="${state.salon.theme.background}" ${canAppearance ? "" : "disabled"} style="padding:4px;">
          </div>
          <div class="form-field">
            <label for="set-surface">Tarjetas</label>
            <input type="color" id="set-surface" class="input" value="${state.salon.theme.surface}" ${canAppearance ? "" : "disabled"} style="padding:4px;">
          </div>
        </div>

        <div class="form-grid" style="margin-top:10px;">
          <div class="form-field">
            <label for="set-mode">Modo</label>
            <select id="set-mode" class="input" ${canAppearance ? "" : "disabled"}>
              <option value="light" ${state.salon.theme.mode === "light" ? "selected" : ""}>Claro</option>
              <option value="dark" ${state.salon.theme.mode === "dark" ? "selected" : ""}>Oscuro</option>
            </select>
          </div>
          <div class="form-field">
            <label for="set-logo-file">Logo del salón (PNG, JPEG o WebP)</label>
            <input type="file" id="set-logo-file" class="input" accept="image/png,image/jpeg,image/webp" ${canAppearance ? "" : "disabled"} style="padding:7px;">
          </div>
        </div>
        ${
          canAppearance && state.salon.theme.logoDataUrl
            ? `<button type="button" class="btn btn-outline btn-sm" id="btn-clear-logo" style="margin-top:8px;">Quitar logo personalizado</button>`
            : ""
        }
        <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
          <strong style="font-size:0.88rem;">Colores por profesional</strong>
          ${barberColorsHtml}
        </div>
      </section>

      <!-- Datos del salón -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">💈 Datos del salón</h2>
          ${canSalonInfo ? "" : `<span class="badge">🔒 Solo titular</span>`}
        </div>
        ${!canSalonInfo ? `<div class="locked-notice" style="margin-bottom:12px;">🔒 Solo el titular puede cambiar esto.</div>` : ""}
        <form id="salon-info-form">
          <div class="form-field">
            <label for="set-salon-name">Nombre del salón</label>
            <input type="text" id="set-salon-name" class="input" value="${escapeHtml(state.salon.name)}" ${canSalonInfo ? "" : "disabled"}>
          </div>
          <div class="form-grid" style="margin-top:10px;">
            <div class="form-field">
              <label for="set-salon-city">Ciudad</label>
              <input type="text" id="set-salon-city" class="input" value="${escapeHtml(state.salon.city)}" ${canSalonInfo ? "" : "disabled"}>
            </div>
            <div class="form-field">
              <label for="set-salon-phone">Teléfono</label>
              <input type="text" id="set-salon-phone" class="input" value="${escapeHtml(state.salon.phone)}" ${canSalonInfo ? "" : "disabled"}>
            </div>
          </div>
          <div class="form-field" style="margin-top:10px;">
            <label for="set-salon-gmaps">Enlace reseñas Google Maps</label>
            <input type="url" id="set-salon-gmaps" class="input" value="${escapeHtml(state.salon.googleMapsReviewUrl)}" ${canSalonInfo ? "" : "disabled"}>
          </div>
          ${canSalonInfo ? `<button type="submit" class="btn btn-primary" style="margin-top:14px;">Guardar datos del salón</button>` : ""}
        </form>
      </section>

      <!-- Reglas de Autocita y Permisos -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">🛡️ Autocita anti-troll y Permisos</h2>
          ${canBooking ? "" : `<span class="badge">🔒 Solo titular</span>`}
        </div>
        ${!canBooking ? `<div class="locked-notice" style="margin-bottom:12px;">🔒 Solo el titular puede cambiar esto.</div>` : ""}
        <div class="form-field">
          <label for="set-new-client-mode">Clientes nuevos en autocita</label>
          <select id="set-new-client-mode" class="input" ${canBooking ? "" : "disabled"}>
            <option value="whatsapp_code" ${state.bookingSettings.newClientMode === "whatsapp_code" ? "selected" : ""}>Código verificación WhatsApp</option>
            <option value="manual_approval" ${state.bookingSettings.newClientMode === "manual_approval" ? "selected" : ""}>Aprobación manual del salón</option>
            <option value="both" ${state.bookingSettings.newClientMode === "both" ? "selected" : ""}>Código WhatsApp + Aprobación manual</option>
          </select>
        </div>
        <div style="margin-top:14px;display:flex;flex-direction:column;gap:8px;">
          <strong style="font-size:0.88rem;">Permisos para empleados</strong>
          <label style="display:flex;align-items:center;gap:8px;">
            <input type="checkbox" id="perm-color" ${state.permissions.employeeCan.changeOwnColor ? "checked" : ""} ${canPerms ? "" : "disabled"}>
            <span>Pueden cambiar su propio color en la agenda</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;">
            <input type="checkbox" id="perm-discounts" ${state.permissions.employeeCan.applyDiscounts ? "checked" : ""} ${canPerms ? "" : "disabled"}>
            <span>Pueden aplicar descuentos en caja</span>
          </label>
          <label style="display:flex;align-items:center;gap:8px;">
            <input type="checkbox" id="perm-cash" ${state.permissions.employeeCan.seeDailyCashTotal ? "checked" : ""} ${canPerms ? "" : "disabled"}>
            <span>Pueden ver el total de caja del día</span>
          </label>
        </div>
      </section>

      <!-- Plantillas WhatsApp y Reset -->
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">💬 Textos WhatsApp y Demo</h2>
          <span class="badge badge-accent">${escapeHtml(state.meta.storageKey)}</span>
        </div>
        <div class="form-field">
          <label for="set-tpl-reminder">Plantilla de recordatorio</label>
          <textarea id="set-tpl-reminder" class="input" rows="3" style="min-height:76px;" ${canMessages ? "" : "disabled"}>${escapeHtml(state.messageTemplates.reminder)}</textarea>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">
          ${canMessages ? `<button type="button" class="btn btn-primary btn-sm" id="btn-save-templates">Guardar texto</button>` : ""}
          ${canReset ? `<button type="button" class="btn btn-danger btn-sm" id="btn-reset-demo-inline">🔄 Resetear datos de la demo</button>` : ""}
        </div>
      </section>
    </div>
  `;

  bindSettingsEvents(ctx);
}

function bindSettingsEvents(ctx) {
  if (can("manage_appearance")) {
    const colorMap = [
      ["set-primary", "primary"],
      ["set-accent", "accent"],
      ["set-bg", "background"],
      ["set-surface", "surface"],
    ];
    for (const [elId, key] of colorMap) {
      document.getElementById(elId)?.addEventListener("input", (e) => {
        const state = getState();
        state.salon.theme[key] = e.target.value;
        state.salon.theme.preset = "personalizado";
        saveState();
        ctx.render();
      });
    }

    document.getElementById("set-mode")?.addEventListener("change", (e) => {
      const state = getState();
      state.salon.theme.mode = e.target.value;
      saveState();
      ctx.render();
    });

    document.getElementById("set-logo-file")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const allowedTypes = ["image/png", "image/jpeg", "image/webp"];
      if (!allowedTypes.includes(file.type)) {
        ctx.toast("Solo se permiten imágenes PNG, JPEG o WebP (SVG bloqueado por seguridad).");
        e.target.value = "";
        return;
      }
      if (file.size > 1024 * 1024) {
        ctx.toast("El logo no puede superar 1 MB.");
        e.target.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const state = getState();
        state.salon.theme.logoDataUrl = String(reader.result || "");
        saveState();
        ctx.render();
        ctx.toast("Logo del salón actualizado");
      };
      reader.readAsDataURL(file);
    });

    document.getElementById("btn-clear-logo")?.addEventListener("click", () => {
      const state = getState();
      state.salon.theme.logoDataUrl = null;
      saveState();
      ctx.render();
      ctx.toast("Logo restaurado a iniciales");
    });

    document.querySelectorAll("[data-barber-color]").forEach((input) => {
      input.addEventListener("input", () => {
        const state = getState();
        const b = state.barbers.find((x) => x.id === input.getAttribute("data-barber-color"));
        if (b) {
          b.color = input.value;
          saveState();
          ctx.render();
        }
      });
    });
  }

  document.getElementById("salon-info-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!can("manage_salon_info")) return;
    const gmapsUrl = document.getElementById("set-salon-gmaps").value.trim();
    if (gmapsUrl && !/^https:\/\//i.test(gmapsUrl)) {
      ctx.toast("El enlace de Google Maps debe empezar por https://");
      return;
    }
    const state = getState();
    state.salon.name = document.getElementById("set-salon-name").value.trim() || state.salon.name;
    state.salon.city = document.getElementById("set-salon-city").value.trim();
    state.salon.phone = document.getElementById("set-salon-phone").value.trim();
    state.salon.googleMapsReviewUrl = gmapsUrl;
    saveState();
    ctx.render();
    ctx.toast("Datos del salón guardados");
  });

  document.getElementById("set-new-client-mode")?.addEventListener("change", (e) => {
    if (!can("manage_booking_rules")) return;
    const state = getState();
    state.bookingSettings.newClientMode = e.target.value;
    saveState();
    ctx.toast("Regla de autocita actualizada");
  });

  if (can("manage_permissions")) {
    const permBind = [
      ["perm-color", "changeOwnColor"],
      ["perm-discounts", "applyDiscounts"],
      ["perm-cash", "seeDailyCashTotal"],
    ];
    for (const [id, key] of permBind) {
      document.getElementById(id)?.addEventListener("change", (e) => {
        const state = getState();
        state.permissions.employeeCan[key] = e.target.checked;
        saveState();
        ctx.toast("Permisos actualizados");
      });
    }
  }

  document.getElementById("btn-save-templates")?.addEventListener("click", () => {
    if (!can("manage_messages")) return;
    const state = getState();
    state.messageTemplates.reminder = document.getElementById("set-tpl-reminder").value;
    saveState();
    ctx.toast("Plantilla WhatsApp guardada");
  });
}
