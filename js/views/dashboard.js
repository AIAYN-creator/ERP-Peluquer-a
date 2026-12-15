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
    <div id="roi-cards-wrap"></div>

    <section class="card" style="margin-bottom:18px;">
      <div class="card-header">
        <h2 class="card-title">🎛️ Ajusta tus números reales (en vivo)</h2>
        <span class="badge">Ticket medio detectado: ${formatEUR(m.avgTicketCents)}</span>
      </div>
      <div class="form-grid">
        <div class="form-field">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <label for="roi-staff-num">Profesionales en Booksy</label>
            <input type="number" id="roi-staff-num" class="input" min="1" max="15" step="1" value="${cur.staffCount}" style="width:92px;min-height:36px;padding:4px 8px;text-align:right;">
          </div>
          <input type="range" id="roi-staff" min="1" max="10" value="${Math.min(10, cur.staffCount)}">
        </div>
        <div class="form-field">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <label for="roi-appts-num">Citas al mes</label>
            <input type="number" id="roi-appts-num" class="input" min="0" max="5000" step="10" value="${cur.appointmentsPerMonth}" style="width:92px;min-height:36px;padding:4px 8px;text-align:right;">
          </div>
          <input type="range" id="roi-appts" min="100" max="1000" step="20" value="${Math.min(1000, Math.max(100, cur.appointmentsPerMonth))}">
        </div>
        <div class="form-field">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <label for="roi-sms-num">SMS recordatorio al mes</label>
            <input type="number" id="roi-sms-num" class="input" min="0" max="5000" step="10" value="${cur.smsPerMonth}" style="width:92px;min-height:36px;padding:4px 8px;text-align:right;">
          </div>
          <input type="range" id="roi-sms" min="0" max="800" step="25" value="${Math.min(800, cur.smsPerMonth)}">
        </div>
        <div class="form-field">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <label for="roi-noshow-num">Tasa no-show actual (%)</label>
            <input type="number" id="roi-noshow-num" class="input" min="0" max="50" step="1" value="${cur.noShowRatePct}" style="width:92px;min-height:36px;padding:4px 8px;text-align:right;">
          </div>
          <input type="range" id="roi-noshow" min="1" max="20" value="${Math.min(20, Math.max(1, cur.noShowRatePct))}">
        </div>
        <div class="form-field">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <label for="roi-vouchers-num">Bonos vendidos/mes</label>
            <input type="number" id="roi-vouchers-num" class="input" min="0" max="200" step="1" value="${saas.vouchersSoldPerMonth}" style="width:92px;min-height:36px;padding:4px 8px;text-align:right;">
          </div>
          <input type="range" id="roi-vouchers" min="0" max="30" value="${Math.min(30, saas.vouchersSoldPerMonth)}">
        </div>
        <div class="form-field">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <label for="roi-price-num">Cuota Umpolung (€/mes)</label>
            <input type="number" id="roi-price-num" class="input" min="0" max="500" step="1" value="${Math.round(saas.monthlyPriceCents / 100)}" style="width:92px;min-height:36px;padding:4px 8px;text-align:right;">
          </div>
          <input type="range" id="roi-price" min="15" max="80" step="5" value="${Math.min(80, Math.max(15, Math.round(saas.monthlyPriceCents / 100)))}">
        </div>
      </div>
    </section>

    <section>
      <div class="view-toolbar">
        <h2 class="card-title" style="font-size:1.15rem;">🚀 Plan Transición 60 días — Salida sin riesgo de Booksy</h2>
        <span class="badge badge-accent">No pagues 2 cuotas para siempre</span>
      </div>
      <div class="grid-3" id="roi-phases-wrap"></div>
    </section>

    <div class="modal-backdrop" id="modal-roi-detail" role="dialog" aria-modal="true">
      <div class="modal-dialog" style="max-width:540px;">
        <div class="modal-header">
          <h3 class="modal-title" id="roi-detail-title">Desglose del cálculo</h3>
          <button type="button" class="btn btn-outline btn-sm" id="btn-close-roi-detail">✕</button>
        </div>
        <div id="roi-detail-body"></div>
      </div>
    </div>
  `;

  updateRoiSummary(state);
  bindDashboardEvents();
}

function updateRoiSummary(state) {
  const cur = state.roi.current;
  const saas = state.roi.saas;
  const m = computeRoiMetrics(state);

  const cardsWrap = document.getElementById("roi-cards-wrap");
  if (cardsWrap) {
    cardsWrap.innerHTML = `
      <div class="grid-3" style="margin-bottom:18px;">
        <section class="card" style="border-top:4px solid var(--danger);cursor:pointer;" data-roi-detail="lose" title="Pulsa para ver el cálculo exacto">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div class="text-muted" style="font-size:0.85rem;">Lo que pagas y pierdes hoy al mes</div>
            <span class="badge" style="font-size:0.72rem;">🔍 Ver cálculo</span>
          </div>
          <div style="font-size:1.85rem;font-weight:800;color:var(--danger);margin:6px 0;">${formatEUR(m.loseTodayCents)}</div>
          <div class="text-muted" style="font-size:0.84rem;display:flex;flex-direction:column;gap:3px;">
            <span>• Cuota Booksy + SMS: <strong>${formatEUR(m.booksyFixed + m.smsCost)}</strong></span>
            <span>• Comisiones nuevos: <strong>${formatEUR(m.booksyCommission)}</strong></span>
            <span>• Plantones (${cur.noShowRatePct}%, ~${m.approxNoShowCountBefore} citas): <strong>${formatEUR(m.currentNoShowLoss)}</strong></span>
          </div>
        </section>

        <section class="card" style="border-top:4px solid var(--primary);cursor:pointer;" data-roi-detail="umpolung" title="Pulsa para ver el cálculo exacto">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div class="text-muted" style="font-size:0.85rem;">Tu cuota con ${escapeHtml(state.brand.saasName)}</div>
            <span class="badge" style="font-size:0.72rem;">🔍 Ver cálculo</span>
          </div>
          <div style="font-size:1.85rem;font-weight:800;color:var(--primary);margin:6px 0;">${formatEUR(saas.monthlyPriceCents)}<span style="font-size:0.95rem;font-weight:600;">/mes</span></div>
          <div class="text-muted" style="font-size:0.84rem;display:flex;flex-direction:column;gap:3px;">
            <span>• Recordatorios WhatsApp: <strong>0,00 €</strong> (incluidos)</span>
            <span>• Plantones bajan al ${saas.expectedNoShowRatePct}%: <strong>recuperas ~${m.recoveredAppts} citas</strong> (+${formatEUR(m.savedNoShowsCents)})</span>
          </div>
        </section>

        <section class="card" style="border-top:4px solid var(--success);cursor:pointer;" data-roi-detail="gain" title="Pulsa para ver el cálculo exacto">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div class="text-muted" style="font-size:0.85rem;">Beneficio extra estimado cada mes</div>
            <span class="badge" style="font-size:0.72rem;">🔍 Ver cálculo</span>
          </div>
          <div style="font-size:1.85rem;font-weight:800;color:var(--success);margin:6px 0;">+${formatEUR(m.monthlyNetBenefitCents)}</div>
          <div class="text-muted" style="font-size:0.84rem;display:flex;flex-direction:column;gap:3px;">
            <span>• Ahorro directo (cuota + SMS + plantones): <strong>+${formatEUR(m.directSavingsCents)}</strong></span>
            <span>• Caja extra (bonos + fidelización): <strong>+${formatEUR(m.gainExtraCents)}</strong></span>
            <span>• Al año: <strong>+${formatEUR(m.annualNetBenefitCents)}</strong></span>
          </div>
        </section>
      </div>
    `;
  }

  const phasesWrap = document.getElementById("roi-phases-wrap");
  if (phasesWrap) {
    phasesWrap.innerHTML = state.transitionPlan.phases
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
  }
}

function openRoiDetailModal(kind, state, m) {
  const cur = state.roi.current;
  const saas = state.roi.saas;
  const titleEl = document.getElementById("roi-detail-title");
  const bodyEl = document.getElementById("roi-detail-body");
  if (!titleEl || !bodyEl) return;

  const row = (label, formula, result) => `
    <div style="padding:10px 0;border-bottom:1px solid var(--border);">
      <div style="display:flex;justify-content:space-between;gap:10px;">
        <strong>${label}</strong>
        <strong>${result}</strong>
      </div>
      <div class="text-muted" style="font-size:0.84rem;margin-top:2px;">${formula}</div>
    </div>
  `;

  if (kind === "lose") {
    titleEl.textContent = "Cómo calculamos lo que pierdes hoy";
    bodyEl.innerHTML = `
      ${row("Cuota plataforma", `${formatEUR(cur.booksyMonthlyBaseCents)} base + (${cur.staffCount} − 1) × ${formatEUR(cur.booksyExtraStaffMonthlyCents)}`, formatEUR(m.booksyFixed))}
      ${row("SMS recordatorio", `${cur.smsPerMonth} SMS/mes × ${formatEUR(cur.smsUnitCostCents)}`, formatEUR(m.smsCost))}
      ${row("Comisiones nuevos clientes", `${cur.newClientsFromBooksyPerMonth} clientes × ${formatEUR(m.avgTicketCents)} × ${cur.booksyNewClientCommissionPct}%`, formatEUR(m.booksyCommission))}
      ${row("Dinero perdido en plantones", `${cur.appointmentsPerMonth} citas × ${cur.noShowRatePct}% × ${formatEUR(m.avgTicketCents)}`, formatEUR(m.currentNoShowLoss))}
      <div style="display:flex;justify-content:space-between;padding-top:12px;font-size:1.05rem;">
        <strong>Total mensual</strong>
        <strong style="color:var(--danger);">${formatEUR(m.loseTodayCents)}</strong>
      </div>
    `;
  } else if (kind === "umpolung") {
    titleEl.textContent = `Detalle de ${state.brand.saasName}`;
    const expectedLoss = Math.round(cur.appointmentsPerMonth * (saas.expectedNoShowRatePct / 100) * m.avgTicketCents);
    bodyEl.innerHTML = `
      ${row("Cuota fija mensual", "Sin suplemento por peluquero ni permanencia", `${formatEUR(saas.monthlyPriceCents)}/mes`)}
      ${row("Recordatorios por WhatsApp", "Mensajes ilimitados incluidos en la cuota", "0,00 €/mes")}
      ${row("Plantones con WhatsApp", `Bajan del ${cur.noShowRatePct}% al ${saas.expectedNoShowRatePct}% (${cur.appointmentsPerMonth} citas × ${saas.expectedNoShowRatePct}% × ${formatEUR(m.avgTicketCents)})`, formatEUR(expectedLoss))}
      ${row("Citas recuperadas al mes", `~${m.approxNoShowCountBefore} plantones antes − ~${m.approxNoShowCountBefore - m.recoveredAppts} ahora = ~${m.recoveredAppts} citas`, `+${formatEUR(m.savedNoShowsCents)}`)}
    `;
  } else {
    titleEl.textContent = "Cómo calculamos el beneficio extra";
    bodyEl.innerHTML = `
      ${row("Ahorro directo mensual", `Pierdes hoy (${formatEUR(m.loseTodayCents)}) − Coste total con ${state.brand.saasName} (${formatEUR(m.withUmpolungCents)})`, `+${formatEUR(m.directSavingsCents)}`)}
      ${row("Adelanto de caja por bonos", `${saas.vouchersSoldPerMonth} bonos/mes × ${formatEUR(saas.voucherAvgPriceCents)}`, `+${formatEUR(m.extraVouchersCents)}`)}
      ${row("Más recurrencia sin comisiones", `${cur.appointmentsPerMonth} citas × ${saas.retentionUpliftPct}% fidelización × ${formatEUR(m.avgTicketCents)}`, `+${formatEUR(m.extraRetentionCents)}`)}
      <div style="display:flex;justify-content:space-between;padding-top:12px;font-size:1.05rem;">
        <strong>Total mensual / anual</strong>
        <strong style="color:var(--success);">+${formatEUR(m.monthlyNetBenefitCents)} / +${formatEUR(m.annualNetBenefitCents)}</strong>
      </div>
    `;
  }

  document.getElementById("modal-roi-detail")?.classList.add("is-open");
}

function bindDashboardEvents() {
  const container = document.getElementById("main-content");
  if (container) {
    container.onclick = (e) => {
      const card = e.target.closest("[data-roi-detail]");
      if (card) {
        const state = getState();
        openRoiDetailModal(card.getAttribute("data-roi-detail"), state, computeRoiMetrics(state));
        return;
      }
      if (e.target.closest("#btn-close-roi-detail") || e.target.id === "modal-roi-detail") {
        document.getElementById("modal-roi-detail")?.classList.remove("is-open");
      }
    };
  }
  const bindings = [
    ["roi-staff", (val, s) => { s.roi.current.staffCount = Math.max(1, Number(val) || 1); }],
    ["roi-appts", (val, s) => { s.roi.current.appointmentsPerMonth = Math.max(0, Number(val) || 0); }],
    ["roi-sms", (val, s) => { s.roi.current.smsPerMonth = Math.max(0, Number(val) || 0); }],
    ["roi-noshow", (val, s) => { s.roi.current.noShowRatePct = Math.max(0, Math.min(100, Number(val) || 0)); }],
    ["roi-vouchers", (val, s) => { s.roi.saas.vouchersSoldPerMonth = Math.max(0, Number(val) || 0); }],
    ["roi-price", (val, s) => { s.roi.saas.monthlyPriceCents = Math.max(0, Number(val) || 0) * 100; }],
  ];

  for (const [id, updater] of bindings) {
    const rangeEl = document.getElementById(id);
    const numEl = document.getElementById(`${id}-num`);
    if (rangeEl && numEl) {
      rangeEl.oninput = () => {
        numEl.value = rangeEl.value;
        const state = getState();
        updater(rangeEl.value, state);
        saveState();
        updateRoiSummary(state);
      };
      numEl.oninput = () => {
        if (numEl.value === "") return;
        rangeEl.value = numEl.value;
        const state = getState();
        updater(numEl.value, state);
        saveState();
        updateRoiSummary(state);
      };
    }
  }
}
