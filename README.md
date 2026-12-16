<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/umpolung-logo-dark.svg">
    <img src="assets/brand/umpolung-logo.svg" alt="Umpolung" width="520">
  </picture>
</p>

# Umpolung — Gestión para peluquerías y barberías

> **Damos la vuelta a tu agenda: tus clientes, sin comisiones.**

> **Estado:** demo funcional publicada en GitHub Pages para validarla en iPad con **Peluquería Pozas** (Valencia).
>
> 🔗 **Demo en vivo:** [https://aiayn-creator.github.io/ERP-Peluquer-a/](https://aiayn-creator.github.io/ERP-Peluquer-a/)

Umpolung es un software de gestión «todo en uno» y de marca blanca para peluquerías y barberías independientes de 1 a 10 profesionales. Se inspira en la claridad de [Tactivo](https://tactivo.es/) y resuelve problemas reales del día a día: SMS sin tildes, bonos en papel, agendas multiprofesional confusas y comisiones por cada cita.

**¿Por qué «Umpolung»?** En química orgánica, *umpolung* es la inversión de polaridad de un grupo funcional. Aquí invertimos la relación con el cliente: deja de pertenecer a la plataforma y vuelve a ser del salón.

---

## El salón se siente en casa

Umpolung es la plataforma, pero **la protagonista es la peluquería**. Nada del salón está escrito en el código: el titular lo puede cambiar todo desde la propia app, en cualquier momento.

- **Apariencia propia:**
  - seis ambientes predefinidos (Clásico, Negro mate, Verde botella, Burdeos, Madera, Neón nocturno);
  - colores sueltos editables: principal, acento, fondo y tarjetas;
  - modo claro u oscuro, y logo del salón.
- **Contraste garantizado:** la app ajusta sola el texto para que siempre se lea bien.
- **Equipo abierto:** añadir, editar, desactivar y reordenar peluqueros, cada uno con su color en la agenda, su foto, su bio y su horario.
- **Skills:** cada salón crea su catálogo («Skin fade», «Afeitado con navaja», «Color», «Niños»…). Cada peluquero elige las suyas con nivel (Básico, Avanzado, Domina), y el cliente nuevo las ve al reservar para saber con quién ir.
- **Todo lo demás también es editable:** servicios, precios, duraciones, bonos, horarios, textos de WhatsApp y reglas de autocita.

Umpolung solo aparece de forma discreta: en el pie de página, en la pantalla de inicio y en la firma de los mensajes.

---

## Roles: el titular manda, el equipo trabaja

- **Titular:** lo puede cambiar todo.
- **Empleado:** agenda, caja, bonos, clientes y su propia ficha. No toca precios, equipo, apariencia ni números del negocio.
- **Permisos opcionales para empleados:** el titular decide si pueden cambiar su propio color, aplicar descuentos o ver la caja del día.

En la demo, los roles se simulan con un selector de usuario y un PIN para el titular. **No es seguridad real.** Las cuentas de verdad llegan en producción (ver [SECURITY.md](SECURITY.md)).

---

## Propuesta de valor: Plan Transición 60 días

No le pedimos a la barbería que apague de golpe su canal actual. Le ofrecemos una **salida sin riesgo**:

1. **Escaparate (días 0–14):** Booksy sigue captando clientes nuevos. Umpolung gestiona la agenda, los recordatorios por WhatsApp y el **QR en espejo y mostrador**.
2. **Migración (días 15–45):** los clientes habituales reservan por autocita o WhatsApp. Se venden **bonos de sesiones** y, tras cada cobro, se pide una **reseña en Google Maps** con un toque.
3. **Independencia (días 46–60):** con los habituales migrados, el salón da de baja Booksy o reduce su plan, ahorra costes fijos y deja de pagar comisiones.

---

## Módulos de la demo

- **Agenda multiprofesional:**
  - una columna por peluquero activo, en el orden y color que elija el salón; en iPad vertical caben sin desplazarse;
  - cada empleado empieza viendo solo sus citas (en el móvil, una sola columna) y puede pasar a «Todos»;
  - no deja guardar dos citas a la vez para el mismo peluquero y avisa si una cita cae fuera del horario;
  - estados de cita: pendiente, confirmada, cancelada, no-show, cobrada;
  - exportación `.ics` que simula la sincronización con Google Calendar.
- **Equipo, skills y servicios:** fichas editables de cada peluquero, catálogo de skills y carta de servicios con precios y duraciones.
- **Bonos, clientes y caja:**
  - venta de bonos y control del saldo y la caducidad;
  - fichas de cliente con notas y alerta de no-shows;
  - cobro rápido que descuenta el bono;
  - petición de reseña en Google Maps.
- **Reservas online y WhatsApp:**
  - página de reservas para clientes (`#reservar`), pensada para el móvil: servicio, peluquero (o «me da igual»), día y hora;
  - solo ofrece huecos libres dentro del horario del salón, con la antelación mínima y el máximo de días configurados;
  - reserva protegida (código por WhatsApp o aprobación manual para clientes nuevos, alerta de no-shows y números bloqueados);
  - QR real, generado en el navegador, que abre esa página; cartel imprimible para el espejo o el mostrador;
  - recordatorios con tildes correctas y respuestas «Sí» o «No» que actualizan la agenda.
- **Tu ahorro:** lo que el salón paga hoy a Booksy frente a la cuota de Umpolung. El titular ve como cifra principal solo el ahorro seguro (cuotas, SMS y comisiones). Menos plantones y el cobro por adelantado de bonos se muestran aparte, como estimación y como liquidez. El plan de 60 días enseña el balance de cada fase, incluida la etapa en la que se pagan las dos cuotas.
- **Guía y opiniones:** una guía de 5 pasos al abrir la agenda y un botón «Opinar» con preguntas concretas que se envían por WhatsApp. El número que recibe las opiniones se pone en `brand.feedbackPhone` (en `js/store.js`); si está vacío, quien opina elige el contacto.
- **Ajustes:** apariencia, equipo y permisos, servicios, bonos, horario, datos del salón, textos de WhatsApp y reglas de autocita. Cada sección tiene su «Restaurar valores de ejemplo».

Todo se guarda en `localStorage` y se puede volver al estado inicial con el botón de reseteo de la demo.

---

## Qué no es la demo

- No tiene servidor, base de datos en la nube ni cuentas reales.
- No conecta con APIs reales: WhatsApp Business, Google Calendar, pagos y VeriFactu se simulan.
- Los clientes de ejemplo son ficticios. **Nunca** deben cargarse datos personales reales en la demo publicada.

---

## Hacia producción

Ideas ya acordadas para la aplicación real:

- **Ordenador del mostrador** con la sesión del salón abierta y cambio rápido de usuario por PIN.
- **Móvil de cada empleado** con su propio usuario, su agenda y sus clientes.
- **Alta de empleados por invitación del titular:** enlace de un solo uso por WhatsApp, que caduca y se puede revocar.
- **Los clientes son del salón:** un empleado que se va no se lleva la lista.

Requisitos de seguridad para llegar ahí: [SECURITY.md](SECURITY.md).

---

## Estructura del proyecto

```text
.
├── index.html       # Shell de la app (navegación adaptada a iPad, vistas y modales)
├── 404.html         # Página de error 404 (autocontenida)
├── offline.html     # Página «sin conexión» para la futura app instalable
├── manifest.webmanifest  # Nombre, colores e iconos para instalar la app
├── favicon.ico
├── assets/
│   ├── brand/       # Logo, símbolo y favicon en SVG (color, oscuro y una tinta)
│   ├── icons/       # Iconos de app (192, 512, maskable, Apple)
│   └── social/      # Imagen para previsualizar enlaces (1200×630)
├── docs/            # Documentación técnica y funcional (incluye la guía de marca)
├── js/
│   ├── store.js     # Estado, datos de ejemplo, roles y persistencia en localStorage
│   ├── utils.js     # Moneda, fechas, .ics y plantillas de WhatsApp
│   └── views/       # Una vista por módulo (agenda, caja, bonos, autocita, ajustes…)
├── styles/
│   ├── tokens.css      # Variables de tema del salón y colores de estado
│   ├── layout.css      # Shell responsive, iPad primero
│   └── components.css  # Tarjetas, agenda, modales, calculadora
├── tools/brand/     # Generador de logo, iconos y páginas a partir de la geometría
├── SECURITY.md      # Capas de seguridad de la demo y de producción
├── LICENSE
└── README.md
```

---

## Ejecución local

Es una web estática (HTML5, CSS3 y JavaScript moderno sin frameworks ni compilación):

1. Abre `index.html` en el navegador, o levanta un servidor estático local (`python -m http.server`).
2. Pruébala en tamaño iPad (1024×768 y 820×1180) y móvil.
3. Lista para desplegar en **GitHub Pages**.

---

## Seguridad

Las capas de protección de la demo y de producción están en [SECURITY.md](SECURITY.md). Si encuentras una vulnerabilidad, no abras una incidencia pública: usa el reporte privado de GitHub (**Security → Report a vulnerability**).

---

## Licencia

Software propietario. **Todos los derechos reservados.** Consulta [LICENSE](LICENSE). Queda prohibida la copia, modificación o redistribución sin autorización expresa por escrito.
