# Seguridad — Umpolung

Este documento recoge **todas las capas de protección** que tiene que tener Umpolung. Es una lista para tenerlas presentes desde el principio, no un registro de lo ya implementado.

Umpolung guarda la agenda, los clientes, los teléfonos, las notas y la caja de negocios reales. Un fallo no solo es técnico: un salón puede perder a sus clientes, y nosotros su confianza. Por eso la seguridad es un requisito del producto, no un extra.

Cada capa indica a qué fase aplica:

- **Demo:** la web estática actual (GitHub Pages, `localStorage`, sin servidor).
- **Producción:** la aplicación real con servidor, base de datos y cuentas (ver «Visión de producción» en `PROJECT.md` del vault).

---

## 0. Principios

- **Denegar por defecto.** Nadie ve ni toca nada salvo que se le haya permitido explícitamente.
- **Los permisos se comprueban en el servidor.** Lo que oculte la interfaz es comodidad, nunca seguridad.
- **Mínimo privilegio** para personas, servicios, claves e integraciones.
- **Minimización de datos.** Lo que no guardamos no se puede filtrar.
- **Defensa en profundidad.** Ninguna capa se da por suficiente sola.
- **Los clientes son del salón.** Ni un empleado que se va ni Umpolung se quedan con ellos.

---

## 1. La demo (fase actual)

La demo no tiene servidor ni cuentas reales, pero también se publica y también hay que cuidarla.

| Capa | Qué hay que hacer |
|---|---|
| Sin datos reales | Clientes, teléfonos y notas de ejemplo siempre ficticios. Nunca datos personales reales de clientes del salón en un sitio público. |
| Sin secretos | Ninguna clave, token ni contraseña en el repositorio. `.gitignore` cubre `.env`. |
| Roles honestos | El selector titular/empleado y el PIN son una simulación en el navegador, no seguridad. Se dice así en la interfaz y en la documentación. |
| XSS | Todo texto que viene de un formulario o de `localStorage` (nombres, notas, plantillas de WhatsApp, nombre del salón) se pinta con `textContent` o escapado, nunca con `innerHTML` directo. |
| Logo subido | Solo PNG, JPEG o WebP, con tamaño máximo. **Nunca SVG**: puede llevar JavaScript dentro. |
| Exportación `.ics` | Escapar comas, punto y coma, saltos de línea y barras invertidas en los campos (RFC 5545), para que un nombre no inyecte eventos ni propiedades. |
| Enlaces y QR | El QR y los enlaces de reseña solo admiten `https://`. Rechazar `javascript:` y `data:`. |
| Content Security Policy | `<meta http-equiv="Content-Security-Policy">` con `default-src 'self'`, sin scripts en línea ni `eval`. |
| Sin terceros | Sin CDNs ni fuentes externas. Si alguna vez se usa una, con Subresource Integrity (`integrity=`). |
| GitHub Pages | En el plan gratuito, Pages exige que el repositorio sea público: todo el código será visible aunque la licencia sea propietaria. Decidir conscientemente (repo público, plan de pago o hosting alternativo). |

---

## 2. Identidad y acceso (producción)

- **Contraseñas** con hash Argon2id (o bcrypt con coste alto). Nunca en claro, nunca cifrado reversible.
- **Passkeys (WebAuthn)** como opción preferente; enlace mágico como alternativa.
- **Segundo factor obligatorio para el titular.** Tiene las llaves de todo el salón.
- **Invitaciones de empleado:**
  - enlace de un solo uso, aleatorio de al menos 128 bits;
  - caduca (por ejemplo, a los 7 días);
  - ligado a la ficha y al teléfono del invitado;
  - se invalida al usarse y lo puede anular el titular.
- **Revocación inmediata:** al dar de baja a un empleado se cierran todas sus sesiones en todos sus dispositivos.
- **Límite de intentos y bloqueo progresivo** en el login, el PIN, los códigos de verificación y las invitaciones.
- **Sesiones:** cookies `HttpOnly`, `Secure`, `SameSite=Lax` o `Strict`, con caducidad corta y rotación de tokens. Fuera tokens en `localStorage`.
- **Modo mostrador:**
  - el PIN solo vale en dispositivos del salón registrados por el titular;
  - es un cambio rápido de usuario dentro de una sesión de dispositivo, nunca un login completo;
  - la sesión se bloquea sola tras inactividad.
- **Recuperación de cuenta** sin filtrar si un correo o teléfono existe.

---

## 3. Autorización y aislamiento entre salones (producción)

- **Multi-inquilino estricto:** cada fila lleva el identificador del salón. Postgres Row-Level Security (o equivalente), para que ni un error en el código devuelva datos de otro salón.
- **Roles y permisos en el servidor:** titular, empleado y los permisos que conceda el titular, comprobados en cada petición.
- **Sin IDOR:** pedir `/citas/123` sin pertenecer a ese salón o sin permiso devuelve 404, no 403. Identificadores no secuenciales (UUID).
- **Empleado desde el móvil:** solo sus citas y los datos de contacto imprescindibles de sus clientes. Sin exportaciones masivas.
- **Tests automáticos de permisos:** por cada rol y cada endpoint, un test de «puede» y otro de «no puede».

---

## 4. Protección de datos

- **TLS 1.2 o superior** en todo, HSTS con `preload`, redirección HTTP→HTTPS.
- **Cifrado en reposo** de la base de datos, las copias y los ficheros.
- **Cifrado por campo** de lo más sensible (teléfonos, notas de cliente), con claves en un gestor (KMS), nunca en el código.
- **Secretos** (API de WhatsApp, Google, pagos) en un gestor de secretos, rotados periódicamente y distintos por entorno.
- **Copias de seguridad** cifradas, en otra ubicación, con restauración probada de verdad cada cierto tiempo. Fijar objetivos: cuántos datos se pueden perder como máximo (RPO) y cuánto se puede tardar en volver (RTO).
- **Sin datos de producción** en desarrollo ni en pruebas.

---

## 5. RGPD y LOPDGDD

- **Roles legales:** el salón es el **responsable** de los datos de sus clientes y Umpolung es el **encargado del tratamiento**. Hace falta un contrato de encargo (artículo 28 RGPD) con cada salón.
- **Datos de salud:** una nota como «alérgico al tinte» o «dermatitis en el cuero cabelludo» es un dato de salud, de categoría especial (artículo 9). Avisar en la interfaz, permitir no guardarlo o tratarlo con protección reforzada.
- **Alojamiento en la UE** y lista pública de subencargados (hosting, WhatsApp, correo).
- **Registro de actividades de tratamiento** y evaluación de impacto si procede.
- **Derechos del cliente final:** acceso, rectificación, supresión, oposición y portabilidad, con herramientas para que el salón los atienda en minutos.
- **Retención:** borrar o anonimizar clientes inactivos tras un plazo definido.
- **WhatsApp:** los recordatorios de cita son un servicio; las promociones necesitan consentimiento explícito y la opción de darse de baja.
- **Brechas:** procedimiento para notificar a la AEPD en 72 horas y avisar a los salones afectados.
- **Sin encierro:** el salón puede exportar todos sus datos cuando quiera.

---

## 6. Seguridad de la aplicación (producción)

- Seguir **OWASP ASVS** (nivel 2 como mínimo) y revisar el **OWASP Top 10** en cada versión importante.
- **Validación de entrada en el servidor** con esquemas; escape de salida según el contexto.
- **CSP estricta**, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` y `frame-ancestors 'none'`.
- **CSRF:** tokens o `SameSite` estricto en todo lo que cambia datos.
- **Subidas de ficheros:** tipo comprobado por contenido, imagen recodificada en el servidor, sin SVG, y almacenada fuera del dominio de la app.
- **Exportaciones CSV/Excel:** neutralizar celdas que empiezan por `=`, `+`, `-` o `@` (inyección de fórmulas).
- **Plantillas de WhatsApp:** variables escapadas; el salón no puede inyectar enlaces maliciosos en nombre de otro.
- **SSRF:** el servidor nunca descarga una URL que haya escrito el usuario sin lista blanca.
- **Errores:** mensajes genéricos al usuario y detalle solo en los logs internos.

---

## 7. Superficie pública: autocita y QR

Es la puerta abierta a internet, así que es la más atacada.

- **Anti-troll también es anti-bot:** límites por IP, por teléfono y por salón, y detección de ráfagas.
- **Códigos de verificación por WhatsApp o SMS:**
  - cortos de vida, con intentos limitados;
  - con tope de envíos para evitar el **fraude de SMS/WhatsApp** (bots que disparan miles de envíos a números de tarificación especial y nos hacen pagar la factura).
- **Sin enumeración:** la página de reserva no revela si un teléfono ya es cliente ni muestra datos de otros clientes.
- **Acaparamiento de huecos:** limitar las reservas pendientes por teléfono y liberar las que no se verifican.
- **Lista de control de no-shows:** solo la ve el salón y nunca se comparte entre salones.

---

## 8. Integraciones externas

- **WhatsApp Business API, Google Calendar y pagos:** permisos OAuth mínimos, tokens cifrados y revocables por salón.
- **Webhooks entrantes:** verificar siempre la firma y rechazar los repetidos.
- **Pagos:** nunca tocar ni guardar números de tarjeta. Todo a través de un proveedor certificado PCI DSS (Stripe, Redsys…).
- **VeriFactu:** registros de facturación inalterables y encadenados por hash. Una factura emitida no se edita; se rectifica.

---

## 9. Infraestructura

- **Entornos separados** (desarrollo, pruebas, producción) con cuentas y claves distintas.
- **Mínimo privilegio** en la nube: nadie entra a producción con permisos de administrador por defecto; accesos temporales y registrados.
- **Infraestructura como código**, revisada como cualquier otro cambio.
- **WAF y protección DDoS** delante de la aplicación.
- **Base de datos sin acceso público**; solo desde la red de la aplicación.
- **Parches del sistema y de las imágenes** al día, con escaneo de vulnerabilidades.

---

## 10. Cadena de suministro y repositorio

- **Dependencias mínimas**, versiones fijadas con lockfile y alertas automáticas (Dependabot o similar).
- **Escaneo de secretos** en cada push y en el historial.
- **Rama principal protegida:** sin push directo, revisión obligatoria y CI en verde.
- **Análisis estático** (SAST) y de dependencias (SCA) en CI.
- **Acciones de CI** fijadas por hash, con los permisos de token mínimos.
- **Doble factor obligatorio** en GitHub para todo el equipo.

---

## 11. Dispositivos

- **iPad u ordenador del mostrador:**
  - bloqueo automático y código del dispositivo;
  - Acceso Guiado o gestión de dispositivos (MDM) si es posible;
  - el titular puede dar el dispositivo por perdido y cerrar su sesión en remoto.
- **Móviles de empleados:**
  - nada sensible guardado sin cifrar en el dispositivo;
  - sesión que caduca;
  - cierre remoto de sesiones al dar de baja al empleado.

---

## 12. Vigilancia y respuesta

- **Registro de auditoría inalterable:** quién vio o cambió qué cliente, qué precio, qué permiso y qué exportación, visible para el titular.
- **Alertas** ante patrones raros: muchas consultas de clientes, exportaciones masivas, logins desde países nuevos o picos de envíos.
- **Plan de respuesta a incidentes** escrito y ensayado: quién decide, cómo se contiene, cómo se avisa a salones y a la AEPD.
- **Pentest externo** antes del lanzamiento y tras cambios grandes.
- **Divulgación responsable:** `/.well-known/security.txt` y canal privado para reportar vulnerabilidades.

---

## 13. Personas

- **Formación básica** del equipo propio: phishing, gestión de contraseñas, manejo de datos de clientes.
- **Altas y bajas** del equipo propio con revisión de accesos.
- **Para los salones:** guía corta de buenas prácticas (no compartir el PIN, dar de baja a quien se va, bloquear el iPad).

---

## Cómo reportar una vulnerabilidad

No abras una incidencia pública. Usa el reporte privado de vulnerabilidades de GitHub (pestaña **Security → Report a vulnerability**) de este repositorio. Respondemos lo antes posible y coordinamos la publicación una vez corregido.
