import { getState, saveState, nextId, can } from "../store.js";
import { getContrastText } from "../theme.js";
import { todayISO, addDaysISO, formatEUR, escapeHtml, fillTemplate } from "../utils.js";

let lastCheckoutClientId = null;
let selectedRange = "today"; // "today" | "7d" | "all"

export function findMatchingVoucher(state, clientId, serviceId) {
  return state.vouchers.find((v) => {
    if (v.clientId !== clientId || v.sessionsUsed >= v.sessionsTotal) return false;
    const vType = state.voucherTypes.find((t) => t.id === v.voucherTypeId);
    return vType && vType.serviceIds.includes(serviceId);
  });
}

/**
 * Cobra una cita (por bono o por Tarjeta/Efectivo/Bizum), registra la venta en Caja
 * con su barbero asociado y devuelve un mensaje descriptivo para el toast.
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
      barberId: appt.barberId,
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
    barberId: appt.barberId,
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

function inRange(isoDate, range) {
  if (range === "all") return true;
  const today = todayISO();
  if (range === "today") return isoDate === today;
  const minDate = addDaysISO(today, -6);
  return isoDate >= minDate && isoDate <= today;
}

export function renderPosView(container, ctx) {
  if (!can("view_daily_cash")) {
    container.innerHTML = `<div class="locked-notice">🔒 Solo el titular puede revisar la Caja y las cuentas del salón.</div>`;
    return;
  }

  const state = getState();
  const salesInRange = state.sales.filter((s) => inRange(s.date, selectedRange));
  const apptsInRange = state.appointments.filter((a) => inRange(a.date, selectedRange));

  const totalCashCents = salesInRange.reduce((acc, s) => acc + (s.amountCents || 0), 0);
  const byMethod = { Tarjeta: 0, Efectivo: 0, Bizum: 0, BonoCount: 0 };
  for (const s of salesInRange) {
    if (s.method === "Bono") byMethod.BonoCount += 1;
    else if (byMethod[s.method] !== undefined) byMethod[s.method] += s.amountCents || 0;
  }

  const paidSalesCount = salesInRange.filter((s) => s.method !== "Bono").length;
  const avgTicketCents = paidSalesCount ? Math.round(totalCashCents / paidSalesCount) : 0;

  const doneCount = apptsInRange.filter((a) => a.status === "done").length;
  const cancelledCount = apptsInRange.filter((a) => a.status === "cancelled").length;
  const noShowAppts = apptsInRange.filter((a) => a.status === "noshow");
  const noShowLostCents = noShowAppts.reduce((acc, a) => {
    const srv = state.services.find((s) => s.id === a.serviceId);
    return acc + (srv?.priceCents || 0);
  }, 0);

  // Desglose por profesional
  const barberRowsHtml = [...state.barbers]
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map((b) => {
      const bSales = salesInRange.filter((s) => s.barberId === b.id);
      const bRevenue = bSales.reduce((acc, s) => acc + (s.amountCents || 0), 0);
      const bDone = apptsInRange.filter((a) => a.barberId === b.id && a.status === "done").length;
      const bVoucherUses = bSales.filter((s) => s.method === "Bono").length;
      const bNoShows = apptsInRange.filter((a) => a.barberId === b.id && a.status === "noshow").length;
      const sharePct = totalCashCents ? Math.round((bRevenue / totalCashCents) * 100) : 0;
      const bAvg = bDone ? Math.round(bRevenue / bDone) : 0;

      return `
        <div class="card" style="padding:14px;border-left:5px solid ${b.color};">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <span class="avatar" style="background:${b.color};color:${getContrastText(b.color)};">${escapeHtml(b.name.slice(0, 2).toUpperCase())}</span>
              <div>
                <strong>${escapeHtml(b.name)}</strong>
                <div class="text-muted" style="font-size:0.8rem;">${bDone} servicios · ${bVoucherUses} bonos · ${bNoShows} no-show</div>
              </div>
            </div>
            <div style="text-align:right;">
              <strong style="font-size:1.15rem;">${formatEUR(bRevenue)}</strong>
              <div class="text-muted" style="font-size:0.8rem;">${sharePct}% del total · Ticket ${formatEUR(bAvg)}</div>
            </div>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${sharePct}%;background:${b.color};"></div>
          </div>
        </div>
      `;
    })
    .join("");

  // Captación por canal
  const channelCounts = {};
  for (const a of apptsInRange) {
    channelCounts[a.channel] = (channelCounts[a.channel] || 0) + 1;
  }
  const channelsHtml = Object.entries(channelCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([ch, cnt]) => `<span class="badge">${escapeHtml(ch)}: <strong>${cnt}</strong></span>`)
    .join("");

  // Últimos movimientos
  const recentSalesHtml = salesInRange
    .slice(0, 10)
    .map((s) => {
      const client = state.clients.find((c) => c.id === s.clientId);
      const barber = state.barbers.find((b) => b.id === s.barberId);
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);gap:10px;">
          <div>
            <strong>${escapeHtml(s.concept)}</strong>
            <div class="text-muted" style="font-size:0.82rem;">
              ${escapeHtml(client?.name || "Cliente")} · ${barber ? escapeHtml(barber.name) : "Salón"} · ${escapeHtml(s.method)}
            </div>
          </div>
          <strong>${s.method === "Bono" ? "🎟️ Bono" : formatEUR(s.amountCents)}</strong>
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
    <div class="view-toolbar">
      <h2 class="card-title" style="font-size:1.2rem;">💶 Revisión de Caja y Métricas</h2>
      <div class="toolbar-group">
        <button type="button" class="btn btn-sm ${selectedRange === "today" ? "btn-primary" : "btn-outline"}" data-pos-range="today">Hoy</button>
        <button type="button" class="btn btn-sm ${selectedRange === "7d" ? "btn-primary" : "btn-outline"}" data-pos-range="7d">Últimos 7 días</button>
        <button type="button" class="btn btn-sm ${selectedRange === "all" ? "btn-primary" : "btn-outline"}" data-pos-range="all">Todo</button>
      </div>
    </div>

    <div class="grid-3" style="margin-bottom:18px;">
      <section class="card">
        <div class="text-muted" style="font-size:0.85rem;">Total facturado</div>
        <div style="font-size:1.9rem;font-weight:800;color:var(--primary);margin:6px 0;">${formatEUR(totalCashCents)}</div>
        <div class="text-muted" style="font-size:0.82rem;">${salesInRange.length} movimientos · Ticket medio ${formatEUR(avgTicketCents)}</div>
      </section>

      <section class="card">
        <div class="text-muted" style="font-size:0.85rem;">Por medio de pago</div>
        <div style="margin-top:8px;display:flex;flex-direction:column;gap:4px;font-size:0.9rem;">
          <div>💳 Tarjeta: <strong>${formatEUR(byMethod.Tarjeta)}</strong></div>
          <div>💵 Efectivo: <strong>${formatEUR(byMethod.Efectivo)}</strong></div>
          <div>📲 Bizum: <strong>${formatEUR(byMethod.Bizum)}</strong></div>
          <div>🎟️ Bonos canjeados: <strong>${byMethod.BonoCount}</strong></div>
        </div>
      </section>

      <section class="card">
        <div class="text-muted" style="font-size:0.85rem;">Eficiencia y canales</div>
        <div style="margin-top:8px;font-size:0.9rem;">
          <div>✅ Completadas: <strong>${doneCount}</strong> · 🚫 Canceladas: <strong>${cancelledCount}</strong> · ⚠️ No-shows: <strong>${noShowAppts.length}</strong> (${formatEUR(noShowLostCents)} perdidos)</div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;">
          ${channelsHtml || `<span class="text-muted">Sin citas en el periodo</span>`}
        </div>
      </section>
    </div>

    <section style="margin-bottom:18px;">
      <h3 class="card-title" style="margin-bottom:10px;">✂️ Desglose por profesional</h3>
      <div class="grid-3">${barberRowsHtml}</div>
    </section>

    <div class="grid-2">
      <section class="card">
        <div class="card-header">
          <h3 class="card-title">Últimos movimientos</h3>
          <span class="badge">${salesInRange.length}</span>
        </div>
        ${recentSalesHtml || `<p class="text-muted" style="margin:0;">Aún no hay cobros registrados en este periodo. Pulsa «Hecha» en cualquier cita de la Agenda para registrar uno.</p>`}
      </section>

      <section class="card">
        <div class="card-header">
          <h3 class="card-title">⭐ Pedir reseña en Google Maps</h3>
          <span class="badge badge-success">Posicionamiento gratis</span>
        </div>
        ${
          lastClient
            ? `<div class="wa-preview">${escapeHtml(reviewMsg)}</div>
               <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
                 <button type="button" class="btn btn-primary btn-sm" id="btn-sim-review-wa">📲 Simular envío WhatsApp</button>
                 <a href="${waHref}" target="_blank" rel="noopener" class="btn btn-outline btn-sm" style="text-decoration:none;">Abrir WhatsApp real</a>
               </div>`
            : `<p class="text-muted" style="margin:0;">En cuanto marques una cita como «Hecha» en la Agenda, aquí aparecerá listo el WhatsApp para pedirle reseña en Google Maps.</p>`
        }
      </section>
    </div>
  `;

  bindPosEvents(ctx, reviewMsg, lastClient);
}

function bindPosEvents(ctx, reviewMsg, lastClient) {
  const container = document.getElementById("main-content");
  if (!container) return;

  container.onclick = (e) => {
    const rangeBtn = e.target.closest("[data-pos-range]");
    if (rangeBtn) {
      selectedRange = rangeBtn.getAttribute("data-pos-range");
      ctx.render();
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
