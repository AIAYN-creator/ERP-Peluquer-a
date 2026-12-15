# Arquitectura de la Demo

## Stack tecnológico

- **Frontend:** HTML5 semántico, CSS3 (variables CSS para marca blanca en vivo, Flexbox y CSS Grid) y JavaScript ES6+ vanilla modular.
- **Persistencia local:** `localStorage` del navegador con esquema JSON versionado y función `resetDemoData()` para restaurar los datos iniciales de Peluquería Pozas en cualquier momento.
- **Sincronización simulada con Google Calendar:** Generación en cliente de archivos `.ics` (estándar iCalendar) listos para importar.
- **Despliegue:** 100 % estático, compatible con GitHub Pages sin pasos de build ni servidor.

## Organización prevista de archivos

```text
├── index.html                 # Shell principal de la aplicación (navegación iPad-first y modales)
├── styles/
│   ├── tokens.css             # Variables CSS (colores white-label, tipografía, radios, espaciado)
│   ├── layout.css             # Estructura responsive (iPad 1024x768, tablet y móvil)
│   └── components.css         # Tarjetas, agenda por columnas, modales, badges y calculadora ROI
├── js/
│   ├── store.js               # Estado centralizado, datos semilla y persistencia en localStorage
│   ├── utils.js               # Formateo EUR, fechas UTF-8, generador .ics y plantillas WhatsApp
│   └── views/
│       ├── dashboard.js       # Dashboard ROI + hoja de ruta Plan Transición 60 días
│       ├── agenda.js          # Agenda de 3 barberos y acciones rápidas
│       ├── barbers.js         # Fichas editables de barberos y catálogo de servicios
│       ├── clients.js         # Fichas de clientes, historial y control de no-shows
│       ├── vouchers.js        # Gestión de bonos (saldo y caducidad)
│       ├── pos.js             # Caja rápida, descuento de bono y reseña Google Maps
│       ├── booking.js         # Simulador de autocita anti-troll y QR imprimible
│       └── settings.js        # Personalización de marca blanca y reset de demo
└── docs/                      # Documentación funcional y técnica
```

## Principios de diseño

- **iPad-first y táctil:** Áreas interactivas mínimas de `44x44px`, jerarquía visual limpia para usuarios no técnicos y contraste legible en recepción.
- **UTF-8 estricto:** Soporte completo para tildes, eñes y símbolo `€` en toda la interfaz, mensajes simulados de WhatsApp y exportaciones `.ics`.
- **Renderizado determinista:** Cualquier cambio en el estado (`store.js`) persiste en `localStorage` y refresca la vista activa de forma inmediata.
