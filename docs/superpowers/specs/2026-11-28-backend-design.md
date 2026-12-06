# Backend de asistentes · diseño

Fecha: 2026-11-28 · Autor: Hammad (backend / sistemas) con Claude · Estado: **histórico**

> El stack de este borrador (Convex + Next.js en `app/`, enlace mágico) se retiró el 2026-11-30. El backend real (`api/` + Neon + Better Auth + Resend) está en `docs/architecture/SYSTEM.md`. Las secciones de funcionalidades (compra, pase y check-in, perfil y directorio, feed, acreditaciones, RGPD) siguen como referencia de diseño para sus WP; lo que nombran de Convex hay que trasladarlo a Postgres.

## Por qué

El TEDxUniversidad Politecnica Madrid (26/02/2027, ETSII) necesita vender entradas, dejar entrar a la gente por la puerta sin colas ni entradas falsas, y que los asistentes se conozcan antes y durante el evento. Hoy la web es solo una página estática. Queremos aprovechar el código abierto (MIT) del backend de HackSpain 2026, que ya resolvió login, permisos, pases, check-in, feed y directorio para 250 personas en la misma universidad.

La prioridad del equipo es la seguridad: maneja pagos y datos personales de estudiantes.

## Objetivos

1. Compra de entrada con una **pasarela de pago** (proveedor sin decidir; Stripe es candidato) → alta automática del asistente → pase con QR por email.
2. Login **sin contraseña, con enlace mágico por email**. Solo entra quien tiene entrada o ha sido invitado (ponentes, voluntarios, organización).
3. **Roles y permisos** comprobados en el servidor en cada operación.
4. **Check-in** el día del evento: escanear QR, detectar duplicados y revocados, búsqueda manual de respaldo. Es el requisito que no puede fallar.
5. **Directorio y grafo** de asistentes agrupados por **escuela de la UPM** y conectados por **intereses**. Opt-in.
6. **Feed en directo**: posts con texto e imagen, reacciones, comentarios y @menciones.
7. Datos para las **acreditaciones** (nombre, rol, escuela, QR). La maquetación imprimible es WP-08, aparte.

## No objetivos

- Mensajes privados.
- Importar perfiles de LinkedIn.
- Lo específico del hackathon: equipos, jurado, entregas, perks, CLI.
- "Conectar" entre asistentes (solicitudes y aceptación).
- La interfaz. Este trabajo es el backend y lo mínimo de Next.js que necesita para funcionar (sesión, middleware, webhook). Las pantallas van después.
- Recomendados pero aplazados: pantallas `/tv` en la sala, emails de cambios de horario, confirmar o cancelar asistencia con lista de espera.

## Anti-objetivos (fallaría aunque funcione)

- Que alguien sin entrada ni invitación consiga sesión.
- Que el directorio o el feed expongan correos, teléfonos, tokens de pase o datos de quien no ha dado su consentimiento.
- Que una misma entrada permita entrar dos veces, o que se pueda fabricar un QR válido.
- Que datos de tarjeta pasen por nuestro código.
- Que un aviso repetido de la pasarela cree dos entradas.
- Datos personales en logs (Sentry, consola, Convex).

## Restricciones

- Normas del repo: `CLAUDE.md`, `docs/engineering/CODING_STANDARDS.md` (escalera de mínimo código), `docs/security/SECURITY_POLICY.md` (webhooks firmados e idempotentes, QR infalsificables y de un solo uso, mínimo privilegio, RGPD, opt-in del directorio).
- Nombre público siempre «TEDxUniversidad Politecnica Madrid».
- La web pública (Vite + prerender) no se toca.
- Flujo git: `feature/backend` desde `dev`. Sin push ni merge sin visto bueno humano. Sin coautores en commits.
- Secretos solo en variables de entorno de Vercel y Convex. Nunca `.env*` en el repo ni leídos por agentes.
- Datos en la UE cuando el proveedor lo permita (Convex, Resend, pasarela).

## Enfoques considerados

| | Enfoque | Ventajas | Inconvenientes |
|---|---|---|---|
| **1 (elegido)** | **Convex + app Next.js aparte** en `app/`, segundo proyecto de Vercel | Reutiliza casi tal cual el backend de HackSpain. Sesión en cookies `httpOnly` vía middleware de Convex Auth. Tiempo real incluido | Dos servicios nuevos (Convex, Next.js), dependencia de Convex |
| 2 | Convex sobre la web Vite actual | Un solo proyecto | El token de sesión vive en `localStorage`, expuesto a XSS. Peor para la prioridad de seguridad |
| 3 | Funciones de Vercel + Postgres (Neon) a mano | Sin Convex | Reescribir login, permisos, tiempo real y check-in: más código, más superficie de ataque, sin reutilización |

Hammad eligió el 1 el 2026-11-28.

## Decisiones de Hammad

- Pagos con una **pasarela de pago** externa; proveedor sin decidir, Stripe no se da por hecho (2026-11-28). Luma descartada.
- Sin contraseñas. Login por email con enlace mágico (`@convex-dev/auth` 2.x, opción B, 2026-11-28).
- Alcance y no objetivos de arriba.
- Enfoque 1.
- Una entrada por compra y por email; comprador = asistente (2026-11-28).
- `CAPACITY` es el aforo total; las invitaciones cuentan y se bloquean al superarlo (2026-11-28).
- Sin borrado automático por ahora: los datos se guardan más tiempo. El plazo exacto queda por fijar en la política de privacidad (2026-11-28).
- Proveedor, titular de la cuenta, precios, IVA y facturas: sin decidir. WP-05 queda bloqueado hasta elegir proveedor; WP-09 y WP-10 no dependen de él (2026-11-28).
- RGPD: un esquema "Europa" y otro "normal"; los contactos se conservan entre ediciones para ofrecer recompra, con baja en cualquier momento (2026-11-28). Detalle en WP-12.
- WP-01 a WP-04 cerrados sin construir (2026-11-28).

## Diseño

### Estructura

```
app/                     ← nuevo proyecto Next.js (raíz del 2.º proyecto de Vercel)
  convex/                ← backend: esquema, funciones, webhooks
    schema.ts
    convex.config.ts (auth, authEmail, resend), auth.ts, auth.config.ts, users.ts
    lib/auth.ts, lib/customFunctions.ts, lib/eventWindow.ts
    tickets.ts (tabla preparada en WP-10; la pasarela la rellena en WP-05), http.ts
    passes.ts            ← emitir, enviar, escanear, deshacer
    profiles.ts          ← perfil y directorio
    feed.ts, feedSocial.ts
    badges.ts            ← datos para acreditaciones
    admin.ts             ← invitar, revocar, borrar (RGPD)
  src/middleware.ts      ← rutas públicas vs con sesión
  (pasarela: ruta de checkout + webhook, en WP-05)
```

Los archivos copiados de HackSpain conservan su aviso de licencia MIT y se citan en `THIRD_PARTY_NOTICES.md` del repo.

### Roles

`attendee | speaker | staff | admin` (sustituye a `user | judge | admin` de HackSpain).

| Operación | attendee | speaker | staff | admin |
|---|---|---|---|---|
| Ver y editar su perfil, ver su pase | ✓ | ✓ | ✓ | ✓ |
| Directorio y grafo (si ha completado el perfil) | ✓ | ✓ | ✓ | ✓ |
| Publicar, reaccionar, comentar (ventana del evento) | ✓ | ✓ | ✓ | ✓ |
| Escanear pases y búsqueda manual | | | ✓ | ✓ |
| Invitar, revocar pases, cambiar roles, borrar contenido ajeno, borrar usuarios, datos de acreditaciones | | | | ✓ |

Se implementa con los envoltorios de `lib/customFunctions.ts` de HackSpain (`authedQuery`, `staffMutation`, `adminMutation`…). **Toda** función pública de Convex pasa por uno de ellos. Las que no tienen sesión (webhook) son `httpAction` o `internal*`.

Los ponentes solo se marcan `speaker` cuando están confirmados. Nada de esto es público: todo vive detrás del login.

### Login (enlace mágico por email)

Decisión de Hammad (2026-11-28): `@convex-dev/auth` **2.x** con el método `emailMagicLink`, en lugar de un código para escribir. La 2.x no tiene código numérico. La 0.0.x que usaba HackSpain sí, pero es la línea antigua.

- **Envío:** `sendEmailMagicLink` manda un enlace a través del componente `@convex-dev/resend`. El enlace dura 10 minutos, sirve una sola vez y solo funciona en el navegador que lo pidió, porque el navegador guarda un secreto. Un escáner de correo que lo abra no puede usarlo.
- **Límites:** los trae la librería y no se pueden configurar: 5 por dirección (recarga 1 cada 12 min) y 20 por IP (recarga 1 cada 3 min).
- **Respuesta neutra:** el envío responde lo mismo exista o no la cuenta, así que no revela quién está dado de alta.
- **Elegibilidad en `onSignIn`:** al completar el login se lee el email verificado (`components.authEmail.verifiedEmails.getPrimaryEmail`). Si no está en `ADMIN_EMAILS`, ni tiene una invitación activa, ni una entrada pagada (tabla `tickets`, que rellenará WP-05), se lanza `ConvexError` y el usuario recién creado se deshace.
- **Sesión:** cookies `httpOnly` (`secure` en producción) con las rutas `/auth/signin`, `/auth/refresh` y `/auth/signout`, y `proxy.ts` de Next.js.
- **Limitaciones conocidas de la 2.x:** el texto del email está fijo en inglés ("Your sign-in link") y no se puede cambiar el email de una cuenta. Hay que revisarlo cuando la librería lo permita.
- **Riesgo aceptado:** cualquiera puede pedir un enlace para cualquier dirección, aunque no se le dé sesión. Lo frenan los límites de la librería. Si hubiera abuso, se añadiría BotID o el firewall de Vercel en `/login`.

### Compra (pasarela de pago, WP-05)

Lo siguiente describe el flujo con Stripe como ejemplo. Con otro proveedor cambian los nombres, pero se mantienen las reglas: el pago siempre en la página del proveedor, el aviso de pago verificado por firma e idempotente, y un reembolso revoca el pase.

1. `POST /api/checkout` (ruta de Next.js) crea una sesión de Stripe Checkout con el `price` de entrada y devuelve la URL. Pide email, nombre y la aceptación de los términos y la política de privacidad. Antes de crearla comprueba el aforo (entradas vendidas < `CAPACITY`).
2. El pago ocurre entero en Stripe.
3. Stripe llama a `POST <convex>/stripe/webhook` (`httpAction`):
   - Verifica la firma con `STRIPE_WEBHOOK_SECRET`. Si no es válida → 400 y no se hace nada.
   - Es idempotente: tabla `stripeEvents` con el `event.id`, y `tickets` único por `checkoutSessionId`.
   - `checkout.session.completed` (pagado) → crea `tickets`, crea o actualiza el `user` (rol `attendee`), crea el `pass` y encola el email con el QR.
   - `charge.refunded` → marca la entrada como reembolsada y revoca el pase.
4. La clave de Stripe es una restricted key con los permisos mínimos. Las claves de prueba nunca van en producción.

> ponytail: el aforo se comprueba al crear la sesión, no se reserva. Si dos personas pagan a la vez la última plaza, se puede vender una de más. Con cientos de entradas es aceptable. Si hiciera falta, se pasaría a reservar plaza con caducidad.

Las invitaciones (ponentes, voluntarios, organización) las crea un admin con email y rol, sin pago. Generan `user` y `pass` igual.

### Pase y check-in

- Cada `pass` tiene un `token` aleatorio de 128 bits (`crypto.getRandomValues`, base64url) que es lo que lleva el QR. Al no ser adivinable, no se puede fabricar uno válido. Solo se devuelve a su dueño, y a los admin para las acreditaciones.
- El email de confirmación lleva el QR como imagen, para que funcione sin cobertura en la puerta, y el asistente también puede verlo en la app.
- `passes.scan(token)` (staff) devuelve `checked_in`, `already_checked_in` (con la hora), `revoked` o `not_found`, con el nombre para cotejar. Marca `checkedInAt` una sola vez: un solo uso.
- `passes.search(texto)` (staff) busca por nombre o email como respaldo si falla el QR. `passes.undoCheckIn` (admin) corrige errores.
- Revocar un pase (reembolso o admin) genera un token nuevo si luego se reactiva.
- **Riesgo del día del evento:** Convex necesita conexión. Mitigación: el staff escanea con datos móviles, y la víspera se exporta un CSV de respaldo (nombre + estado) con `admin.exportAttendees`. El modo sin conexión queda fuera.

### Perfil, directorio y grafo

- El perfil (`users.profile`) tiene escuela (lista cerrada de centros de la UPM + "Otra universidad" + "Sin universidad"), intereses (lista cerrada, 1–12), ocupación, empresa (opcional), bio (opcional, ≤ 280) y avatar (opcional).
- `directoryOptIn: boolean` + `directoryOptInAt`: casilla explícita, desactivada por defecto. Quien no la marca no aparece en el directorio ni en el grafo, pero puede usar el feed.
- Cada persona controla qué se ve: los campos opcionales que deja vacíos no se muestran, y puede salir del directorio cuando quiera.
- `profiles.directory` devuelve solo a quien ha dado su consentimiento y solo los campos del directorio (nunca email, token ni datos de compra). Es un cambio respecto a HackSpain, cuya consulta leía todas las tablas.
- *Decisión de Claude:* para ver el directorio hay que estar dentro (reciprocidad). Quien no ha dado su consentimiento no ve a los demás.
- El grafo agrupa por escuela y conecta por intereses compartidos. Se calcula en el cliente a partir de esa lista, como `network-model.ts` de HackSpain (adaptado: se quitan las lentes de equipo y reto y se renombra universidad a escuela).

### Feed en directo

- Basado en `feed.ts` y `feedSocial.ts` de HackSpain, quitando el tipo `github` y los memes.
- Post: texto ≤ 500 caracteres + imagen opcional (JPEG, PNG o WebP; ≤ 5 MB; tipo y tamaño comprobados en el servidor; almacenamiento de Convex, servida solo a usuarios con sesión).
- Reacciones con un conjunto fijo de emojis, comentarios ≤ 500 y @menciones solo de usuarios existentes.
- *Decisión de Claude:* en el feed, de cada autor solo se muestran el nombre y el avatar (publicar implica mostrarlos, y se avisa al publicar por primera vez). La escuela y el resto del perfil solo aparecen si la persona está en el directorio. El autocompletado de @menciones solo ofrece a quien está en el directorio.
- Publicar, reaccionar y comentar solo durante la ventana del evento (`settings`, editable por admin). La lectura sigue abierta a usuarios con sesión.
- Límite de ritmo por usuario (p. ej. 1 post cada 10 s y 1 comentario cada 3 s).
- Cada usuario borra lo suyo. Los admin borran cualquier cosa.

### Acreditaciones (datos)

`badges.list` (admin): nombre, rol, escuela y token del pase de cada entrada activa. La plantilla imprimible se hace en WP-08.

### RGPD

- `admin.eraseUser(email)`: borra el perfil, el avatar, los posts, los comentarios, las reacciones y la sesión. La fila de `tickets` se conserva, con nombre y email, solo para obligaciones contables. El borrado lo ejecuta un admin cuando se pide a tedxupm@upm.es (proceso de la política de seguridad).
- Ningún log incluye email, nombre ni token. Los errores se registran con el ID interno.
- Antes de abrir la venta hay que tener publicada la política de privacidad. Es un bloqueo de lanzamiento, no de construcción.

### Seguridad en el proceso

- Cada fase termina con `/security-review` sobre su diff.
- Antes del PR a `staging`: `/security-audit-owasp` y el agente `security-auditor`.
- Antes de abrir la venta, si la cuenta tiene el CVP: prueba de intrusión con el agente `penetration-tester` sobre un despliegue de preview.

### Pruebas

`convex-test` + `vitest` (dependencias nuevas, justificadas porque son rutas de dinero y seguridad), solo para:
- la matriz de permisos (cada rol contra cada función protegida);
- el webhook: firma inválida, evento repetido y reembolso;
- el check-in: correcto, duplicado, revocado y token desconocido;
- que el directorio no devuelva a quien no ha dado consentimiento ni campos privados.

Más `typecheck` y `build` de `app/`.

### Fases (cada una se puede revisar por separado)

1. Esqueleto `app/` + Convex + esquema + roles + login con enlace mágico y elegibilidad.
2. Pasarela de pago (WP-05): checkout, webhook, entradas, invitaciones, pase y email con QR.
3. Check-in: escaneo, búsqueda, deshacer, exportar CSV.
4. Perfil, directorio y opt-in.
5. Feed: posts, imágenes, reacciones, comentarios y menciones.
6. Datos de acreditaciones + borrado RGPD + documentación (`SYSTEM.md`, `DECISIONS.md`, `SECURITY_POLICY.md`, WP-05…08).

## Lo que queda al constructor

- Versiones exactas de Next.js, Convex y librerías (las estables actuales).
- La lista concreta de centros de la UPM y de intereses (en un archivo de datos).
- Los nombres internos de tablas y funciones no fijados aquí.
- El límite exacto de ritmo y los emojis permitidos.
- Cómo se genera la imagen del QR para el email (una dependencia pequeña tipo `qrcode`, justificada en el PR).
