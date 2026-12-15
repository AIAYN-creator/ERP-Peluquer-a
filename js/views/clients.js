import { getState, saveState, nextId, can } from "../store.js";
import { escapeHtml } from "../utils.js";

let searchTerm = "";
let editingClientId = null;

export function renderClientsView(container, ctx) {
  const state = getState();
  const q = searchTerm.trim().toLowerCase();
  const filtered = state.clients.filter(
    (c) => !q || c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q)
  );

  const cardsHtml = filtered
    .map((c) => {
      const prefBarber = state.barbers.find((b) => b.id === c.preferredBarberId);
      const activeVoucher = state.vouchers.find(
        (v) => v.clientId === c.id && v.sessionsTotal > v.sessionsUsed
      );
      return `
        <article class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">${escapeHtml(c.name)}</h3>
              <div class="text-muted" style="font-size:0.86rem;">${escapeHtml(c.phone)}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
              ${c.blocked ? `<span class="badge badge-danger">🚫 Bloqueado</span>` : ""}
              ${c.noShowCount > 0 ? `<span class="badge badge-warning">⚠️ ${c.noShowCount} no-show</span>` : ""}
            </div>
          </div>
          <p class="text-muted" style="font-size:0.88rem;margin:0 0 10px;">
            ${escapeHtml(c.notes || "Sin notas técnicas.")}
          </p>
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">
            <span class="badge">Visitas: ${c.visits}</span>
            <span class="badge">Origen: ${escapeHtml(c.source)}</span>
            ${prefBarber ? `<span class="badge">Barbero: ${escapeHtml(prefBarber.name)}</span>` : ""}
            ${activeVoucher ? `<span class="badge badge-accent">🎟️ Bono (${activeVoucher.sessionsTotal - activeVoucher.sessionsUsed} disp.)</span>` : ""}
          </div>
          <button type="button" class="btn btn-outline btn-sm" data-edit-client="${c.id}">Ver / Editar ficha</button>
        </article>
      `;
    })
    .join("");

  container.innerHTML = `
    <div class="view-toolbar">
      <div class="toolbar-group" style="flex:1;max-width:380px;">
        <input type="search" id="client-search" class="input" placeholder="Buscar por nombre o teléfono..." value="${escapeHtml(searchTerm)}">
      </div>
      <button type="button" class="btn btn-primary" id="btn-new-client">+ Nuevo cliente</button>
    </div>

    <div class="grid-3">
      ${cardsHtml || `<div class="card"><p class="text-muted">No hay clientes que coincidan.</p></div>`}
    </div>

    <div class="modal-backdrop" id="modal-client" role="dialog" aria-modal="true">
      <div class="modal-dialog" style="max-width:520px;">
        <div class="modal-header">
          <h3 class="modal-title" id="modal-client-title">Ficha de cliente</h3>
          <button type="button" class="btn btn-outline btn-sm" id="btn-close-client-modal">✕</button>
        </div>
        <form id="client-form">
          <div class="form-grid">
            <div class="form-field">
              <label for="cli-name">Nombre</label>
              <input type="text" id="cli-name" class="input" required>
            </div>
            <div class="form-field">
              <label for="cli-phone">Teléfono</label>
              <input type="text" id="cli-phone" class="input" placeholder="+34 600 000 000" required>
            </div>
            <div class="form-field">
              <label for="cli-barber">Barbero habitual</label>
              <select id="cli-barber" class="input"></select>
            </div>
            <div class="form-field">
              <label for="cli-source">Origen</label>
              <select id="cli-source" class="input">
                <option value="habitual">Habitual</option>
                <option value="booksy">Booksy</option>
                <option value="qr">QR salón</option>
                <option value="autocita">Autocita</option>
              </select>
            </div>
          </div>
          <div class="form-field" style="margin-top:10px;">
            <label for="cli-notes">Notas técnicas / Preferencias</label>
            <textarea id="cli-notes" class="input" rows="3" style="min-height:76px;"></textarea>
          </div>
          <div class="form-field" style="margin-top:10px;${can("manage_booking_rules") ? "" : "display:none;"}">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
              <input type="checkbox" id="cli-blocked" ${can("manage_booking_rules") ? "" : "disabled"}>
              <span>Bloquear en autocita (lista de control anti-troll)</span>
            </label>
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:16px;">
            <button type="submit" class="btn btn-primary">Guardar cliente</button>
          </div>
        </form>
      </div>
    </div>
  `;

  bindClientsEvents(ctx);
}

function openClientModal(clientId = null) {
  const state = getState();
  editingClientId = clientId;
  const c = clientId ? state.clients.find((x) => x.id === clientId) : null;

  document.getElementById("modal-client-title").textContent = c ? c.name : "Nuevo cliente";
  document.getElementById("cli-name").value = c ? c.name : "";
  document.getElementById("cli-phone").value = c ? c.phone : "";
  document.getElementById("cli-barber").innerHTML = state.barbers
    .filter((b) => b.active)
    .map((b) => `<option value="${b.id}">${escapeHtml(b.name)}</option>`)
    .join("");
  document.getElementById("cli-barber").value = c ? c.preferredBarberId : state.barbers[0]?.id || "";
  document.getElementById("cli-source").value = c ? c.source : "habitual";
  document.getElementById("cli-notes").value = c ? c.notes || "" : "";
  document.getElementById("cli-blocked").checked = c ? Boolean(c.blocked) : false;

  document.getElementById("modal-client").classList.add("is-open");
}

function bindClientsEvents(ctx) {
  const container = document.getElementById("main-content");
  if (!container) return;

  const searchInput = document.getElementById("client-search");
  if (searchInput) {
    searchInput.oninput = () => {
      searchTerm = searchInput.value;
      ctx.render();
      const el = document.getElementById("client-search");
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    };
  }

  container.onclick = (e) => {
    if (e.target.closest("#btn-new-client")) {
      openClientModal(null);
      return;
    }
    const editBtn = e.target.closest("[data-edit-client]");
    if (editBtn) {
      openClientModal(editBtn.getAttribute("data-edit-client"));
      return;
    }
    if (e.target.closest("#btn-close-client-modal") || e.target.id === "modal-client") {
      document.getElementById("modal-client")?.classList.remove("is-open");
    }
  };

  document.getElementById("client-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const state = getState();
    const payload = {
      name: document.getElementById("cli-name").value.trim(),
      phone: document.getElementById("cli-phone").value.trim(),
      preferredBarberId: document.getElementById("cli-barber").value,
      source: document.getElementById("cli-source").value,
      notes: document.getElementById("cli-notes").value.trim(),
    };
    if (can("manage_booking_rules")) {
      payload.blocked = document.getElementById("cli-blocked").checked;
    }

    if (editingClientId) {
      const c = state.clients.find((x) => x.id === editingClientId);
      if (c) Object.assign(c, payload);
    } else {
      state.clients.unshift({
        id: nextId("cli"),
        ...payload,
        visits: 0,
        noShowCount: 0,
        blocked: payload.blocked || false,
      });
    }
    saveState();
    document.getElementById("modal-client")?.classList.remove("is-open");
    ctx.render();
    ctx.toast("Ficha de cliente guardada");
  });
}
