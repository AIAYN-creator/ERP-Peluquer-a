# Arquitectura de la demo

## Stack tecnológico

- **Frontend:** HTML5 semántico, CSS3 (variables CSS para el tema del salón en vivo, Flexbox y CSS Grid) y JavaScript moderno sin frameworks, organizado en módulos.
- **Persistencia local:** `localStorage` del navegador, con la clave `umpolung-demo-v1`, un esquema JSON versionado y la función `resetDemoData()` para volver a los datos iniciales de Peluquería Pozas en cualquier momento.
- **Sincronización simulada con Google Calendar:** archivos `.ics` (estándar iCalendar) generados en el navegador y listos para importar.
- **Despliegue:** 100 % estático, compatible con GitHub Pages, sin compilación ni servidor.

## Organización prevista de archivos

```text
├── index.html                 # Shell de la app (navegación iPad-first, selector de usuario y modales)
├── styles/
│   ├── tokens.css             # Variables del tema del salón, colores de estado fijos, tipografía, radios y espaciado
│   ├── layout.css             # Estructura responsive (iPad 1024x768 y 820x1180, móvil)
│   └── components.css         # Tarjetas, agenda por columnas, modales, chips de skills, candados de permisos y calculadora
├── js/
│   ├── store.js               # Estado, datos de ejemplo, persistencia, sesión y permisos (can)
│   ├── theme.js               # Aplica el tema del salón y calcula contrastes y versiones suaves de cada color
│   ├── utils.js               # Formato EUR, fechas, generador .ics y plantillas de WhatsApp
│   ├── availability.js        # Horario del salón, huecos libres y detección de solapes
│   ├── qr.js                  # Generador de QR propio (sin dependencias ni servicios externos)
│   └── views/
│       ├── dashboard.js       # «Tu ahorro»: ahorro seguro frente a Booksy y balance de cada fase del plan de 60 días
│       ├── agenda.js          # Agenda con una columna por peluquero activo y acciones rápidas
│       ├── barbers.js         # Equipo: fichas, skills, colores, orden, alta y baja; carta de servicios
│       ├── clients.js         # Fichas de clientes, historial y control de no-shows
│       ├── vouchers.js        # Tipos de bono y bonos vendidos (saldo y caducidad)
│       ├── pos.js             # Caja rápida, descuento de bono y reseña en Google Maps
│       ├── booking.js         # Reservas online del titular: enlace, QR, cartel y recordatorios por WhatsApp
│       ├── public-booking.js  # Página de reservas para clientes (#reservar), sin menús del salón
│       └── settings.js        # Apariencia, equipo y permisos, horario, salón, textos, autocita y reseteo
└── docs/                      # Documentación funcional y técnica
```

## Modelo de datos

El esquema completo, con los datos de ejemplo, es el de la tarjeta aprobada `dec-brand-data` del vault del proyecto. Sus decisiones principales:

- **Marca y salón, separados:**
  - `brand` es Umpolung (nombre y lema) y el salón no la edita;
  - `salon.theme` es la apariencia del salón (ambiente, principal, acento, fondo, tarjetas, modo y logo);
  - `themePresets` guarda los seis ambientes.
- **Listas abiertas:** `barbers`, `skills`, `services`, `serviceCategories` y `voucherTypes` no tienen tamaño fijo. Las vistas recorren `barbers` filtrando `active` y ordenando por `order`; ningún código asume 3 peluqueros.
- **Skills:**
  - `skills` es el catálogo del salón;
  - cada peluquero guarda `skills: [{ skillId, level }]`, con nivel 1–3;
  - `skillLevels` da nombre a los niveles y permite ocultarlos.
- **Roles:**
  - cada peluquero tiene `accessRole` (`owner` o `employee`), y el titular tiene `pin`;
  - `permissions.employeeCan` guarda los tres permisos opcionales;
  - `session` guarda quién usa el iPad y si el PIN ya se ha introducido.
- **Fechas relativas:** las citas de ejemplo guardan `dayOffset` (días desde hoy) y hora `HH:MM`, y se convierten en fechas reales al cargar o resetear. La demo siempre parece «de esta semana».
- **Importes en céntimos enteros** (`priceCents`), formateados con `Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })`.
- **IDs con prefijo legible** (`brb-`, `srv-`, `cli-`, `bon-`, `cit-`, `vta-`), generados con el contador `meta.nextId`.
- **Versión del esquema** en `meta.schemaVersion`. Si no coincide con la guardada, se resetea a los datos de ejemplo.

## Permisos

Toda vista y todo campo editable consultan una única función `can(acción)` de `store.js`, que contiene la tabla titular/empleado de la [visión funcional](functional-overview.md). Lo que un empleado no puede hacer no aparece en el menú o se muestra bloqueado. En la demo esto es una simulación en el navegador; en producción, los permisos se comprobarán en el servidor.

## Tema del salón

`theme.js` traduce `salon.theme` y el color de cada peluquero a variables CSS:

- **Texto, texto secundario y bordes** se derivan del fondo y de las tarjetas.
- **Texto sobre color** (`--on-primary`, `--on-accent` y el texto de cada cita) es blanco o negro, según contraste WCAG ≥ 4,5:1.
- **Versión suave** de cada color, para fondos de columna y selecciones.
- **Avisos** si dos peluqueros tienen colores demasiado parecidos o un color se lee mal sobre el fondo.

Los colores de estado de la cita y el verde de WhatsApp son fijos y no se tocan.

## Principios de diseño

- **iPad primero y táctil:** zonas táctiles de al menos `44x44px`, jerarquía visual limpia para usuarios no técnicos y contraste legible en recepción.
- **UTF-8 estricto:** tildes, eñes y símbolo `€` correctos en toda la interfaz, en los mensajes de WhatsApp y en las exportaciones `.ics`.
- **Renderizado determinista:** cada cambio en el estado (`store.js`) se guarda en `localStorage` y refresca la vista activa al momento.
- **Seguridad desde la demo:**
  - el texto del usuario se pinta escapado, nunca con `innerHTML` directo;
  - el logo solo se admite en PNG, JPEG o WebP, nunca SVG;
  - los campos `.ics` se escapan;
  - política de seguridad de contenido (CSP) estricta y sin recursos externos.
  
  Detalle en [SECURITY.md](../SECURITY.md).
