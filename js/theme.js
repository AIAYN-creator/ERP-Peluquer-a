/**
 * Gestión de tema white-label del salón y cálculo automático de contraste.
 */

export function parseHex(hex) {
  if (typeof hex !== "string") return null;
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function relativeLuminance(rgb) {
  const channel = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

/**
 * Devuelve '#FFFFFF' o '#141416' según qué texto tenga mayor contraste sobre el fondo dado.
 */
export function getContrastText(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return "#FFFFFF";
  return relativeLuminance(rgb) > 0.36 ? "#141416" : "#FFFFFF";
}

function mixHex(hexA, hexB, weightB) {
  const a = parseHex(hexA);
  const b = parseHex(hexB);
  if (!a || !b) return hexA;
  const w = Math.max(0, Math.min(1, weightB));
  const lerp = (x, y) => Math.round(x * (1 - w) + y * w);
  const toHex = (n) => n.toString(16).padStart(2, "0");
  return `#${toHex(lerp(a.r, b.r))}${toHex(lerp(a.g, b.g))}${toHex(lerp(a.b, b.b))}`;
}

/**
 * Aplica el tema del salón (salon.theme) sobre las variables CSS de :root.
 */
export function applySalonTheme(theme) {
  if (!theme) return;
  const root = document.documentElement.style;
  const isDark = theme.mode === "dark";

  const primary = theme.primary || "#1F3A5F";
  const accent = theme.accent || "#C8963E";
  const bg = theme.background || (isDark ? "#141416" : "#F7F5F2");
  const surface = theme.surface || (isDark ? "#1E1E22" : "#FFFFFF");

  const text = isDark ? "#F3F4F6" : "#1B1D21";
  const textMuted = isDark ? "#A1A7B3" : "#5B616E";
  const surfaceAlt = isDark ? mixHex(surface, "#FFFFFF", 0.06) : mixHex(surface, "#000000", 0.05);
  const border = isDark ? mixHex(surface, "#FFFFFF", 0.14) : mixHex(bg, "#000000", 0.13);

  root.setProperty("--primary", primary);
  root.setProperty("--on-primary", getContrastText(primary));
  root.setProperty("--accent", accent);
  root.setProperty("--on-accent", getContrastText(accent));
  root.setProperty("--bg", bg);
  root.setProperty("--surface", surface);
  root.setProperty("--surface-alt", surfaceAlt);
  root.setProperty("--text", text);
  root.setProperty("--text-muted", textMuted);
  root.setProperty("--border", border);
}
