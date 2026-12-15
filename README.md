<!-- =========================================================
     ESPACIO RESERVADO PARA NOMBRE COMERCIAL Y LOGO DEL SAAS
     (Se actualizará en cuanto se cierre el branding definitivo)
     ========================================================= -->

# [Nombre SaaS Pendiente] — Demo ERP de Gestión para Peluquerías y Barberías

> **Estado:** En desarrollo (fase de demo funcional para validación en iPad con **Peluquería Pozas**, Valencia).

Software de gestión "todo en uno" y marca blanca para peluquerías y barberías independientes, inspirado en la usabilidad de [Tactivo](https://tactivo.es/) y diseñado para resolver las carencias reales de herramientas anticuadas (SMS sin tildes, ausencia de bonos, mala gestión multiprofesional y comisiones recurrentes).

---

## Propuesta de valor: Plan Transición 60 días

El objetivo no es pedirle a una barbería que apague su canal actual de golpe, sino ofrecer una **salida sin riesgo**:

1. **Días 1–60 (Transición a precio especial):** El salón mantiene su escaparate actual para captar clientes nuevos mientras migra a su clientela habitual a su propio canal mediante **QR en espejo/mostrador**, **recordatorios por WhatsApp** y **bonos de sesiones**.
2. **Posicionamiento orgánico gratuito:** Tras cada cobro en caja, el sistema facilita pedir una **reseña en Google Maps por WhatsApp** en 1 clic.
3. **Día 60 (Independencia):** Con la agenda recurrente llena en su propio sistema y mejor posicionamiento en Google Maps, el salón da de baja su software anterior, ahorra costes fijos y aumenta su ticket medio.

---

## Módulos de la demo

- **Agenda multiprofesional (3 barberos):** Columnas por profesional, estados de cita, fichas editables de barberos (especialidades para nuevos clientes) y exportación `.ics` simulando sincronización con Google Calendar.
- **Bonos, Clientes y Caja rápida:** Venta y control de saldo/caducidad de bonos, fichas con historial y alerta de *no-shows*, cobro ágil en caja y petición de reseña en Google Maps.
- **Recordatorios WhatsApp y Autocita anti-troll:** Mensajes UTF-8 impecables con confirmación/cancelación interactiva, reserva online protegida (verificación WhatsApp o aprobación manual para clientes nuevos + alerta de *no-shows*) y QR imprimible para el salón.
- **Dashboard ROI ("Pierdes vs. Ganas"):** Calculadora interactiva con los números reales del salón comparando el coste actual frente al ahorro y facturación extra.
- **Marca blanca (White-label):** Personalización en vivo de nombre del salón, color principal y datos de negocio.

---

## Estructura del proyecto

```text
.
├── assets/          # Recursos estáticos (logos, iconos)
├── docs/            # Documentación técnica y funcional
├── js/
│   └── views/       # Vistas modulares de la demo
├── styles/          # Hojas de estilo (tokens, layout iPad-first, componentes)
├── .gitignore
└── README.md
```

---

## Ejecución local

Al ser una aplicación web estática (HTML5 + CSS3 + JavaScript ES6+ modular con persistencia en `localStorage`), no requiere compilación:

1. Abrir `index.html` en el navegador o levantar un servidor estático local (`python -m http.server`).
2. Lista para desplegar directamente en **GitHub Pages**.

---

## Licencia

Software propietario. **Todos los derechos reservados** — consulta el archivo [LICENSE](LICENSE) para más detalles. Queda prohibida la copia, duplicación, modificación o redistribución sin autorización expresa por escrito.

