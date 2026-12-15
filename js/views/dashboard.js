import { getState, saveState, can } from "../store.js";
import { formatEUR, escapeHtml } from "../utils.js";

function computeAvgTicketCents(state) {
  const activeServices = state.services.filter((s) => s.active);
  if (!state.appointments.length) {
    if (!activeServices.length) return 1500;
    return Math.round(activeServices.reduce((a, s) => a + s.priceCents, 0) / activeServices.length);
  }
  let sum = 0;
  let count = 0;
  for (const appt of state.appointments) {
    const srv = state.services.find((s) => s.id === appt.serviceId);
    if (srv) {
      sum += srv.priceCents;
      count += 1;
    }
  }
  return count ? Math.round(sum / count) : 1500;
}

function computeRoiMetrics(state) {
  const cur = state.roi.current;
  const saas = state.roi.saas;
  const avgTicketCents = computeAvgTicketCents(state);

  const booksyFixed =
    cur.booksyMonthlyBaseCents + cur.booksyExtraStaffMonthlyCents * Math.max(0, cur.staffCount - 1);
  const smsCost = cur.smsPerMonth * cur.smsUnitCostCents;
  const booksyCommission = Math.round(
    cur.newClientsFromBooksyPerMonth * avgTicketCents * (cur.booksyNewClientCommissionPct / 100)
  );
  const currentNoShowLoss = Math.round(
    cur.appointmentsPerMonth * (cur.noShowRatePct / 100) * avgTicketCents
  );
  const loseTodayCents = booksyFixed + smsCost + booksyCommission + currentNoShowLoss;

  const expectedNoShowLoss = Math.round(
    cur.appointmentsPerMonth * (saas.expectedNoShowRatePct / 100) * avgTicketCents
  );
  const withUmpolungCents = saas.monthlyPriceCents + expectedNoShowLoss;

  const extraVouchersCents = saas.vouchersSoldPerMonth * saas.voucherAvgPriceCents;
  const extraRetentionCents = Math.round(
    cur.appointmentsPerMonth * (saas.retentionUpliftPct / 100) * avgTicketCents
  );
  const gainExtraCents = extraVouchersCents + extraRetentionCents;
  const monthlyNetBenefitCents = loseTodayCents - withUmpolungCents + gainExtraCents;

  const savedNoShowsCents = Math.max(0, currentNoShowLoss - expectedNoShowLoss);
  const directSavingsCents = loseTodayCents - withUmpolungCents;
  const approxNoShowCountBefore = Math.round(cur.appointmentsPerMonth * (cur.noShowRatePct / 100));
  const approxNoShowCountAfter = Math.round(cur.appointmentsPerMonth * (saas.expectedNoShowRatePct / 100));
  const recoveredAppts = Math.max(0, approxNoShowCountBefore - approxNoShowCountAfter);

  return {
    avgTicketCents,
    booksyFixed,
    smsCost,
    booksyCommission,
    currentNoShowLoss,
    loseTodayCents,
    withUmpolungCents,
    savedNoShowsCents,
    directSavingsCents,
    approxNoShowCountBefore,
    recoveredAppts,
    extraVouchersCents,
    extraRetentionCents,
    gainExtraCents,
    monthlyNetBenefitCents,
    annualNetBenefitCents: monthlyNetBenefitCents * 12,
  };
}

export function renderDashboardView(container, ctx) {
  if (!can("view_dashboard")) {
    container.innerHTML = `<div class="locked-notice">🔒 Solo el titular puede ver el Dashboard ROI y los números del negocio.</div>`;
    return;
  }

  const state = getState();
  const cur = state.roi.current;
  const saas = state.roi.saas;
  const m = computeRoiMetrics(state);

  const phasesHtml = state.transitionPlan.phases
    .map((phase) => {
      const recurringSavedCents = Math.round((m.booksyFixed + m.smsCost) * (phase.migratedRecurringPct / 100));
      return `
        <article class="card">
          <div class="card-header">
            <div>
              <span class="badge badge-primary">Días ${phase.fromDay}–${phase.toDay}</span>
              <h3 class="card-title" style="margin-top:6px;">${escapeHtml(phase.name)}</h3>
            </div>
            <span class="badge badge-accent">${phase.migratedRecurringPct}% migrado</span>
          </div>
          <p class="text-muted" style="font-size:0.88rem;margin:0 0 10px;">${escapeHtml(phase.summary)}</p>
          <ul style="margin:0 0 10px;padding-left:18px;font-size:0.86rem;">
            ${phase.goals.map((g) => `<li>${escapeHtml(g)}</li>`).join("")}
          </ul>
          <div style="font-size:0.86rem;font-weight:700;color:var(--success);">
            Ahorro progresivo estimado: ${formatEUR(recurringSavedCents)}/mes
          </div>
        </article>
      `;
    })
    .join("");

  container.innerHTML = `
    <div class="grid-3" style="margin-bottom:18px;">
      <section class="card" style="border-top:4px solid var(--danger);">
        <div class="text-muted" style="font-size:0.85rem;">Lo que pagas y pierdes hoy al mes</div>
        <div style="font-size:1.85rem;font-weight:800;color:var(--danger);margin:6px 0;">${formatEUR(m.loseTodayCents)}</div>
        <div class="text-muted" style="font-size:0.84rem;display:flex;flex-direction:column;gap:3px;">
          <span>• Cuota Booksy + SMS: <strong>${formatEUR(m.booksyFixed + m.smsCost)}</strong></span>
          <span>• Comisiones nuevos: <strong>${formatEUR(m.booksyCommission)}</strong></span>
          <span>• Plantones (${cur.noShowRatePct}%, ~${m.approxNoShowCountBefore} citas): <strong>${formatEUR(m.currentNoShowLoss)}</strong></span>
        </div>
      </section>

      <section class="card" style="border-top:4px solid var(--primary);">
        <div class="text-muted" style="font-size:0.85rem;">Tu cuota con ${escapeHtml(state.brand.saasName)}</div>
        <div style="font-size:1.85rem;font-weight:800;color:var(--primary);margin:6px 0;">${formatEUR(saas.monthlyPriceCents)}<span style="font-size:0.95rem;font-weight:600;">/mes</span></div>
        <div class="text-muted" style="font-size:0.84rem;display:flex;flex-direction:column;gap:3px;">
          <span>• Recordatorios WhatsApp: <strong>0,00 €</strong> (incluidos)</span>
          <span>• Plantones bajan al ${saas.expectedNoShowRatePct}%: <strong>recuperas ~${m.recoveredAppts} citas</strong> (+${formatEUR(m.savedNoShowsCents)})</span>
        </div>
      </section>

      <section class="card" style="border-top:4px solid var(--success);">
        <div class="text-muted" style="font-size:0.85rem;">Beneficio extra estimado cada mes</div>
        <div style="font-size:1.85rem;font-weight:800;color:var(--success);margin:6px 0;">+${formatEUR(m.monthlyNetBenefitCents)}</div>
        <div class="text-muted" style="font-size:0.84rem;display:flex;flex-direction:column;gap:3px;">
          <span>• Ahorro directo (cuota + SMS + plantones): <strong>+${formatEUR(m.directSavingsCents)}</strong></span>
          <span>• Caja extra (bonos + fidelización): <strong>+${formatEUR(m.gainExtraCents)}</strong></span>
          <span>• Al año: <strong>+${formatEUR(m.annualNetBenefitCents)}</strong></span>
        </div>
      </section>
    </div>

    <section class="card" style="margin-bottom:18px;">
      <div class="card-header">
        <h2 class="card-title">🎛️ Ajusta tus números reales (en vivo)</h2>
        <span class="badge">Ticket medio detectado: ${formatEUR(m.avgTicketCents)}</span>
      </div>
      <div class="form-grid">
        <div class="form-field">
          <label for="roi-staff">Profesionales en Booksy: <strong>${cur.staffCount}</strong></label>
          <input type="range" id="roi-staff" min="1" max="8" value="${cur.staffCount}">
        </div>
        <div class="form-field">
          <label for="roi-appts">Citas al mes: <strong>${cur.appointmentsPerMonth}</strong></label>
          <input type="range" id="roi-appts" min="100" max="1000" step="20" value="${cur.appointmentsPerMonth}">
        </div>
        <div class="form-field">
          <label for="roi-sms">SMS recordatorio al mes: <strong>${cur.smsPerMonth}</strong></label>
          <input type="range" id="roi-sms" min="0" max="800" step="25" value="${cur.smsPerMonth}">
        </div>
        <div class="form-field">
          <label for="roi-noshow">Tasa no-show actual (%): <strong>${cur.noShowRatePct}%</strong></label>
          <input type="range" id="roi-noshow" min="1" max="20" value="${cur.noShowRatePct}">
        </div>
        <div class="form-field">
          <label for="roi-vouchers">Bonos vendidos/mes con Umpolung: <strong>${saas.vouchersSoldPerMonth}</strong></label>
          <input type="range" id="roi-vouchers" min="0" max="30" value="${saas.vouchersSoldPerMonth}">
        </div>
        <div class="form-field">
          <label for="roi-price">Cuota mensual Umpolung (€): <strong>${formatEUR(saas.monthlyPriceCents)}</strong></label>
          <input type="range" id="roi-price" min="19" max="79" step="5" value="${Math.round(saas.monthlyPriceCents / 100)}">
        </div>
      </div>
    </section>

    <section>
      <div class="view-toolbar">
        <h2 class="card-title" style="font-size:1.15rem;">🚀 Plan Transición 60 días — Salida sin riesgo de Booksy</h2>
        <span class="badge badge-accent">No pagues 2 cuotas para siempre</span>
      </div>
      <div class="grid-3">${phasesHtml}</div>
    </section>
  `;

  bindDashboardEvents(ctx);
}

function bindDashboardEvents(ctx) {
  const bindings = [
    ["roi-staff", (val, s) => { s.roi.current.staffCount = Number(val); }],
    ["roi-appts", (val, s) => { s.roi.current.appointmentsPerMonth = Number(val); }],
    ["roi-sms", (val, s) => { s.roi.current.smsPerMonth = Number(val); }],
    ["roi-noshow", (val, s) => { s.roi.current.noShowRatePct = Number(val); }],
    ["roi-vouchers", (val, s) => { s.roi.saas.vouchersSoldPerMonth = Number(val); }],
    ["roi-price", (val, s) => { s.roi.saas.monthlyPriceCents = Number(val) * 100; }],
  ];

  for (const [id, updater] of bindings) {
    const el = document.getElementById(id);
    if (el) {
      el.oninput = () => {
        const state = getState();
        updater(el.value, state);
        saveState();
        ctx.render();
      };
    }
  }
}
