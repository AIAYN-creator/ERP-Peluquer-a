"""Genera 404.html y offline.html autocontenidas, con CSP por hash.

Uso: python pages.py <svg_del_simbolo> <carpeta_salida>
"""
import base64
import hashlib
import re
import sys
from pathlib import Path

CSS = """
:root{--bg:#F7F5F2;--surface:#FFFFFF;--text:#0B132B;--muted:#5B6275;--border:#E3E0DB;--blue:#1D4ED8;--coral:#F0533F}
@media (prefers-color-scheme:dark){:root{--bg:#0B132B;--surface:#131C3A;--text:#F2F4FA;--muted:#A3ABC2;--border:#22305A}path.pa{stroke:#4777F7}rect.pa{fill:#4777F7}}
*{box-sizing:border-box}
html,body{margin:0;height:100%}
body{display:flex;align-items:center;justify-content:center;padding:24px;background:var(--bg);color:var(--text);
font-family:-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased}
main{width:100%;max-width:520px;text-align:center}
.mark{width:96px;height:auto;margin:0 auto 28px;display:block}
.code{display:inline-block;font-weight:700;font-size:14px;letter-spacing:.12em;color:var(--muted);
border:1px solid var(--border);border-radius:999px;padding:6px 14px;margin-bottom:18px}
h1{font-size:30px;line-height:1.2;margin:0 0 12px}
p{font-size:18px;line-height:1.5;color:var(--muted);margin:0 0 32px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:52px;min-width:44px;padding:0 28px;
border-radius:14px;background:var(--blue);color:#fff;font-size:18px;font-weight:600;text-decoration:none}
.btn:focus-visible{outline:3px solid var(--coral);outline-offset:3px}
.bar{position:fixed;left:0;right:0;bottom:0;height:6px;background:linear-gradient(90deg,var(--blue) 50%,var(--coral) 50%)}
footer{margin-top:40px;font-size:14px;color:var(--muted)}
""".strip()

# En GitHub Pages de proyecto (usuario.github.io/repo/) la raíz es /repo/; en dominio propio, /.
JS = """
(function(){var a=document.getElementById('home');if(!a)return;var h=location.hostname;
if(/\\.github\\.io$/.test(h)){var s=location.pathname.split('/').filter(Boolean)[0];a.href=s?'/'+s+'/':'/';}})();
""".strip()

PAGES = {
    "404.html": dict(
        title="Página no encontrada · Umpolung",
        code="ERROR 404",
        h1="Esta página nos ha dado plantón",
        p="Como un no-show: la esperábamos y no ha aparecido. Puede que el enlace esté mal escrito o que la página ya no exista.",
        btn="Volver a la agenda",
        btn_href="/",
        script=True,
        noindex=True,
    ),
    "offline.html": dict(
        title="Sin conexión · Umpolung",
        code="SIN CONEXIÓN",
        h1="Ahora mismo no hay conexión",
        p="No pasa nada: lo que tenías abierto sigue guardado en este dispositivo. Vuelve a intentarlo cuando recuperes la cobertura.",
        btn="Reintentar",
        btn_href="",
        script=False,
        noindex=True,
    ),
}


def sha(s):
    return "'sha256-" + base64.b64encode(hashlib.sha256(s.encode("utf-8")).digest()).decode() + "'"


def build(mark_svg, page):
    mark = re.sub(r"<title>.*?</title>", "", mark_svg)
    mark = mark.replace("<svg ", '<svg class="mark" aria-hidden="true" focusable="false" ', 1)
    mark = re.sub(r' width="[\d.]+" height="[\d.]+"', "", mark, count=1)
    mark = mark.replace(' role="img" aria-label="Umpolung"', "")
    csp = f"default-src 'none'; style-src {sha(CSS)}; img-src 'self' data:; base-uri 'none'; form-action 'none'"
    if page["script"]:
        csp += f"; script-src {sha(JS)}"
    robots = '<meta name="robots" content="noindex">' if page["noindex"] else ""
    script = f"<script>{JS}</script>" if page["script"] else ""
    return f"""<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="{csp}">
<meta name="referrer" content="no-referrer">
{robots}
<meta name="theme-color" content="#0B132B">
<title>{page['title']}</title>
<style>{CSS}</style>
</head>
<body>
<main>
{mark}
<div class="code">{page['code']}</div>
<h1>{page['h1']}</h1>
<p>{page['p']}</p>
<a class="btn" id="home" href="{page['btn_href']}">{page['btn']}</a>
<footer>Umpolung · Gestión para peluquerías y barberías</footer>
</main>
<div class="bar" aria-hidden="true"></div>
{script}
</body>
</html>
"""


def main(mark_path, out):
    mark_svg = Path(mark_path).read_text(encoding="utf-8")
    for name, page in PAGES.items():
        (Path(out) / name).write_text(build(mark_svg, page), encoding="utf-8")
        print(name)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
