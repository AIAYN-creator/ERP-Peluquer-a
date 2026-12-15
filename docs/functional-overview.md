# Visión Funcional de la Demo

## Caso de validación inicial: Peluquería Pozas (Valencia)

La demo parte con datos realistas y editables inspirados en **Peluquería Pozas** (Valencia) para que el equipo pueda probarla en un iPad sin explicaciones previas:

- **Equipo:** 3 barberos con especialidades diferenciadas en su ficha pública/interna para orientar a clientes nuevos.
- **Servicios base editables:** Corte de pelo, Corte y barba, Corte niño/jubilado, Corte con diseño y Degradado, con precios en `€` y duraciones configurables.

## Módulos y flujos clave

1. **Agenda multiprofesional + Google Calendar:**
   - Vista en columnas para los 3 barberos.
   - Creación, edición y cambio de estado de citas (`Pendiente`, `Confirmada`, `Completada`, `No-show`).
   - Exportación `.ics` para demostrar la compatibilidad con Google Calendar.
2. **Bonos, Clientes y Caja rápida:**
   - Venta de bonos por sesiones con saldo restante y fecha de caducidad.
   - Ficha de cliente con notas técnicas e indicador de reincidencia (*no-show*).
   - Cobro en caja con descuento automático de saldo de bono y botón post-cobro para solicitar reseña en Google Maps por WhatsApp.
3. **WhatsApp y Autocita con escudo anti-troll:**
   - Previsualización interactiva de recordatorios por WhatsApp (con tildes correctas) donde confirmar o cancelar actualiza la agenda al instante.
   - Simulador de reserva online con verificación por código WhatsApp o aprobación manual para clientes nuevos, alerta de *no-shows* y QR imprimible para el espejo/mostrador.
4. **Dashboard ROI ("Pierdes vs. Ganas") y Plan Transición 60 días:**
   - Comparativa interactiva del coste actual (plataforma + SMS + huecos) frente al ahorro y facturación extra con bonos y recordatorios WhatsApp.
   - Hoja de ruta visual de 60 días para migrar clientes recurrentes sin perder captación antes de dar de baja la plataforma anterior.
5. **Ajustes de marca blanca:**
   - Cambio en vivo del nombre del salón, color principal, logo y datos de contacto.
