"""Genera los SVG de la marca Umpolung a partir de geometría simple.

Uso: python gen.py <carpeta_salida>
"""
import math
import re
import sys
from pathlib import Path

BLUE = "#1D4ED8"
CORAL = "#F0533F"
BLUE_ON_DARK = "#4777F7"  # azul más claro para fondos oscuros (contraste 4,6:1 sobre azul noche)
NAVY = "#0B132B"
WHITE = "#FFFFFF"

# ---------------------------------------------------------------- U (imán)
# Caja del símbolo: 0..120 x 0..132
U_W, U_H = 120, 132
U_STROKE = 40
U_R = 40            # radio de la línea central de la curva
U_CX, U_YC = 60, 72  # centro de la curva
U_CAP = 26          # altura del polo (separado por una ranura)
U_GAP = 5           # ancho de ranuras y del corte de polaridad
CUT_DEG = 135       # ángulo del corte de polaridad (abajo a la izquierda)


def _pt(theta_deg, r=U_R):
    t = math.radians(theta_deg)
    return U_CX + r * math.cos(t), U_YC + r * math.sin(t)


def u_mark(blue=BLUE, coral=CORAL, mask_id="um", gap=U_GAP, cap_gap=True):
    """Devuelve (defs, cuerpo) del símbolo U en su caja 0..120 x 0..132.

    El azul (asta izquierda) llega más allá del corte; el coral (asta derecha y
    curva inferior) se pinta encima y termina justo en el ángulo del corte, con
    remate recto (radial). La máscara vacía la línea del corte y las ranuras de
    los polos, así que funciona sobre cualquier fondo, también transparente.
    """
    s = U_STROKE
    left_c, right_c = U_CX - U_R, U_CX + U_R
    bx, by = _pt(CUT_DEG - 15)   # el azul se mete por debajo del coral
    cx, cy = _pt(CUT_DEG)        # el coral termina en el corte
    ox, oy = _pt(CUT_DEG, U_R + s)
    ix, iy = _pt(CUT_DEG, U_R - s * 0.75)
    blue_body = (
        f'<path d="M{left_c},14 V{U_YC} A{U_R},{U_R} 0 0 0 {bx:.2f},{by:.2f}" '
        f'fill="none" stroke="{blue}" stroke-width="{s}" class="pa"/>'
        f'<rect x="0" y="0" width="{s}" height="30" rx="7" fill="{blue}" class="pa"/>'
    )
    coral_body = (
        f'<path d="M{right_c},14 V{U_YC} A{U_R},{U_R} 0 0 1 {cx:.2f},{cy:.2f}" '
        f'fill="none" stroke="{coral}" stroke-width="{s}" class="pb"/>'
        f'<rect x="{U_W - s}" y="0" width="{s}" height="30" rx="7" fill="{coral}" class="pb"/>'
    )
    cap = f'<rect x="-10" y="{U_CAP}" width="{U_W + 20}" height="{gap}" fill="black"/>' if cap_gap else ''
    defs = (
        f'<mask id="{mask_id}" maskUnits="userSpaceOnUse" x="-10" y="-10" width="{U_W + 20}" height="{U_H + 20}">'
        f'<rect x="-10" y="-10" width="{U_W + 20}" height="{U_H + 20}" fill="white"/>{cap}'
        f'<line x1="{ox:.2f}" y1="{oy:.2f}" x2="{ix:.2f}" y2="{iy:.2f}" stroke="black" stroke-width="{gap}"/>'
        f'</mask>'
    )
    body = f'<g mask="url(#{mask_id})">{blue_body}{coral_body}</g>'
    return defs, body


# ---------------------------------------------------------------- wordmark
# Línea base y=300, altura de x 110 (190..300), ascendente 145, descendente 362.
W = 36          # grosor
HW = W / 2
XT, BASE, ASC, DESC = 190, 300, 145, 362
CUT_W = 8       # ancho de los cortes a 45°
# Letras con corte a 45°. Menos es más: el ø es la firma; la g lleva además su remate diagonal.
CUT_LETTERS = {"o", "u"}  # enmarcan la «l» y la «u» repite el corte de la U grande
CUT_L = 84      # largo de cada corte (cruza el trazo entero)


def _cut(x, y, length=CUT_L):
    """Corte '/' a 45° centrado en (x, y)."""
    h = length / 2 / math.sqrt(2)
    return f'<line x1="{x - h:.2f}" y1="{y + h:.2f}" x2="{x + h:.2f}" y2="{y - h:.2f}" stroke="black" stroke-width="{CUT_W}"/>'


def _slash(cx, cy, x1, x2, y1, y2, margin=5):
    """Corte '/' a 45° que atraviesa la letra entera: pasa por (cx, cy) y llega
    de borde a borde de su caja (x1..x2, y1..y2), con un pequeño margen para que
    el remate recto no deje restos, sin tocar las letras vecinas."""
    x1, x2, y1, y2 = x1 - margin, x2 + margin, y1 - margin, y2 + margin
    lo = max(x1 - cx, cy - y2)
    hi = min(x2 - cx, cy - y1)
    return (f'<line x1="{cx + lo:.2f}" y1="{cy - lo:.2f}" x2="{cx + hi:.2f}" y2="{cy - hi:.2f}" '
            f'stroke="black" stroke-width="{CUT_W}"/>')


def _arch(xl, r, top=XT, bottom=BASE):
    """Arco tipo 'n' (línea central) de xl a xl+2r."""
    yc = top + HW + r
    return f'M{xl},{bottom} V{yc} A{r},{r} 0 0 1 {xl + 2 * r},{yc} V{bottom}'


def _arch_up(xl, r, top=XT, bottom=BASE):
    """Arco tipo 'u' (línea central)."""
    yc = bottom - HW - r
    return f'M{xl},{top} V{yc} A{r},{r} 0 0 0 {xl + 2 * r},{yc} V{top}'


def wordmark(x0, color, mask_id, cut_letters=None):
    cut_letters = CUT_LETTERS if cut_letters is None else cut_letters
    """Devuelve (defs, cuerpo, ancho) de 'mpolung' empezando en x0."""
    parts, cuts = [], []
    x = x0
    sp = 13  # espacio entre letras
    stroke = f'fill="none" stroke="{color}" stroke-width="{W}"'

    # m
    r = 33
    parts.append(f'<rect x="{x}" y="{XT}" width="{W}" height="{BASE - XT}" fill="{color}"/>')
    parts.append(f'<path d="{_arch(x + HW, r)} {_arch(x + HW + 2 * r, r)[0:0]}" {stroke}/>')
    parts.append(f'<path d="{_arch(x + HW + 2 * r, r)}" {stroke}/>')
    if "m" in cut_letters:
        cuts.append(_slash(x + (4 * r + W) / 2 + 12, XT + 55, x, x + 4 * r + W, XT, BASE))
    x += 4 * r + W + sp

    # p
    ro = 55 - HW  # radio de línea central del anillo
    parts.append(f'<rect x="{x}" y="{XT}" width="{W}" height="{DESC - XT}" fill="{color}"/>')
    pcx = x + HW + ro
    parts.append(f'<circle cx="{pcx}" cy="{XT + 55}" r="{ro}" {stroke}/>')
    if "p" in cut_letters:
        cuts.append(_slash(pcx, XT + 55, x, x + 2 * ro + W, XT, DESC))
    x += HW + 2 * ro + HW + sp

    # o (con barra: ø)
    ocx = x + HW + ro
    parts.append(f'<circle cx="{ocx}" cy="{XT + 55}" r="{ro}" {stroke}/>')
    if "o" in cut_letters:
        cuts.append(_slash(ocx, XT + 55, x, x + 2 * ro + W, XT, BASE))
    x += 2 * ro + W + sp

    # l
    parts.append(f'<rect x="{x}" y="{ASC}" width="{W}" height="{BASE - ASC}" fill="{color}"/>')
    x += W + sp

    # u
    r = 37
    parts.append(f'<path d="{_arch_up(x + HW, r)}" {stroke}/>')
    parts.append(f'<rect x="{x + 2 * r}" y="{XT}" width="{W}" height="{BASE - XT}" fill="{color}"/>')
    if "u" in cut_letters:
        cuts.append(_slash(x + 2 * r + 14, BASE - 36, x, x + 2 * r + W, XT, BASE))  # unión cuenco-asta
    x += 2 * r + W + sp + 3  # +3 de aire óptico entre trazos rectos de u y n

    # n
    parts.append(f'<rect x="{x}" y="{XT}" width="{W}" height="{BASE - XT}" fill="{color}"/>')
    parts.append(f'<path d="{_arch(x + HW, r)}" {stroke}/>')
    if "n" in cut_letters:
        cuts.append(_slash(x + (2 * r + W) / 2, XT + 55, x, x + 2 * r + W, XT, BASE))
    x += 2 * r + W + sp

    # g
    gcx = x + HW + ro
    parts.append(f'<circle cx="{gcx}" cy="{XT + 55}" r="{ro}" {stroke}/>')
    sx = gcx + ro  # línea central del asta derecha
    hook = f'M{sx},{XT} V{BASE + 8} A{ro},{DESC - HW - BASE - 8} 0 0 1 {sx - 2 * ro},{DESC - HW}'
    parts.append(f'<path d="M{sx},{XT} V{BASE + 4} A{ro},{DESC - HW - BASE - 4} 0 0 1 {sx - ro},{DESC - HW} H{sx - 2 * ro - 6}" {stroke}/>')
    # remate diagonal de la cola: una franja ancha cuyo borde derecho es la diagonal
    ex, ey = sx - 2 * ro + 10, DESC - HW
    k = 30 / math.sqrt(2)
    cuts.append(f'<line x1="{ex - k - 26:.2f}" y1="{ey - k + 26:.2f}" x2="{ex - k + 19:.2f}" y2="{ey - k - 19:.2f}" stroke="black" stroke-width="60"/>')
    if "g" in cut_letters:
        cuts.append(_slash(gcx, XT + 55, x, x + 2 * ro + W, XT, BASE))
    x += 2 * ro + W

    width = x - x0
    defs = (
        f'<mask id="{mask_id}" maskUnits="userSpaceOnUse" x="{x0 - 50}" y="100" width="{width + 100}" height="300">'
        f'<rect x="{x0 - 50}" y="100" width="{width + 100}" height="300" fill="white"/>'
        + "".join(cuts) + '</mask>'
    )
    body = f'<g mask="url(#{mask_id})">' + "".join(parts) + '</g>'
    return defs, body, width


# ---------------------------------------------------------------- composición
U_SCALE = 1.30
U_TOP = 140


def lockup(text_color, blue=BLUE, coral=CORAL, pad=24):
    ud, ub = u_mark(blue, coral, mask_id="lu")
    u_w = U_W * U_SCALE
    gap = 25
    wd, wb, ww = wordmark(pad + u_w + gap, text_color, "lw")
    total_w = pad + u_w + gap + ww + pad
    top = U_TOP - pad
    h = (DESC + 2) - U_TOP + 2 * pad
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {top} {total_w:.0f} {h:.0f}" '
        f'width="{total_w:.0f}" height="{h:.0f}" role="img" aria-label="Umpolung">'
        f'<title>Umpolung</title><defs>{ud}{wd}</defs>'
        f'<g transform="translate({pad},{U_TOP}) scale({U_SCALE})">{ub}</g>'
        f'{wb}</svg>'
    )
    return svg


def mark_svg(blue=BLUE, coral=CORAL, pad=8, cap_gap=True, gap=U_GAP, title=True):
    ud, ub = u_mark(blue, coral, mask_id="m", gap=gap, cap_gap=cap_gap)
    w, h = U_W + 2 * pad, U_H + 2 * pad
    t = '<title>Umpolung</title>' if title else ''
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-pad} {-pad} {w} {h}" '
        f'width="{w}" height="{h}" role="img" aria-label="Umpolung">{t}'
        f'<defs>{ud}</defs>{ub}</svg>'
    )


def icon_svg(bg, size=512, inset=0.18, radius=0.0, cap_gap=True, gap=U_GAP):
    """Icono cuadrado con el símbolo centrado. inset = margen relativo."""
    blue = BLUE_ON_DARK if bg == NAVY else BLUE
    ud, ub = u_mark(blue=blue, mask_id="i", gap=gap, cap_gap=cap_gap)
    avail = size * (1 - 2 * inset)
    sc = avail / U_H
    ox = (size - U_W * sc) / 2
    oy = (size - U_H * sc) / 2
    bgel = ''
    if bg:
        rx = size * radius
        bgel = f'<rect width="{size}" height="{size}" rx="{rx}" fill="{bg}"/>'
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}">'
        f'<defs>{ud}</defs>{bgel}<g transform="translate({ox:.2f},{oy:.2f}) scale({sc:.4f})">{ub}</g></svg>'
    )


def favicon_svg():
    """Favicon SVG: símbolo sin fondo, ranuras más anchas para que se lean en pequeño."""
    ud, ub = u_mark(mask_id="f", gap=9, cap_gap=True)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -0 132 132">'
        f'<style>@media (prefers-color-scheme:dark){{path.pa{{stroke:{BLUE_ON_DARK}}}rect.pa{{fill:{BLUE_ON_DARK}}}}}</style>'
        f'<defs>{ud}</defs>{ub}</svg>'
    )


def og_svg():
    """Imagen para compartir enlaces (1200x630): logo centrado, lema y franja de polaridad."""
    inner = lockup(WHITE, blue=BLUE_ON_DARK, pad=0)
    m = re.match(r'<svg [^>]*viewBox="([^"]+)"[^>]*>', inner)
    vb = m.group(1)
    vw, vh = float(vb.split()[2]), float(vb.split()[3])
    width = 820
    height = width * vh / vw
    x = (1200 - width) / 2
    body = inner[m.end():-len('</svg>')]
    font = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">'
        f'<defs><radialGradient id="glow" cx="0.5" cy="0.38" r="0.75">'
        f'<stop offset="0" stop-color="#16224A"/><stop offset="1" stop-color="{NAVY}"/></radialGradient></defs>'
        f'<rect width="1200" height="630" fill="url(#glow)"/>'
        f'<svg x="{x:.1f}" y="165" width="{width}" height="{height:.1f}" viewBox="{vb}">{body}</svg>'
        f'<text x="600" y="{165 + height + 85:.0f}" text-anchor="middle" font-family="{font}" font-size="38" font-weight="600" fill="#E6E9F2">'
        f'Damos la vuelta a tu agenda: tus clientes, sin comisiones</text>'
        f'<text x="600" y="{165 + height + 135:.0f}" text-anchor="middle" font-family="{font}" font-size="26" fill="#9AA3BF">'
        f'Gestión para peluquerías y barberías</text>'
        f'<rect x="0" y="618" width="600" height="12" fill="{BLUE}"/><rect x="600" y="618" width="600" height="12" fill="{CORAL}"/>'
        f'</svg>'
    )


def main(out):
    out = Path(out)
    (out / "brand").mkdir(parents=True, exist_ok=True)
    (out / "src").mkdir(parents=True, exist_ok=True)
    files = {
        "brand/umpolung-logo.svg": lockup(NAVY),
        "brand/umpolung-logo-dark.svg": lockup(WHITE, blue=BLUE_ON_DARK),
        "brand/umpolung-mark-dark.svg": mark_svg(BLUE_ON_DARK),
        "brand/umpolung-logo-mono.svg": lockup("currentColor", "currentColor", "currentColor"),
        "brand/umpolung-mark.svg": mark_svg(),
        "brand/umpolung-mark-mono.svg": mark_svg("currentColor", "currentColor"),
        "brand/favicon.svg": favicon_svg(),
        "src/icon-light.svg": icon_svg(WHITE, inset=0.17),
        "src/icon-dark.svg": icon_svg(NAVY, inset=0.17),
        "src/icon-maskable.svg": icon_svg(NAVY, inset=0.25),
        "src/icon-apple.svg": icon_svg(WHITE, inset=0.16),
        "src/icon-small.svg": icon_svg(None, inset=0.02, gap=10),
        "src/og-image.svg": og_svg(),
    }
    for name, svg in files.items():
        (out / name).write_text(svg, encoding="utf-8")
    print("\n".join(files))


if __name__ == "__main__":
    main(sys.argv[1])
