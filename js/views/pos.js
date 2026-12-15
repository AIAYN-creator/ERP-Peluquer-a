import { getState, saveState, nextId, can } from "../store.js";
import { todayISO, formatEUR, escapeHtml, fillTemplate } from "../utils.js";

let lastCheckoutClientId = null;

export function findMatchingVoucher(state, clientId, serviceId) {
  return state.vouchers.find((v) => {
    if (v.clientId !== clientId || v.sessionsUsed >= v.sessionsTotal) return false;
    const vType = state.voucherTypes.find((t) => t.id === v.voucherTypeId);
    return vType && vType.serviceIds.includes(serviceId);
  });
}

/**
 * Cobra una cita (por bono o por Tarjeta/Efectivo/Bizum), registra la venta en Caja
 * y devuelve un mensaje descriptivo para el toast.
 */
export function checkoutAppointment(apptId, { method = "Tarjeta", voucherId = null } = {}) {
  const state = getState();
  const appt = state.appointments.find((a) => a.id === apptId);
  if (!appt) return { ok: false, message: "Cita no encontrada." };

  const service = state.services.find((s) => s.id === appt.serviceId);
  const client = state.clients.find((c) => c.id === appt.clientId);

  if (voucherId) {
    const voucher = state.vouchers.find((v) => v.id === voucherId);
    if (!voucher || voucher.sessionsUsed >= voucher.sessionsTotal) {
      return { ok: false, message: "El bono no tiene sesiones disponibles." };
    }
    voucher.sessionsUsed += 1;
    appt.status = "done";
    appt.voucherId = voucher.id;
    appt.paymentMethod = "Bono";
    if (client) client.visits = (client.visits || 0) + 1;
    state.sales.unshift({
      id: nextId("vta"),
      date: todayISO(),
      clientId: appt.clientId,
      concept: `${service?.name || "Servicio"} (canje bono)`,
      amountCents: 0,
      method: "Bono",
      voucherUsedId: voucher.id,
    });
    lastCheckoutClientId = appt.clientId;
    saveState();
    return {
      ok: true,
      message: `Sesión descontada del bono. Quedan ${voucher.sessionsTotal - voucher.sessionsUsed}.`,
    };
  }

  const amountCents = service?.priceCents || 0;
  appt.status = "done";
  appt.paymentMethod = method;
  if (client) client.visits = (client.visits || 0) + 1;
  state.sales.unshift({
    id: nextId("vta"),
    date: todayISO(),
    clientId: appt.clientId,
    concept: service?.name || "Servicio",
    amountCents,
    method,
    voucherUsedId: null,
  });
  lastCheckoutClientId = appt.clientId;
  saveState();
  return {
    ok: true,
    message: `Cobrado ${formatEUR(amountCents)} (${method})`,
  };
}

export function renderPosView(container, ctx) {
  const state = getState();
  const today = todayISO();
  const pendingAppts = state.appointments
    .filter((a) => a.date === today && (a.status === "confirmed" || a.status === "pending"))
    .sort((a, b) => a.start.localeCompare(b.start));

  const todaySales = state.sales.filter((s) => s.date === today);
  const dailyTotalCents = todaySales.reduce((acc, s) => acc + (s.amountCents || 0), 0);

  const pendingHtml = pendingAppts
    .map((a) => {
      const client = state.clients.find((c) => c.id === a.clientId);
      const service = state.services.find((s) => s.id === a.serviceId);
      const barber = state.barbers.find((b) => b.id === a.barberId);
      const voucher = findMatchingVoucher(state, a.clientId, a.serviceId);
      const remaining = voucher ? voucher.sessionsTotal - voucher.sessionsUsed : 0;

      return `
        <div class="card" style="padding:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div>
              <strong>${escapeHtml(a.start)} · ${escapeHtml(client?.name || "Cliente")}</strong>
              <div class="text-muted" style="font-size:0.86rem;">
                ${escapeHtml(service?.name || "")} con ${escapeHtml(barber?.name || "")} · ${formatEUR(service?.priceCents || 0)}
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${
                voucher
                  ? `<button type="button" class="btn btn-accent btn-sm" data-checkout-voucher="${a.id}:${voucher.id}">
                      🎟️ Canjear bono (quedan ${remaining})
                    </button>`
                  : ""
              }
              <button type="button" class="btn btn-primary btn-sm" data-checkout-cash="${a.id}:Tarjeta">💳 Tarjeta</button>
              <button type="button" class="btn btn-outline btn-sm" data-checkout-cash="${a.id}:Efectivo">💵 Efectivo</button>
              <button type="button" class="btn btn-outline btn-sm" data-checkout-cash="${a.id}:Bizum">📲 Bizum</button>
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  const lastClient = lastCheckoutClientId
    ? state.clients.find((c) => c.id === lastCheckoutClientId)
    : null;
  const safeReviewUrl = /^https:\/\//i.test(state.salon.googleMapsReviewUrl || "")
    ? state.salon.googleMapsReviewUrl
    : "https://g.page/";
  const reviewMsg = lastClient
    ? fillTemplate(state.messageTemplates.reviewRequest, {
        nombre: lastClient.name.split(" ")[0],
        enlaceResena: safeReviewUrl,
      })
    : "";

  const waHref = lastClient
    ? `https://wa.me/${lastClient.phone.replace(/\D/g, "")}?text=${encodeURIComponent(reviewMsg)}`
    : "#";

  container.innerHTML = `
    <div class="grid-2" style="margin-bottom:18px;">
      <section class="card">
        <div class="card-header">
          <h2 class="card-title">💶 Caja del día (${today})</h2>
          <span class="badge">${todaySales.length} cobros</span>
        </div>
        ${
          can("view_daily_cash")
            ? `<div style="font-size:2rem;font-weight:800;color:var(--primary);">${formatEUR(dailyTotalCents)}</div>
               <div class="text-muted" style="font-size:0.86rem;">Incluye ventas de servicios y bonos de hoy.</div>`
            : `<div class="locked-notice">🔒 Total de caja oculto para empleados (solo el titular lo ve).</div>`
        }
      </section>

      <section class="card">
        <div class="card-header">
          <h2 class="card-title">⭐ Pedir reseña en Google Maps</h2>
          <span class="badge badge-success">Posicionamiento gratis</span>
        </div>
        ${
          lastClient
            ? `<div class="wa-preview">${escapeHtml(reviewMsg)}</div>
               <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
                 <button type="button" class="btn btn-primary btn-sm" id="btn-sim-review-wa">📲 Simular envío WhatsApp</button>
                 <a href="${waHref}" target="_blank" rel="noopener" class="btn btn-outline btn-sm" style="text-decoration:none;">Abrir WhatsApp real</a>
               </div>`
            : `<p class="text-muted" style="margin:0;">Cobra una cita de hoy para lanzar aquí en 1 clic la petición de reseña en Google Maps por WhatsApp.</p>`
        }
      </section>
    </div>

    <section class="card">
      <div class="card-header">
        <h3 class="card-title">Citas de hoy pendientes de cobro (${pendingAppts.length})</h3>
        ${can("apply_discounts") ? `<span class="badge badge-accent">Descuentos habilitados</span>` : `<span class="badge">Sin permiso de descuentos</span>`}
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${pendingHtml || `<p class="text-muted">Todas las citas de hoy están cobradas.</p>`}
      </div>
    </section>
  `;

  bindPosEvents(ctx, reviewMsg, lastClient);
}

function bindPosEvents(ctx, reviewMsg, lastClient) {
  const container = document.getElementById("main-content");
  if (!container) return;

  container.onclick = (e) => {
    const voucherBtn = e.target.closest("[data-checkout-voucher]");
    if (voucherBtn) {
      const [apptId, voucherId] = voucherBtn.getAttribute("data-checkout-voucher").split(":");
      const res = checkoutAppointment(apptId, { method: "Bono", voucherId });
      if (res.ok) ctx.render();
      ctx.toast(res.message);
      return;
    }

    const cashBtn = e.target.closest("[data-checkout-cash]");
    if (cashBtn) {
      const [apptId, method] = cashBtn.getAttribute("data-checkout-cash").split(":");
      const res = checkoutAppointment(apptId, { method });
      if (res.ok) ctx.render();
      ctx.toast(res.message);
      return;
    }

    if (e.target.closest("#btn-sim-review-wa") && lastClient) {
      const state = getState();
      state.messages.unshift({
        id: nextId("msg"),
        clientId: lastClient.id,
        type: "review_request",
        text: reviewMsg,
        sentAt: new Date().toISOString(),
      });
      saveState();
      ctx.toast(`WhatsApp de reseña enviado a ${lastClient.name}`);
    }
  };
}
