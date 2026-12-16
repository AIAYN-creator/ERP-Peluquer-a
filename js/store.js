/**
 * Store centralizado de Umpolung con persistencia en localStorage,
 * resolución de fechas relativas, roles titular/empleado y can(acción).
 */

export const STORAGE_KEY = "umpolung-demo-v1";
export const SCHEMA_VERSION = 3;

function addDaysISO(offsetDays) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Fecha de ejemplo que cae en un día de jornada partida o continua (martes a viernes),
 * para que las citas de la demo nunca queden en un día cerrado ni fuera de horario.
 * Hacia el futuro avanza; hacia el pasado retrocede.
 */
function workDayISO(offsetDays) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  const step = offsetDays < 0 ? -1 : 1;
  while (![2, 3, 4, 5].includes(d.getDay())) d.setDate(d.getDate() + step);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Próximo sábado posterior a la fecha base (la cita de Hugo: le gustan los sábados). */
function nextSaturdayAfterISO(baseIso) {
  const [y, m, dd] = baseIso.split("-").map(Number);
  const d = new Date(y, m - 1, dd, 12, 0, 0);
  do d.setDate(d.getDate() + 1); while (d.getDay() !== 6);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function buildSeedData() {
  const day0 = workDayISO(0);
  const [y0, m0, d0] = day0.split("-").map(Number);
  const nextWorkDay = (() => {
    const d = new Date(y0, m0 - 1, d0, 12, 0, 0);
    do d.setDate(d.getDate() + 1); while (![2, 3, 4, 5].includes(d.getDay()));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  })();

  return {
    meta: { schemaVersion: SCHEMA_VERSION, storageKey: STORAGE_KEY, nextId: 1000 },
    brand: {
      saasName: "Umpolung",
      tagline: "Damos la vuelta a tu agenda: tus clientes, sin comisiones",
      editableBySalon: false,
      // Número de WhatsApp (solo dígitos, con prefijo de país) que recibe las opiniones de la demo.
      // Vacío: el botón «Opinar» deja elegir el contacto al abrir WhatsApp.
      feedbackPhone: "",
    },
    ui: {
      welcomeDismissed: false,
    },
    salon: {
      name: "Peluquería Pozas",
      city: "Valencia",
      address: "Valencia",
      phone: "+34 600 000 000",
      googleMapsReviewUrl: "https://g.page/r/ejemplo-peluqueria-pozas/review",
      openingHours: {
        mon: null,
        tue: ["09:30", "14:00", "16:30", "20:30"],
        wed: ["09:30", "14:00", "16:30", "20:30"],
        thu: ["09:30", "14:00", "16:30", "20:30"],
        fri: ["09:30", "20:30"],
        sat: ["09:00", "14:00"],
        sun: null,
      },
      slotMinutes: 15,
      verificar: true,
      theme: {
        preset: "clasico",
        primary: "#1F3A5F",
        accent: "#C8963E",
        background: "#F7F5F2",
        surface: "#FFFFFF",
        mode: "light",
        logoDataUrl: null,
      },
    },
    themePresets: [
      { id: "clasico", name: "Clásico", primary: "#1F3A5F", accent: "#C8963E", background: "#F7F5F2", surface: "#FFFFFF", mode: "light" },
      { id: "negro-mate", name: "Negro mate", primary: "#D4AF37", accent: "#E8E2D0", background: "#141416", surface: "#1E1E22", mode: "dark" },
      { id: "verde-botella", name: "Verde botella", primary: "#204E3B", accent: "#E3B23C", background: "#F3F1EA", surface: "#FFFFFF", mode: "light" },
      { id: "burdeos", name: "Burdeos", primary: "#6B1E2E", accent: "#D9A066", background: "#F6F0EC", surface: "#FFFFFF", mode: "light" },
      { id: "madera", name: "Madera", primary: "#5A3E2B", accent: "#B5651D", background: "#EFE6DA", surface: "#FAF6F0", mode: "light" },
      { id: "neon", name: "Neón nocturno", primary: "#7C5CFF", accent: "#00D1B2", background: "#0F1020", surface: "#1A1B2E", mode: "dark" },
    ],
    barberColorPalette: [
      "#1F3A5F", "#C8963E", "#3C7A6E", "#B23A6B", "#5B4BB7", "#D96C2C",
      "#2C8FB2", "#7A8B2E", "#8E44AD", "#C0392B", "#16A085", "#7F6A55",
    ],
    skills: [
      { id: "skl-1", name: "Degradados", emoji: "💈" },
      { id: "skl-2", name: "Skin fade", emoji: "✂️" },
      { id: "skl-3", name: "Afeitado con navaja", emoji: "🪒" },
      { id: "skl-4", name: "Arreglo de barba", emoji: "🧔" },
      { id: "skl-5", name: "Diseños y líneas", emoji: "〰️" },
      { id: "skl-6", name: "Corte clásico", emoji: "🎩" },
      { id: "skl-7", name: "Niños", emoji: "🧒" },
      { id: "skl-8", name: "Color y cubrecanas", emoji: "🎨" },
      { id: "skl-9", name: "Cortes de tendencia", emoji: "🔥" },
    ],
    skillLevels: { 1: "Básico", 2: "Avanzado", 3: "Domina", showLevels: true },
    barbers: [
      {
        id: "brb-1",
        name: "Pozas",
        role: "Propietario",
        color: "#1F3A5F",
        photoDataUrl: null,
        bio: "Más de 15 años en el oficio. Especialista en degradados limpios y afeitado tradicional con toalla caliente.",
        skills: [
          { skillId: "skl-1", level: 3 },
          { skillId: "skl-3", level: 3 },
          { skillId: "skl-4", level: 3 },
          { skillId: "skl-6", level: 2 },
        ],
        serviceIds: ["srv-1", "srv-2", "srv-3", "srv-4", "srv-5", "srv-6", "srv-7"],
        workingHours: "salon",
        acceptsNewClients: true,
        active: true,
        order: 1,
        verificar: true,
        accessRole: "owner",
        pin: "1234",
      },
      {
        id: "brb-2",
        name: "Iván",
        role: "Barbero",
        color: "#C8963E",
        photoDataUrl: null,
        bio: "Cortes de tendencia, skin fade y dibujos con máquina. El favorito de los más jóvenes.",
        skills: [
          { skillId: "skl-2", level: 3 },
          { skillId: "skl-5", level: 3 },
          { skillId: "skl-9", level: 3 },
          { skillId: "skl-1", level: 2 },
        ],
        serviceIds: ["srv-1", "srv-2", "srv-3", "srv-4", "srv-8"],
        workingHours: "salon",
        acceptsNewClients: true,
        active: true,
        order: 2,
        verificar: true,
        accessRole: "employee",
      },
      {
        id: "brb-3",
        name: "Antonio",
        role: "Barbero",
        color: "#3C7A6E",
        photoDataUrl: null,
        bio: "Paciencia con los peques y mano para el color: cubrecanas natural en barba y pelo.",
        skills: [
          { skillId: "skl-6", level: 3 },
          { skillId: "skl-7", level: 3 },
          { skillId: "skl-8", level: 3 },
          { skillId: "skl-4", level: 1 },
        ],
        serviceIds: ["srv-1", "srv-3", "srv-5", "srv-6", "srv-9"],
        workingHours: "salon",
        acceptsNewClients: false,
        active: true,
        order: 3,
        verificar: true,
        accessRole: "employee",
      },
    ],
    permissions: {
      roles: ["owner", "employee"],
      employeeCan: {
        changeOwnColor: true,
        applyDiscounts: false,
        seeDailyCashTotal: false,
      },
    },
    session: {
      currentBarberId: "brb-1",
      ownerUnlocked: true,
    },
    serviceCategories: ["Corte", "Combo", "Barba", "Color", "Extra"],
    services: [
      { id: "srv-1", name: "Corte de pelo", durationMin: 30, priceCents: 1400, category: "Corte", verificar: true, active: true },
      { id: "srv-2", name: "Degradado / Fade", durationMin: 40, priceCents: 1600, category: "Corte", verificar: true, active: true },
      { id: "srv-3", name: "Corte + barba", durationMin: 45, priceCents: 2000, category: "Combo", verificar: true, active: true },
      { id: "srv-4", name: "Arreglo de barba", durationMin: 20, priceCents: 900, category: "Barba", verificar: true, active: true },
      { id: "srv-5", name: "Afeitado clásico con toalla caliente", durationMin: 30, priceCents: 1500, category: "Barba", verificar: true, active: true },
      { id: "srv-6", name: "Corte infantil (hasta 12 años)", durationMin: 25, priceCents: 1100, category: "Corte", verificar: true, active: true },
      { id: "srv-7", name: "Jubilado / Mayores de 65", durationMin: 30, priceCents: 1100, category: "Corte", verificar: true, active: true },
      { id: "srv-8", name: "Diseño / líneas con máquina", durationMin: 15, priceCents: 500, category: "Extra", verificar: true, active: true },
      { id: "srv-9", name: "Color cubrecanas (pelo o barba)", durationMin: 30, priceCents: 1800, category: "Color", verificar: true, active: true },
    ],
    voucherTypes: [
      { id: "btp-1", name: "Bono 5 cortes", serviceIds: ["srv-1", "srv-2"], sessions: 5, priceCents: 6000, validityDays: 180 },
      { id: "btp-2", name: "Bono 5 corte + barba", serviceIds: ["srv-3"], sessions: 5, priceCents: 8500, validityDays: 180 },
      { id: "btp-3", name: "Bono 10 arreglos de barba", serviceIds: ["srv-4"], sessions: 10, priceCents: 7500, validityDays: 365 },
    ],
    clients: [
      { id: "cli-1", name: "Javier Martínez", phone: "+34 611 111 101", preferredBarberId: "brb-1", source: "habitual", visits: 24, noShowCount: 0, notes: "Degradado bajo, nº 1 en laterales. Le gusta el café solo.", blocked: false, createdDate: addDaysISO(-900) },
      { id: "cli-2", name: "Sergio Ibáñez", phone: "+34 611 111 102", preferredBarberId: "brb-2", source: "booksy", visits: 3, noShowCount: 2, notes: "Dos ausencias sin avisar en los últimos 3 meses.", blocked: false, createdDate: addDaysISO(-95) },
      { id: "cli-3", name: "Andrés Peña", phone: "+34 611 111 103", preferredBarberId: "brb-1", source: "habitual", visits: 40, noShowCount: 0, notes: "Afeitado clásico cada dos semanas.", blocked: false, createdDate: addDaysISO(-1500) },
      { id: "cli-4", name: "Lucía Gómez (madre de Hugo)", phone: "+34 611 111 104", preferredBarberId: "brb-3", source: "habitual", visits: 12, noShowCount: 0, notes: "Trae a Hugo (7 años). Prefiere sábados por la mañana.", blocked: false, createdDate: addDaysISO(-600) },
      { id: "cli-5", name: "Marcos Ruiz", phone: "+34 611 111 105", preferredBarberId: "brb-2", source: "booksy", visits: 1, noShowCount: 0, notes: "Cliente nuevo de Booksy. Skin fade.", blocked: false, createdDate: addDaysISO(-20) },
      { id: "cli-6", name: "Manuel Ferrer", phone: "+34 611 111 106", preferredBarberId: "brb-3", source: "habitual", visits: 30, noShowCount: 1, notes: "Cubrecanas en barba cada mes.", blocked: false, createdDate: addDaysISO(-1200) },
      { id: "cli-7", name: "Óscar Valls", phone: "+34 611 111 107", preferredBarberId: "brb-2", source: "autocita", visits: 0, noShowCount: 3, notes: "Tres reservas falsas desde la web anterior. En lista de control.", blocked: true, createdDate: addDaysISO(-60) },
      { id: "cli-8", name: "Pablo Sánchez", phone: "+34 611 111 108", preferredBarberId: "brb-1", source: "qr", visits: 2, noShowCount: 0, notes: "Llegó por el QR del espejo.", blocked: false, createdDate: addDaysISO(-30) },
      { id: "cli-9", name: "Josep Climent", phone: "+34 611 111 109", preferredBarberId: "brb-1", source: "habitual", visits: 55, noShowCount: 0, notes: "Jubilado. Martes a primera hora.", blocked: false, createdDate: addDaysISO(-2500) },
      { id: "cli-10", name: "Adrián Muñoz", phone: "+34 611 111 110", preferredBarberId: "brb-2", source: "booksy", visits: 5, noShowCount: 1, notes: "Diseño de líneas en el lateral.", blocked: false, createdDate: addDaysISO(-150) },
    ],
    vouchers: [
      { id: "bon-1", voucherTypeId: "btp-1", clientId: "cli-1", sessionsTotal: 5, sessionsUsed: 2, purchasedDate: addDaysISO(-40), expiresDate: addDaysISO(140), paidCents: 6000 },
      { id: "bon-2", voucherTypeId: "btp-2", clientId: "cli-3", sessionsTotal: 5, sessionsUsed: 4, purchasedDate: addDaysISO(-150), expiresDate: addDaysISO(30), paidCents: 8500 },
      { id: "bon-3", voucherTypeId: "btp-3", clientId: "cli-6", sessionsTotal: 10, sessionsUsed: 9, purchasedDate: addDaysISO(-340), expiresDate: addDaysISO(25), paidCents: 7500 },
    ],
    appointments: [
      { id: "cit-1", clientId: "cli-9", barberId: "brb-1", serviceId: "srv-7", date: day0, start: "09:30", status: day0 === addDaysISO(0) ? "done" : "confirmed", channel: "telefono", voucherId: null },
      { id: "cit-2", clientId: "cli-1", barberId: "brb-1", serviceId: "srv-2", date: day0, start: "10:15", status: "confirmed", channel: "whatsapp", voucherId: "bon-1" },
      { id: "cit-3", clientId: "cli-5", barberId: "brb-2", serviceId: "srv-2", date: day0, start: "10:00", status: "confirmed", channel: "booksy", voucherId: null },
      { id: "cit-4", clientId: "cli-2", barberId: "brb-2", serviceId: "srv-1", date: day0, start: "11:00", status: "pending", channel: "booksy", voucherId: null },
      { id: "cit-5", clientId: "cli-6", barberId: "brb-3", serviceId: "srv-9", date: day0, start: "10:30", status: "confirmed", channel: "whatsapp", voucherId: null },
      { id: "cit-6", clientId: "cli-3", barberId: "brb-1", serviceId: "srv-3", date: day0, start: "12:00", status: "pending", channel: "autocita", voucherId: "bon-2" },
      { id: "cit-7", clientId: "cli-10", barberId: "brb-2", serviceId: "srv-8", date: day0, start: "17:00", status: "confirmed", channel: "booksy", voucherId: null },
      { id: "cit-8", clientId: "cli-8", barberId: "brb-1", serviceId: "srv-1", date: nextWorkDay, start: "17:30", status: "pending", channel: "qr", voucherId: null },
      { id: "cit-9", clientId: "cli-4", barberId: "brb-3", serviceId: "srv-6", date: nextSaturdayAfterISO(day0), start: "10:00", status: "confirmed", channel: "whatsapp", voucherId: null },
      { id: "cit-10", clientId: "cli-2", barberId: "brb-2", serviceId: "srv-2", date: workDayISO(-7), start: "18:00", status: "noshow", channel: "booksy", voucherId: null },
      { id: "cit-11", clientId: "cli-1", barberId: "brb-1", serviceId: "srv-2", date: workDayISO(-21), start: "10:15", status: "done", channel: "whatsapp", voucherId: "bon-1" },
    ],
    sales: [],
    messages: [],
    bookingSettings: {
      newClientMode: "whatsapp_code",
      newClientModeOptions: ["whatsapp_code", "manual_approval", "both"],
      noShowAlertThreshold: 1,
      autoBlockThreshold: 3,
      minNoticeHours: 2,
      maxDaysAhead: 30,
    },
    messageTemplates: {
      reminder: "¡Hola, {nombre}! Te recordamos tu cita en {salon} el {fecha} a las {hora} con {barbero} ({servicio}). ¿Nos confirmas? Responde Sí o No. ¡Gracias!",
      confirmation: "¡Perfecto, {nombre}! Tu cita del {fecha} a las {hora} está confirmada. Te esperamos en {salon}.",
      cancellation: "Cita cancelada, {nombre}. Cuando quieras, reserva de nuevo aquí: {enlace}",
      verificationCode: "Tu código de verificación para reservar en {salon} es {codigo}. Caduca en 10 minutos.",
      reviewRequest: "¡Gracias por venir, {nombre}! ¿Nos dejas tu opinión en Google? Nos ayuda muchísimo: {enlaceResena}",
    },
    roi: {
      current: {
        booksyMonthlyBaseCents: 2999,
        booksyExtraStaffMonthlyCents: 2000,
        staffCount: 3,
        booksyNewClientCommissionPct: 30,
        newClientsFromBooksyPerMonth: 15,
        smsPerMonth: 400,
        smsUnitCostCents: 8,
        appointmentsPerMonth: 520,
        noShowRatePct: 8,
        verificar: true,
      },
      saas: {
        monthlyPriceCents: 3000,
        whatsappCostPerMessageCents: 0,
        expectedNoShowRatePct: 3,
        vouchersSoldPerMonth: 8,
        voucherAvgPriceCents: 7000,
      },
    },
    transitionPlan: {
      totalDays: 60,
      phases: [
        {
          id: "fase-1",
          name: "Escaparate",
          fromDay: 0,
          toDay: 14,
          summary: "Booksy sigue activo para captar clientes nuevos. Umpolung gestiona la agenda, recordatorios por WhatsApp y QR en espejo y mostrador.",
          goals: ["QR impreso en espejo y mostrador", "Recordatorios por WhatsApp para todos los habituales"],
          migratedRecurringPct: 25,
        },
        {
          id: "fase-2",
          name: "Migración",
          fromDay: 15,
          toDay: 45,
          summary: "Los habituales reservan por autocita o WhatsApp. Se venden bonos y se pide reseña en Google Maps tras cada cobro.",
          goals: ["Bonos a los 20 clientes más frecuentes", "30 reseñas nuevas en Google Maps"],
          migratedRecurringPct: 70,
        },
        {
          id: "fase-3",
          name: "Baja de Booksy",
          fromDay: 46,
          toDay: 60,
          summary: "Con los habituales migrados, se da de baja la suscripción de Booksy (o se mantiene solo el perfil gratuito si existe en su plan).",
          goals: ["Baja o reducción del plan de Booksy", "Captación de nuevos por Google Maps y QR"],
          migratedRecurringPct: 90,
          cancelsPlatform: true,
        },
      ],
    },
  };
}

let state = loadState();

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = buildSeedData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.meta || parsed.meta.schemaVersion !== SCHEMA_VERSION) {
      const seed = buildSeedData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    const seed = buildSeedData();
    return seed;
  }
}

export function getState() {
  return state;
}

export function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetDemoData() {
  localStorage.removeItem(STORAGE_KEY);
  state = buildSeedData();
  saveState();
  return state;
}

export function nextId(prefix) {
  state.meta.nextId = (state.meta.nextId || 1000) + 1;
  saveState();
  return `${prefix}-${state.meta.nextId}`;
}

export function getCurrentUser() {
  const id = state.session?.currentBarberId;
  return state.barbers.find((b) => b.id === id) || state.barbers[0];
}

export function isOwnerSession() {
  const user = getCurrentUser();
  return Boolean(user && user.accessRole === "owner" && state.session?.ownerUnlocked);
}

/**
 * Cambia de usuario activo. Si el destino es titular y la sesión está bloqueada,
 * valida el PIN de 4 dígitos.
 */
export function switchUser(barberId, pinInput = "") {
  const target = state.barbers.find((b) => b.id === barberId);
  if (!target) return { ok: false, reason: "Profesional no encontrado." };

  if (target.accessRole === "owner") {
    const expectedPin = target.pin || "1234";
    if (String(pinInput).trim() !== expectedPin) {
      return { ok: false, reason: "PIN incorrecto." };
    }
    state.session.currentBarberId = target.id;
    state.session.ownerUnlocked = true;
  } else {
    state.session.currentBarberId = target.id;
    state.session.ownerUnlocked = false;
  }
  saveState();
  return { ok: true, user: target };
}

/**
 * Tabla única de permisos (titular vs. empleado).
 */
export function can(action) {
  const user = getCurrentUser();
  if (!user) return false;
  if (user.accessRole === "owner" && state.session?.ownerUnlocked) return true;

  const emp = state.permissions?.employeeCan || {};
  switch (action) {
    case "view_agenda":
    case "manage_appointments":
    case "use_pos":
    case "manage_clients":
    case "edit_own_profile":
    case "view_booking":
    case "view_settings":
      return true;
    case "change_own_color":
      return Boolean(emp.changeOwnColor);
    case "apply_discounts":
      return Boolean(emp.applyDiscounts);
    case "view_daily_cash":
      return Boolean(emp.seeDailyCashTotal);
    case "view_dashboard":
    case "manage_team":
    case "manage_skills_catalog":
    case "manage_services":
    case "manage_voucher_types":
    case "manage_hours":
    case "manage_salon_info":
    case "manage_messages":
    case "manage_booking_rules":
    case "manage_appearance":
    case "manage_permissions":
    case "reset_demo":
    case "restore_defaults":
      return false;
    default:
      return false;
  }
}
