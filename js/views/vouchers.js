import { getState, saveState, nextId, can } from "../store.js";
import { todayISO, addDaysISO, formatDateES, formatEUR, escapeHtml } from "../utils.js";

export function renderVouchersView(container, ctx) {
  const state = getState();
  const canTypes = can("manage_voucher_types");

  const vouchersHtml = state.vouchers
    .map((v) => {
      const client = state.clients.find((c) => c.id === v.clientId);
      const vType = state.voucherTypes.find((t) => t.id === v.voucherTypeId);
      const remaining = Math.max(0, v.sessionsTotal - v.sessionsUsed);
      const pct = Math.min(100, Math.round((v.sessionsUsed / v.sessionsTotal) * 100));
      const isExhausted = remaining === 0;

      return `
        <article class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">${escapeHtml(client?.name || "Cliente")}</h3>
              <div class="text-muted" style="font-size:0.86rem;">${escapeHtml(vType?.name || "Bono")}</div>
            </div>
            <span class="badge ${isExhausted ? "badge-danger" : "badge-success"}">
              ${isExhausted ? "Agotado" : `${remaining} restantes`}
            </span>
          </div>
          <div class="progress-track" style="margin-bottom:8px;">
            <div class="progress-fill" style="width:${pct}%;"></div>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:0.84rem;" class="text-muted">
            <span>Usadas: ${v.sessionsUsed} / ${v.sessionsTotal}</span>
            <span>Caduca: ${formatDateES(v.expiresDate)}</span>
          </div>
        </article>
      `;
    })
    .join("");

  const typesHtml = state.voucherTypes
    .map((t) => {
      const srvNames = t.serviceIds
        .map((id) => state.services.find((s) => s.id === id)?.name)
        .filter(Boolean)
        .join(", ");
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--border);gap:10px;">
          <div>
            <strong>${escapeHtml(t.name)}</strong>
            <div class="text-muted" style="font-size:0.84rem;">${t.sessions} sesiones · ${t.validityDays} días · ${escapeHtml(srvNames)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <strong>${formatEUR(t.priceCents)}</strong>
            ${
              canTypes
                ? `<button type="button" class="btn btn-outline btn-sm" data-del-vtype="${t.id}" aria-label="Eliminar ${escapeHtml(t.name)}" style="color:var(--danger);">🗑️</button>`
                : ""
            }
          </div>
        </div>
      `;
    })
    .join("");

  container.innerHTML = `
    <div class="view-toolbar">
      <h2 class="card-title" style="font-size:1.2rem;">🎟️ Bonos activos (${state.vouchers.filter((v) => v.sessionsTotal > v.sessionsUsed).length})</h2>
      <button type="button" class="btn btn-primary" id="btn-sell-voucher">+ Vender bono</button>
    </div>

    <div class="grid-3">
      ${vouchersHtml || `<div class="card"><p class="text-muted">Todavía no hay bonos vendidos.</p></div>`}
    </div>

    <section class="card" style="margin-top:20px;">
      <div class="card-header">
        <h3 class="card-title">Catálogo de tipos de bono</h3>
        ${
          canTypes
            ? `<button type="button" class="btn btn-outline btn-sm" id="btn-new-vtype">+ Crear tipo de bono</button>`
            : `<span class="badge">🔒 Solo titular</span>`
        }
      </div>
      ${typesHtml}
      ${!canTypes ? `<div class="locked-notice" style="margin-top:12px;">🔒 Solo el titular puede crear o modificar tipos de bono.</div>` : ""}
    </section>

    <!-- Modal vender bono -->
    <div class="modal-backdrop" id="modal-sell-voucher" role="dialog" aria-modal="true">
      <div class="modal-dialog">
        <div class="modal-header">
          <h3 class="modal-title">Vender bono a cliente</h3>
          <button type="button" class="btn btn-outline btn-sm" id="btn-close-sell-voucher">✕</button>
        </div>
        <form id="sell-voucher-form">
          <div class="form-field">
            <label for="sell-v-client">Cliente</label>
            <select id="sell-v-client" class="input" required></select>
          </div>
          <div class="form-field" style="margin-top:10px;">
            <label for="sell-v-type">Tipo de bono</label>
            <select id="sell-v-type" class="input" required></select>
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:16px;">
            <button type="submit" class="btn btn-primary">Confirmar venta</button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal nuevo tipo de bono -->
    <div class="modal-backdrop" id="modal-vtype" role="dialog" aria-modal="true">
      <div class="modal-dialog">
        <div class="modal-header">
          <h3 class="modal-title">Nuevo tipo de bono</h3>
          <button type="button" class="btn btn-outline btn-sm" id="btn-close-vtype">✕</button>
        </div>
        <form id="vtype-form">
          <div class="form-field">
            <label for="vt-name">Nombre</label>
            <input type="text" id="vt-name" class="input" placeholder="Bono 10 cortes" required>
          </div>
          <div class="form-grid" style="margin-top:10px;">
            <div class="form-field">
              <label for="vt-sessions">Sesiones</label>
              <input type="number" id="vt-sessions" class="input" min="2" value="5" required>
            </div>
            <div class="form-field">
              <label for="vt-price">Precio (€)</label>
              <input type="number" id="vt-price" class="input" min="1" step="0.5" value="60" required>
            </div>
            <div class="form-field">
              <label for="vt-days">Caducidad (días)</label>
              <input type="number" id="vt-days" class="input" min="30" value="180" required>
            </div>
            <div class="form-field">
              <label for="vt-service">Servicio principal</label>
              <select id="vt-service" class="input"></select>
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:16px;">
            <button type="submit" class="btn btn-primary">Guardar tipo</button>
          </div>
        </form>
      </div>
    </div>
  `;

  bindVouchersEvents(ctx);
}

function bindVouchersEvents(ctx) {
  const container = document.getElementById("main-content");
  if (!container) return;

  container.onclick = (e) => {
    if (e.target.closest("#btn-sell-voucher")) {
      const state = getState();
      document.getElementById("sell-v-client").innerHTML = state.clients
        .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
        .join("");
      document.getElementById("sell-v-type").innerHTML = state.voucherTypes
        .map((t) => `<option value="${t.id}">${escapeHtml(t.name)} (${formatEUR(t.priceCents)})</option>`)
        .join("");
      document.getElementById("modal-sell-voucher").classList.add("is-open");
      return;
    }
    if (e.target.closest("#btn-close-sell-voucher") || e.target.id === "modal-sell-voucher") {
      document.getElementById("modal-sell-voucher")?.classList.remove("is-open");
      return;
    }
    if (e.target.closest("#btn-new-vtype") && can("manage_voucher_types")) {
      const state = getState();
      document.getElementById("vt-service").innerHTML = state.services
        .filter((s) => s.active)
        .map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`)
        .join("");
      document.getElementById("modal-vtype").classList.add("is-open");
      return;
    }
    if (e.target.closest("#btn-close-vtype") || e.target.id === "modal-vtype") {
      document.getElementById("modal-vtype")?.classList.remove("is-open");
      return;
    }
    const delVType = e.target.closest("[data-del-vtype]");
    if (delVType && can("manage_voucher_types")) {
      const id = delVType.getAttribute("data-del-vtype");
      const state = getState();
      const target = state.voucherTypes.find((t) => t.id === id);
      if (target) {
        state.voucherTypes = state.voucherTypes.filter((t) => t.id !== id);
        saveState();
        ctx.render();
        ctx.toast(`Tipo de bono "${target.name}" eliminado`);
      }
    }
  };

  document.getElementById("sell-voucher-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const state = getState();
    const clientId = document.getElementById("sell-v-client").value;
    const typeId = document.getElementById("sell-v-type").value;
    const vType = state.voucherTypes.find((t) => t.id === typeId);
    if (!vType) return;

    const purchasedDate = todayISO();
    const voucherId = nextId("bon");
    state.vouchers.unshift({
      id: voucherId,
      voucherTypeId: vType.id,
      clientId,
      sessionsTotal: vType.sessions,
      sessionsUsed: 0,
      purchasedDate,
      expiresDate: addDaysISO(purchasedDate, vType.validityDays),
      paidCents: vType.priceCents,
    });
    state.sales.unshift({
      id: nextId("vta"),
      date: purchasedDate,
      clientId,
      concept: `Venta ${vType.name}`,
      amountCents: vType.priceCents,
      method: "Tarjeta",
      voucherUsedId: null,
    });
    saveState();
    document.getElementById("modal-sell-voucher")?.classList.remove("is-open");
    ctx.render();
    ctx.toast(`Bono "${vType.name}" vendido (${formatEUR(vType.priceCents)})`);
  });

  document.getElementById("vtype-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!can("manage_voucher_types")) return;
    const state = getState();
    state.voucherTypes.push({
      id: nextId("btp"),
      name: document.getElementById("vt-name").value.trim(),
      sessions: Number(document.getElementById("vt-sessions").value) || 5,
      priceCents: Math.round((Number(document.getElementById("vt-price").value) || 0) * 100),
      validityDays: Number(document.getElementById("vt-days").value) || 180,
      serviceIds: [document.getElementById("vt-service").value],
    });
    saveState();
    document.getElementById("modal-vtype")?.classList.remove("is-open");
    ctx.render();
    ctx.toast("Tipo de bono creado");
  });
}
