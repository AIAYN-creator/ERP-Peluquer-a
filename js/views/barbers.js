import { getState, saveState, nextId, getCurrentUser, can } from "../store.js";
import { getContrastText } from "../theme.js";
import { formatEUR, escapeHtml } from "../utils.js";

let editingBarberId = null;
let editingServiceId = null;

export function renderBarbersView(container, ctx) {
  const state = getState();
  const currentUser = getCurrentUser();
  const isOwner = can("manage_team");
  const sortedBarbers = [...state.barbers].sort((a, b) => (a.order || 0) - (b.order || 0));

  const barbersHtml = sortedBarbers
    .map((b, idx) => {
      const canEditThis = isOwner || (can("edit_own_profile") && b.id === currentUser.id);
      const skillsHtml = (b.skills || [])
        .map((bs) => {
          const sk = state.skills.find((s) => s.id === bs.skillId);
          if (!sk) return "";
          const lvl = state.skillLevels?.showLevels ? ` · ${state.skillLevels[bs.level] || ""}` : "";
          return `<span class="skill-chip">${escapeHtml(sk.emoji || "")} ${escapeHtml(sk.name)}${escapeHtml(lvl)}</span>`;
        })
        .join("");

      return `
        <article class="card" style="opacity:${b.active ? 1 : 0.6};">
          <div class="card-header">
            <div style="display:flex;align-items:center;gap:12px;">
              <span class="avatar" style="width:44px;height:44px;background:${b.color};color:${getContrastText(b.color)};">
                ${escapeHtml(b.name.slice(0, 2).toUpperCase())}
              </span>
              <div>
                <h3 class="card-title">${escapeHtml(b.name)}</h3>
                <div class="text-muted" style="font-size:0.84rem;">${escapeHtml(b.role)} · ${b.active ? "Activo" : "Inactivo"}</div>
              </div>
            </div>
            <span class="badge ${b.acceptsNewClients ? "badge-success" : ""}">
              ${b.acceptsNewClients ? "Acepta nuevos" : "Solo habituales"}
            </span>
          </div>
          <p class="text-muted" style="font-size:0.9rem;margin:0 0 12px;">${escapeHtml(b.bio || "Sin descripción.")}</p>
          <div class="chip-list" style="margin-bottom:14px;">${skillsHtml || '<span class="text-muted">Sin skills</span>'}</div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            ${canEditThis ? `<button type="button" class="btn btn-outline btn-sm" data-edit-barber="${b.id}">Editar ficha</button>` : ""}
            ${
              isOwner
                ? `
                  <button type="button" class="btn btn-outline btn-sm" data-move-barber="${b.id}:-1" ${idx === 0 ? "disabled" : ""}>▲</button>
                  <button type="button" class="btn btn-outline btn-sm" data-move-barber="${b.id}:1" ${idx === sortedBarbers.length - 1 ? "disabled" : ""}>▼</button>
                  <button type="button" class="btn btn-outline btn-sm" data-toggle-barber="${b.id}">
                    ${b.active ? "Desactivar" : "Activar"}
                  </button>
                `
                : ""
            }
          </div>
        </article>
      `;
    })
    .join("");

  const servicesHtml = state.services
    .map(
      (s) => `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid var(--border);opacity:${s.active ? 1 : 0.5};">
        <div>
          <strong>${escapeHtml(s.name)}</strong>
          <div class="text-muted" style="font-size:0.84rem;">${escapeHtml(s.category)} · ${s.durationMin} min</div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <strong>${formatEUR(s.priceCents)}</strong>
          ${
            can("manage_services")
              ? `<button type="button" class="btn btn-outline btn-sm" data-edit-service="${s.id}">Editar</button>
                 <button type="button" class="btn btn-outline btn-sm" data-del-service="${s.id}" aria-label="Eliminar ${escapeHtml(s.name)}" style="color:var(--danger);">🗑️</button>`
              : ""
          }
        </div>
      </div>
    `
    )
    .join("");

  const skillsCatalogHtml = state.skills
    .map(
      (sk) => `
      <span class="skill-chip">
        ${escapeHtml(sk.emoji || "")} ${escapeHtml(sk.name)}
        ${can("manage_skills_catalog") ? `<button type="button" data-del-skill="${sk.id}" style="border:none;background:none;cursor:pointer;color:var(--danger);font-weight:700;" aria-label="Quitar">×</button>` : ""}
      </span>
    `
    )
    .join("");

  container.innerHTML = `
    <div class="view-toolbar">
      <h2 class="card-title" style="font-size:1.2rem;">Equipo de profesionales (${state.barbers.filter((b) => b.active).length} activos)</h2>
      <div class="toolbar-group">
        ${
          isOwner
            ? `<button type="button" class="btn btn-primary" id="btn-add-barber">+ Añadir profesional</button>`
            : `<span class="badge">🔒 Solo el titular añade o reordena equipo</span>`
        }
      </div>
    </div>

    <div class="grid-3">${barbersHtml}</div>

    <div class="grid-2" style="margin-top:20px;">
      <section class="card">
        <div class="card-header">
          <h3 class="card-title">🏷️ Catálogo de skills</h3>
          ${can("manage_skills_catalog") ? "" : `<span class="badge">🔒 Solo titular</span>`}
        </div>
        <div class="chip-list" style="margin-bottom:14px;">${skillsCatalogHtml}</div>
        ${
          can("manage_skills_catalog")
            ? `<form id="skill-add-form" style="display:flex;gap:8px;">
                <input type="text" id="new-skill-emoji" class="input" placeholder="✂️" style="width:64px;" maxlength="4">
                <input type="text" id="new-skill-name" class="input" placeholder="Nueva skill (ej. Rizos)" required>
                <button type="submit" class="btn btn-primary">Añadir</button>
              </form>`
            : `<div class="locked-notice">🔒 Solo el titular puede modificar el catálogo de skills.</div>`
        }
      </section>

      <section class="card">
        <div class="card-header">
          <h3 class="card-title">💈 Carta de servicios</h3>
          ${
            can("manage_services")
              ? `<button type="button" class="btn btn-primary btn-sm" id="btn-add-service">+ Servicio</button>`
              : `<span class="badge">🔒 Solo titular</span>`
          }
        </div>
        <div>${servicesHtml}</div>
      </section>
    </div>

    <!-- Modal editar barbero -->
    <div class="modal-backdrop" id="modal-barber" role="dialog" aria-modal="true">
      <div class="modal-dialog" style="max-width:560px;max-height:90vh;overflow-y:auto;">
        <div class="modal-header">
          <h3 class="modal-title" id="modal-barber-title">Ficha de profesional</h3>
          <button type="button" class="btn btn-outline btn-sm" id="btn-close-barber-modal">✕</button>
        </div>
        <form id="barber-form">
          <div class="form-grid">
            <div class="form-field">
              <label for="brb-name">Nombre</label>
              <input type="text" id="brb-name" class="input" required>
            </div>
            <div class="form-field">
              <label for="brb-role">Rol / Puesto</label>
              <input type="text" id="brb-role" class="input" required>
            </div>
            <div class="form-field">
              <label for="brb-color">Color en agenda</label>
              <input type="color" id="brb-color" class="input" style="padding:4px;">
            </div>
            <div class="form-field">
              <label for="brb-new-clients">Clientes nuevos en autocita</label>
              <select id="brb-new-clients" class="input">
                <option value="true">Sí, acepta nuevos</option>
                <option value="false">Solo habituales</option>
              </select>
            </div>
          </div>
          <div class="form-field" style="margin-top:12px;">
            <label for="brb-bio">Especialidades / Bio</label>
            <textarea id="brb-bio" class="input" rows="2" style="min-height:70px;"></textarea>
          </div>
          <div class="form-field" style="margin-top:12px;">
            <label>Skills asignadas</label>
            <div id="brb-skills-picker" class="chip-list"></div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
            <button type="submit" class="btn btn-primary">Guardar ficha</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal editar servicio -->
    <div class="modal-backdrop" id="modal-service" role="dialog" aria-modal="true">
      <div class="modal-dialog">
        <div class="modal-header">
          <h3 class="modal-title" id="modal-service-title">Servicio</h3>
          <button type="button" class="btn btn-outline btn-sm" id="btn-close-service-modal">✕</button>
        </div>
        <form id="service-form">
          <div class="form-field">
            <label for="srv-name">Nombre del servicio</label>
            <input type="text" id="srv-name" class="input" required>
          </div>
          <div class="form-grid" style="margin-top:10px;">
            <div class="form-field">
              <label for="srv-cat">Categoría</label>
              <select id="srv-cat" class="input"></select>
            </div>
            <div class="form-field">
              <label for="srv-dur">Duración (min)</label>
              <input type="number" id="srv-dur" class="input" min="5" step="5" required>
            </div>
            <div class="form-field">
              <label for="srv-price">Precio (€)</label>
              <input type="number" id="srv-price" class="input" min="0" step="0.5" required>
            </div>
            <div class="form-field">
              <label for="srv-active">Estado</label>
              <select id="srv-active" class="input">
                <option value="true">Activo</option>
                <option value="false">Oculto</option>
              </select>
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px;">
            <button type="button" class="btn btn-danger" id="btn-delete-service" style="display:none;">Eliminar</button>
            <button type="submit" class="btn btn-primary">Guardar servicio</button>
          </div>
        </form>
      </div>
    </div>
  `;

  bindBarbersEvents(ctx);
}

function openBarberModal(barberId = null) {
  const state = getState();
  const isOwner = can("manage_team");
  const canColor = isOwner || can("change_own_color");
  editingBarberId = barberId;
  const b = barberId ? state.barbers.find((x) => x.id === barberId) : null;

  document.getElementById("modal-barber-title").textContent = b ? `Editar: ${b.name}` : "Nuevo profesional";
  const nameIn = document.getElementById("brb-name");
  const roleIn = document.getElementById("brb-role");
  const colorIn = document.getElementById("brb-color");
  const newCliIn = document.getElementById("brb-new-clients");
  const bioIn = document.getElementById("brb-bio");

  nameIn.value = b ? b.name : "";
  roleIn.value = b ? b.role : "Barbero";
  colorIn.value = b ? b.color : state.barberColorPalette[state.barbers.length % state.barberColorPalette.length];
  newCliIn.value = b ? String(b.acceptsNewClients) : "true";
  bioIn.value = b ? b.bio || "" : "";

  nameIn.disabled = !isOwner;
  roleIn.disabled = !isOwner;
  newCliIn.disabled = !isOwner;
  colorIn.disabled = !canColor;

  const selectedIds = new Set((b?.skills || []).map((s) => s.skillId));
  document.getElementById("brb-skills-picker").innerHTML = state.skills
    .map(
      (sk) => `
      <label class="skill-chip" style="cursor:pointer;">
        <input type="checkbox" name="brb-skill" value="${sk.id}" ${selectedIds.has(sk.id) ? "checked" : ""}>
        ${escapeHtml(sk.emoji || "")} ${escapeHtml(sk.name)}
      </label>
    `
    )
    .join("");

  document.getElementById("modal-barber").classList.add("is-open");
}

function openServiceModal(serviceId = null) {
  const state = getState();
  editingServiceId = serviceId;
  const s = serviceId ? state.services.find((x) => x.id === serviceId) : null;
  document.getElementById("modal-service-title").textContent = s ? "Editar servicio" : "Nuevo servicio";
  document.getElementById("srv-name").value = s ? s.name : "";
  document.getElementById("srv-cat").innerHTML = state.serviceCategories
    .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
    .join("");
  document.getElementById("srv-cat").value = s ? s.category : state.serviceCategories[0];
  document.getElementById("srv-dur").value = s ? s.durationMin : 30;
  document.getElementById("srv-price").value = s ? (s.priceCents / 100).toFixed(2) : "15.00";
  document.getElementById("srv-active").value = s ? String(s.active) : "true";
  const delBtn = document.getElementById("btn-delete-service");
  if (delBtn) delBtn.style.display = s ? "inline-flex" : "none";
  document.getElementById("modal-service").classList.add("is-open");
}

function deleteServiceById(serviceId, ctx) {
  if (!can("manage_services") || !serviceId) return;
  const state = getState();
  const target = state.services.find((s) => s.id === serviceId);
  if (!target) return;
  state.services = state.services.filter((s) => s.id !== serviceId);
  state.barbers.forEach((b) => {
    b.serviceIds = (b.serviceIds || []).filter((id) => id !== serviceId);
  });
  state.voucherTypes.forEach((t) => {
    t.serviceIds = (t.serviceIds || []).filter((id) => id !== serviceId);
  });
  saveState();
  document.getElementById("modal-service")?.classList.remove("is-open");
  ctx.render();
  ctx.toast(`Servicio "${target.name}" eliminado`);
}

function bindBarbersEvents(ctx) {
  const container = document.getElementById("main-content");
  if (!container) return;

  container.onclick = (e) => {
    if (e.target.closest("#btn-add-barber") && can("manage_team")) {
      openBarberModal(null);
      return;
    }
    const editBrb = e.target.closest("[data-edit-barber]");
    if (editBrb) {
      openBarberModal(editBrb.getAttribute("data-edit-barber"));
      return;
    }
    if (e.target.closest("#btn-close-barber-modal") || e.target.id === "modal-barber") {
      document.getElementById("modal-barber")?.classList.remove("is-open");
      return;
    }
    const moveBtn = e.target.closest("[data-move-barber]");
    if (moveBtn && can("manage_team")) {
      const [id, dirStr] = moveBtn.getAttribute("data-move-barber").split(":");
      const dir = Number(dirStr);
      const state = getState();
      const sorted = [...state.barbers].sort((a, b) => (a.order || 0) - (b.order || 0));
      const idx = sorted.findIndex((b) => b.id === id);
      const swapIdx = idx + dir;
      if (idx >= 0 && swapIdx >= 0 && swapIdx < sorted.length) {
        const tmp = sorted[idx].order;
        sorted[idx].order = sorted[swapIdx].order;
        sorted[swapIdx].order = tmp;
        saveState();
        ctx.render();
      }
      return;
    }
    const toggleBtn = e.target.closest("[data-toggle-barber]");
    if (toggleBtn && can("manage_team")) {
      const state = getState();
      const b = state.barbers.find((x) => x.id === toggleBtn.getAttribute("data-toggle-barber"));
      if (b) {
        b.active = !b.active;
        saveState();
        ctx.render();
        ctx.toast(`${b.name} ${b.active ? "activado" : "desactivado (historial conservado)"}`);
      }
      return;
    }
    const delSkill = e.target.closest("[data-del-skill]");
    if (delSkill && can("manage_skills_catalog")) {
      const skillId = delSkill.getAttribute("data-del-skill");
      const state = getState();
      state.skills = state.skills.filter((s) => s.id !== skillId);
      state.barbers.forEach((b) => {
        b.skills = (b.skills || []).filter((s) => s.skillId !== skillId);
      });
      saveState();
      ctx.render();
      return;
    }
    if (e.target.closest("#btn-add-service") && can("manage_services")) {
      openServiceModal(null);
      return;
    }
    const editSrv = e.target.closest("[data-edit-service]");
    if (editSrv && can("manage_services")) {
      openServiceModal(editSrv.getAttribute("data-edit-service"));
      return;
    }
    const delSrv = e.target.closest("[data-del-service]");
    if (delSrv && can("manage_services")) {
      deleteServiceById(delSrv.getAttribute("data-del-service"), ctx);
      return;
    }
    if (e.target.closest("#btn-delete-service") && editingServiceId) {
      deleteServiceById(editingServiceId, ctx);
      return;
    }
    if (e.target.closest("#btn-close-service-modal") || e.target.id === "modal-service") {
      document.getElementById("modal-service")?.classList.remove("is-open");
    }
  };

  document.getElementById("skill-add-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!can("manage_skills_catalog")) return;
    const state = getState();
    const emoji = document.getElementById("new-skill-emoji").value.trim() || "✨";
    const name = document.getElementById("new-skill-name").value.trim();
    if (!name) return;
    state.skills.push({ id: nextId("skl"), name, emoji });
    saveState();
    ctx.render();
    ctx.toast(`Skill "${name}" añadida`);
  });

  document.getElementById("barber-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const state = getState();
    const isOwner = can("manage_team");
    const checkedSkills = [...document.querySelectorAll('input[name="brb-skill"]:checked')].map((el) => ({
      skillId: el.value,
      level: 2,
    }));

    if (editingBarberId) {
      const b = state.barbers.find((x) => x.id === editingBarberId);
      if (b) {
        b.bio = document.getElementById("brb-bio").value.trim();
        b.skills = checkedSkills;
        if (isOwner || can("change_own_color")) {
          b.color = document.getElementById("brb-color").value;
        }
        if (isOwner) {
          b.name = document.getElementById("brb-name").value.trim();
          b.role = document.getElementById("brb-role").value.trim();
          b.acceptsNewClients = document.getElementById("brb-new-clients").value === "true";
        }
      }
    } else if (isOwner) {
      state.barbers.push({
        id: nextId("brb"),
        name: document.getElementById("brb-name").value.trim(),
        role: document.getElementById("brb-role").value.trim(),
        color: document.getElementById("brb-color").value,
        photoDataUrl: null,
        bio: document.getElementById("brb-bio").value.trim(),
        skills: checkedSkills,
        serviceIds: state.services.map((s) => s.id),
        workingHours: "salon",
        acceptsNewClients: document.getElementById("brb-new-clients").value === "true",
        active: true,
        order: state.barbers.length + 1,
        accessRole: "employee",
      });
    }
    saveState();
    document.getElementById("modal-barber")?.classList.remove("is-open");
    ctx.render();
    ctx.toast("Ficha guardada");
  });

  document.getElementById("service-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!can("manage_services")) return;
    const state = getState();
    const payload = {
      name: document.getElementById("srv-name").value.trim(),
      category: document.getElementById("srv-cat").value,
      durationMin: Number(document.getElementById("srv-dur").value) || 30,
      priceCents: Math.round((Number(document.getElementById("srv-price").value) || 0) * 100),
      active: document.getElementById("srv-active").value === "true",
    };
    if (editingServiceId) {
      const s = state.services.find((x) => x.id === editingServiceId);
      if (s) Object.assign(s, payload);
    } else {
      state.services.push({ id: nextId("srv"), ...payload });
    }
    saveState();
    document.getElementById("modal-service")?.classList.remove("is-open");
    ctx.render();
    ctx.toast("Servicio guardado");
  });
}
