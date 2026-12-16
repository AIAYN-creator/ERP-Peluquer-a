# Visión funcional de la demo

## Caso de validación inicial: Peluquería Pozas (Valencia)

La demo de **Umpolung** arranca con datos de ejemplo realistas inspirados en **Peluquería Pozas** (Valencia), para que el equipo la pruebe en un iPad sin explicaciones previas. Son solo el punto de partida: el titular puede cambiarlos todos desde la app.

- **Equipo inicial:** Pozas (titular), Iván y Antonio, cada uno con su color en la agenda, su bio y sus skills. Se pueden añadir más peluqueros, editarlos, desactivarlos o cambiar su orden.
- **Servicios iniciales editables:** corte de pelo, degradado, corte y barba, arreglo de barba, afeitado clásico, corte infantil, jubilado, diseño con máquina y color cubrecanas. Precios en `€` y duraciones configurables.
- **Clientes de ejemplo ficticios**, incluidos casos de no-show y una reserva falsa bloqueada, para enseñar la autocita anti-troll. Nunca se cargan datos reales de clientes.

## Principio: el salón se siente en casa

Umpolung es la plataforma, pero la protagonista es la peluquería. Nada del salón está fijo en el código:

- **Apariencia:**
  - seis ambientes predefinidos (Clásico, Negro mate, Verde botella, Burdeos, Madera y Neón nocturno);
  - colores sueltos editables: principal, acento, fondo y tarjetas;
  - modo claro u oscuro, y logo del salón.
  
  La app calcula sola el color del texto para que siempre se lea bien, y avisa si dos peluqueros tienen colores demasiado parecidos.
- **Lo que no se personaliza:** los colores de estado de la cita, porque tienen significado y deben ser iguales en todos los salones.
- **Umpolung aparece de forma discreta:** pie de página, pantalla de inicio y firma de WhatsApp.

## Roles: titular y empleado

| Puede… | Titular | Empleado |
|---|---|---|
| Usar agenda, caja, bonos y fichas de clientes | Sí | Sí |
| Editar su propia ficha (foto, bio, skills) | Sí | Sí |
| Cambiar su color, aplicar descuentos, ver la caja del día | Sí | Si el titular lo permite |
| Equipo, servicios, bonos, horarios, apariencia, textos, reglas de autocita, dashboard, permisos y reseteo | Sí | No |

En el iPad, se cambia de persona tocando el avatar. El titular entra con PIN (`1234` en la demo). Para un empleado, lo que no puede tocar no aparece en el menú o se ve bloqueado con un candado y el texto «Solo el titular puede cambiar esto».

En la demo, los roles son una simulación en el navegador, no seguridad real (ver [SECURITY.md](../SECURITY.md)).

## Módulos y flujos clave

1. **Agenda multiprofesional + Google Calendar:**
   - Una columna por peluquero activo (de 1 a 10), en el orden y color que elija el salón. Si no caben, las columnas bajan a una fila nueva: nunca hay que desplazarse en horizontal.
   - Cada empleado abre la agenda viendo solo sus citas; en el móvil es una única columna. El titular empieza en «Todos».
   - Al crear o mover una cita se comprueba que el peluquero no tenga otra a la vez y que esté dentro del horario (fuera de horario se puede forzar pulsando de nuevo).
   - Creación, edición y cambio de estado de citas: `Pendiente`, `Confirmada`, `Cancelada`, `No-show` y `Cobrada`. El color del peluquero rellena la cita, y el estado se muestra con una franja lateral y un icono.
   - Exportación `.ics` para demostrar la compatibilidad con Google Calendar.
2. **Equipo, skills y servicios:**
   - Fichas de peluquero con rol, color, foto o iniciales, bio, horario, servicios que hace y si acepta clientes nuevos.
   - Catálogo de skills del salón («Skin fade», «Afeitado con navaja», «Niños», «Color»…). Cada peluquero elige las suyas con nivel (Básico, Avanzado o Domina), y se pueden crear skills nuevas desde la ficha.
   - Carta de servicios con categorías, precios y duraciones.
3. **Bonos, clientes y caja rápida:**
   - Venta de bonos por sesiones, con saldo restante y fecha de caducidad. Los tipos de bono los define el titular.
   - Ficha de cliente con notas técnicas e indicador de no-shows.
   - Cobro en caja con descuento automático del bono y botón, después del cobro, para pedir una reseña en Google Maps por WhatsApp.
4. **Reservas online y WhatsApp:**
   - Previsualización de recordatorios por WhatsApp con tildes correctas. Confirmar o cancelar actualiza la agenda al instante. Los textos se editan en Ajustes, con variables como `{nombre}` y `{hora}`.
   - Página de reservas para clientes (`#reservar`), la que abre el QR:
     - el cliente elige servicio, peluquero (viendo sus skills) o «me da igual», día y hora;
     - solo aparecen huecos libres dentro del horario, con la antelación mínima y el máximo de días del salón;
     - verificación por código de WhatsApp o aprobación manual para clientes nuevos;
     - alerta de no-shows y bloqueo de reincidentes;
     - los peluqueros que solo atienden a habituales no reciben clientes nuevos.
   - QR real generado en el navegador y cartel imprimible para el espejo o el mostrador.
5. **Tu ahorro y plan de 60 días:**
   - Lo que el salón paga hoy a Booksy (cuota, SMS y comisiones) frente a la cuota de Umpolung. La cifra principal es solo ese ahorro seguro.
   - Aparte, y marcados como tales: la estimación de menos plantones (con el porcentaje esperado editable) y el cobro por adelantado de bonos, que es liquidez y no beneficio. Todos los parámetros son editables.
   - Cada fase del plan muestra su balance real: mientras Booksy sigue activo se pagan las dos cuotas.
   - Hoja de ruta en tres fases: Escaparate (días 0–14), Migración (15–45) e Independencia (46–60).
6. **Ajustes (solo titular):**
   - Secciones: apariencia, equipo y permisos, servicios, bonos, horario, datos del salón, textos de WhatsApp y reglas de autocita.
   - Cada sección tiene su «Restaurar valores de ejemplo», además del reseteo general de la demo.

## Fuera de la demo

Mostrador con PIN y móvil propio para cada empleado, alta por invitación del titular, cuentas reales y sincronización en la nube. Ver «Hacia producción» en el [README](../README.md) y [SECURITY.md](../SECURITY.md).
