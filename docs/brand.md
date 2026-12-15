# Guía de marca — Umpolung

## Concepto

- **Símbolo:** una **U** mayúscula con forma de imán de herradura. El polo azul y el polo coral representan la polaridad, y el corte diagonal de abajo es la inversión: *umpolung*. Para el producto, la idea es que atraes al cliente y se queda contigo.
- **Logotipo:** «mpolung» en una tipografía geométrica de trazo grueso. Solo dos letras llevan un corte a 45° que las atraviesa de borde a borde:
  - la **«ø»**, cortada por el centro (sí, se lee como el conjunto vacío, y es a propósito);
  - la **«u»**, cortada en la unión entre el cuenco y el asta, como el corte de polaridad de la U grande.

  Las dos enmarcan la «l», en el centro de la palabra. La «g» termina con una cola de curva suave redondeada. Con menos cortes, la palabra se lee de un vistazo y los dos que quedan ganan fuerza.

## Archivos

| Archivo | Uso |
|---|---|
| `assets/brand/umpolung-logo.svg` | Logo completo sobre fondo claro (texto azul noche) |
| `assets/brand/umpolung-logo-dark.svg` | Logo completo sobre fondo oscuro (texto blanco) |
| `assets/brand/umpolung-logo-mono.svg` | Logo a una tinta (`currentColor`): toma el color del texto donde se inserte |
| `assets/brand/umpolung-mark.svg` | Solo el símbolo, en color, sobre fondo claro |
| `assets/brand/umpolung-mark-dark.svg` | Solo el símbolo, en color, sobre fondo oscuro (azul más claro) |
| `assets/brand/umpolung-mark-mono.svg` | Solo el símbolo, a una tinta (`currentColor`) |
| `assets/brand/favicon.svg` | Favicon vectorial: ranuras más anchas para que se lean en pequeño, y el polo azul se aclara solo en pestañas oscuras |
| `favicon.ico` | Favicon clásico, 16, 32 y 48 px |
| `assets/icons/icon-192.png`, `icon-512.png` | Iconos de app (Android, escritorio) |
| `assets/icons/icon-maskable-192.png`, `icon-maskable-512.png` | Iconos adaptables de Android, con margen de seguridad |
| `assets/icons/apple-touch-icon.png` | Icono de pantalla de inicio en iPhone y iPad (180 px) |
| `assets/social/og-image.png` | Imagen al compartir un enlace por WhatsApp, redes, Slack… (1200×630) |
| `manifest.webmanifest` | Nombre, colores e iconos para instalar la app en el móvil |
| `404.html`, `offline.html` | Página de error y página sin conexión |

Todos los SVG tienen fondo transparente. Los cortes y ranuras están hechos con máscaras, así que dejan ver el fondo de verdad, sea cual sea.

## Colores

| Nombre | Hex | Uso | Contraste |
|---|---|---|---|
| Azul cobalto | `#1D4ED8` | Polo azul sobre fondo claro, botones | 6,7:1 sobre blanco |
| Azul cobalto claro | `#4777F7` | Polo azul sobre fondo oscuro | 4,6:1 sobre azul noche |
| Coral Umpolung | `#F0533F` | Polo coral, en cualquier fondo | 3,5:1 sobre blanco · 5,3:1 sobre azul noche |
| Coral texto | `#C43B2E` | Coral para **texto** sobre fondo claro | 5,2:1 sobre blanco |
| Azul noche | `#0B132B` | Texto del logo, fondos oscuros, color de tema de la app | — |
| Blanco | `#FFFFFF` | Texto del logo sobre fondo oscuro | — |

- **El coral es propio.** Es más anaranjado que el rosa coral de Airbnb (`#FF5A5F`), con el que se confundía, y tiene más contraste.
- **El coral normal no vale para texto sobre blanco** (3,5:1). Para texto, usa el coral texto. Sobre azul noche, el coral normal sí vale para texto.
- **Sobre fondos oscuros, el polo azul siempre va en azul claro.** El azul cobalto sobre azul noche solo llega a 2,7:1 y el polo se pierde. Las versiones oscuras del logo, del símbolo, de los iconos y de la imagen de enlaces ya lo llevan, y el favicon y las páginas de error lo cambian solos en modo oscuro.

## Reglas de uso

1. **En las pantallas del salón, Umpolung no compite con la peluquería.** La protagonista es el salón, con su tema y su logo. Dentro de la app hay dos opciones, y ninguna es el logo a todo color:
   - **Símbolo con los colores del salón** (recomendado). Insertar el SVG del símbolo dentro del HTML y añadir esta regla al CSS de la app. Los polos toman `--primary` y `--accent` del tema del salón, así que la U encaja en cualquier ambiente y sigue siendo reconocible por su forma:
     ```css
     .umpolung-mark path.pa { stroke: var(--primary); }
     .umpolung-mark rect.pa { fill: var(--primary); }
     .umpolung-mark path.pb { stroke: var(--accent); }
     .umpolung-mark rect.pb { fill: var(--accent); }
     ```
     Los polos del SVG llevan las clases `pa` (azul) y `pb` (coral) precisamente para esto. Se usan reglas CSS en vez de atributos `style` para no chocar con una política de seguridad de contenido (CSP) estricta.
   - **Versión a una tinta** (`-mono`), en el color de texto secundario del tema, para pies de página y la firma «con Umpolung».

   El color completo de Umpolung se reserva para nuestras superficies: favicon, icono de app, imagen de enlaces, páginas de error y web comercial.
2. **Espacio libre** alrededor del logo: como mínimo, la anchura de un asta de la U por cada lado.
3. **Tamaños mínimos:** logo completo, 120 px de ancho; símbolo solo, 16 px (el favicon ya está ajustado para eso).
4. **No** deformar, girar, cambiar los colores de los polos, añadir sombras ni rellenar las ranuras y los cortes.
5. Sobre fotos o fondos con mucho detalle, usar la versión a una tinta en blanco o en azul noche.

## Etiquetas para `<head>`

Para pegar en el `<head>` de `index.html`. Ese archivo lo mantiene la tarjeta `cod-shell-store`, por eso no se ha tocado aquí.

```html
<link rel="icon" href="favicon.ico" sizes="48x48">
<link rel="icon" href="assets/brand/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#0B132B">
<meta name="apple-mobile-web-app-title" content="Umpolung">

<!-- Previsualización al compartir enlaces (Open Graph y X/Twitter) -->
<meta property="og:type" content="website">
<meta property="og:site_name" content="Umpolung">
<meta property="og:title" content="Umpolung · Gestión para peluquerías y barberías">
<meta property="og:description" content="Damos la vuelta a tu agenda: tus clientes, sin comisiones.">
<meta property="og:image" content="https://DOMINIO/RUTA/assets/social/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Logo de Umpolung y el lema «Damos la vuelta a tu agenda»">
<meta property="og:locale" content="es_ES">
<meta name="twitter:card" content="summary_large_image">
```

`og:image` necesita una **URL absoluta**. Mientras no exista la web publicada no hay dirección real, así que hay que sustituir `https://DOMINIO/RUTA/` el día que se despliegue (por ejemplo, la dirección de GitHub Pages o el dominio propio). Sin ese cambio, WhatsApp y las redes no mostrarán la imagen.

## Páginas de error

- **`404.html`:** GitHub Pages la sirve automáticamente cuando no encuentra una página. Es **autocontenida** (estilos y logo dentro del propio HTML), así se ve bien aunque se sirva desde cualquier profundidad de la URL.
  - Tiene su propia política de seguridad de contenido (CSP) por hash: solo permite su estilo y su pequeño script.
  - El script ajusta el botón «Volver a la agenda» a la raíz correcta en GitHub Pages de proyecto (`usuario.github.io/repositorio/`). En dominio propio, el botón apunta a `/`.
- **`offline.html`:** página de «sin conexión» para cuando la app sea instalable y tenga service worker. Hoy no se usa.

Las dos se adaptan solas a modo claro u oscuro según el dispositivo.

## Regenerar

Logo, iconos y páginas salen de la geometría de `tools/brand/gen.py` (formas simples: trazos, arcos y máscaras), no de dibujos a mano. Para cambiar un grosor, un corte o un color:

```bash
python tools/brand/gen.py <carpeta_salida>          # SVG de marca, iconos fuente e imagen de enlaces
node tools/brand/render.mjs <svg> <png> <ancho> <alto>  # SVG a PNG con Chrome sin interfaz
python tools/brand/pages.py assets/brand/umpolung-mark.svg .  # 404.html y offline.html
```

`render.mjs` usa Chrome en `C:/Program Files/Google/Chrome/Application/chrome.exe`. En otro equipo hay que cambiar esa ruta. El `favicon.ico` se monta con Pillow a partir de los PNG de 16, 32 y 48 px.
