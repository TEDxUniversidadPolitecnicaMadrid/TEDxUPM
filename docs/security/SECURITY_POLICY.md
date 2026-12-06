# Seguridad y datos

Hoy la web recoge un único dato personal (el correo de la lista de novedades, ver abajo) y su único secreto es el token del almacén. Este documento fija las reglas para cuando los tenga (entradas, pagos, directorio de asistentes), porque esos sistemas manejarán pagos y datos personales de estudiantes y asistentes.

## Permisos para agentes

**Permitido**: leer el código, ejecutar `npm run dev|typecheck|build|preview`, `git status|diff|log`, crear o editar archivos del repo dentro de la tarea.

**Requiere aprobación humana**: `git push` (pregunta siempre), fusionar en `staging` o `main`, desplegar en Vercel, borrar ramas, añadir o actualizar dependencias, cambiar `vercel.json`, `.claude/` o el prerender, cualquier cosa con pagos, autenticación o datos personales.

**Prohibido**: leer, escribir o subir `.env*`; poner secretos en el código o en commits; `git push --force` y `rm -rf`; añadir coautores a commits; publicar logos de partners sin contrato o ponentes sin confirmar; registrar datos personales en logs.

Lo que se puede forzar está en `.claude/settings.json` (permisos) y `.claude/hooks/` (bloqueos). El resto depende de estas normas y de la revisión del PR.

## Secretos

- Solo en variables de entorno de Vercel (`vercel env`) o en `.env.local` (ignorado por git). Nunca en el repo.
- Si un secreto llega a un commit: se rota de inmediato. Borrarlo del historial no basta.

## Datos personales (RGPD)

Antes de lanzar cualquier formulario real:
- Política de privacidad publicada y enlazada junto al formulario.
- Pedir solo lo necesario (minimización). Decir para qué y cuánto tiempo se guarda.
- Proveedor con contrato de encargado de tratamiento y datos en la UE si es posible.
- Derecho de acceso y borrado con un proceso definido.
- El directorio de asistentes (WP-07) es opt-in y cada persona controla qué es visible.

### Lista de novedades (activa)

- Formulario en la home → `POST /api/subscribe` (`api/subscribe.ts`). Guarda el correo en minúsculas en la tabla `subscribers` de Neon (`db/schema.sql`), con `consented_at` como fecha de consentimiento.
- Variable de entorno (la crea la integración de Neon, nunca en el repo): `DATABASE_URL`. Si la base falla, el endpoint responde 503.
- Consentimiento expreso (casilla) y aviso de privacidad junto al formulario. Pendiente: política de privacidad completa en una página propia, revisada por el equipo.
- Defensas: solo mismo origen, cuerpo ≤ 2 KB, casilla obligatoria, campo trampa para bots. El correo no se registra en logs. Sin límite por IP (usar Vercel Firewall si hay abuso).
- Baja y supresión: se piden a tedxupm@upm.es y se borran con `delete from subscribers where email = '<correo>'`.
- Los códigos de acceso (login) se envían desde `api/auth.ts` con Resend. El envío de newsletter aún no existe; cuando llegue, cada envío llevará enlace de baja.

## Acceso y cuenta (`api/auth.ts`, Better Auth + Neon)

- Login con código de 8 cifras por correo (plugin `emailOTP`): caduca a los 10 min, 3 intentos, guardado con hash; en la tabla `verification` el identificador (lleva el correo) también va con hash. La respuesta al pedir código es la misma tenga o no acceso y tarda como mínimo 1,5 s (si Resend tarda más, se nota); solo se envía a quien lo tiene. Solo se acepta `type: sign-in` con un correo válido (si no, 400).
- Tope de 30 códigos al día por correo con acceso (tabla `otp_sends`, correo como HMAC-SHA256 con `BETTER_AUTH_SECRET`). Los correos sin acceso no se cuentan ni se guardan, así que hay como mucho una fila por persona invitada; la ventana se reinicia en su siguiente petición pasado un día y no hay purga automática. Superado, la respuesta es la misma y no se envía nada.
- Riesgo aceptado: quien conozca el correo de alguien con acceso puede bloquearle el código un día con 31 peticiones. Salida manual: `delete from otp_sends` (todos) o esperar al día siguiente. Si pasa, añadir una regla de límite en Vercel Firewall para `/api/auth/email-otp/*`.
- Sesión en cookie httpOnly, SameSite=Lax, `Secure` (prefijo `__Secure-`) en previews y producción. Dura 7 días.
- Elegibilidad: `ADMIN_EMAILS` > invitación activa (tabla `invitations`). Sin ninguna, no se crea cuenta ni sesión. El rol se recalcula en cada petición a `/api/auth/me` y `/api/auth/invitations`; si ya no hay acceso, se borran sus sesiones.
- Admin: invitar, revocar, listar. Nadie se cambia el rol ni se revoca a sí mismo. Dar o quitar el rol admin (o tocar a quien está en `ADMIN_EMAILS`) solo lo hace quien está en `ADMIN_EMAILS` (403 si no). A quien está en `ADMIN_EMAILS` no se le revoca desde la web (400; se quita de la variable). Revocar cierra sus sesiones en el acto. Registro en logs: acción, ids y rol, nunca correos. Borrar cuenta elimina usuario, sesiones e invitación en una sola sentencia.
- Solo se exponen 3 rutas de Better Auth (sign-out, enviar código, entrar con código); la sesión se consulta con `/api/auth/me`; el resto responde 404. Todo POST/PATCH/DELETE exige `Origin` del mismo host.
- Cabeceras (`vercel.json`): CSP en modo `Report-Only`, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` y `Permissions-Policy`.
- Límite de peticiones de Better Auth guardado en la base (IP de `x-real-ip`): 3 por minuto en envío y verificación de código.
- Correos y nombres nunca en logs. Secretos (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `RESEND_API_KEY`) solo en Vercel.
- Pendiente: política de privacidad completa (hoy, aviso breve desplegable en /login).

## Directorio (`api/directory.ts`, WP-07)

- Opt-in y recíproco: `visible` empieza en false; solo quien es visible ve a los demás (si no, 403 `NOT_VISIBLE`). Se sale desde «Mi cuenta».
- Solo devuelve los campos de `PublicProfile` (nombre, escuela, ocupación, intereses y opcionales). Nunca correo ni rol de permisos. Quien pierde el acceso deja de aparecer.
- Listas cerradas y longitudes comprobadas en la API y, las longitudes, también en la base. Charla solo para ponentes y de `speakers`. PUT con `Origin` del mismo host y cuerpo ≤ 4 KB. `cache-control: no-store`. Sin datos personales en logs.
- Borrar la cuenta borra la ficha (`on delete cascade`). «Borrar mi ficha» (`DELETE /api/directory/me`) la borra sola.
- Sin texto libre que suplante funciones: la etiqueta visible es de lista cerrada y según el rol (`roleLabelsFor`); cada charla, en una sola ficha (índice único). Sin caracteres de control ni de formato (la bio admite saltos de línea).
- Aviso de finalidad, base (consentimiento), quién lo ve y conservación junto al formulario, en «Mi cuenta».
- **Purga**: en marzo de 2027 (un mes después del evento) se borran todas las fichas con `delete from profiles`. Queda pendiente de hacer a mano; apuntarlo en el calendario del equipo.

## Pagos y entradas (futuro, WP-05/06)

- Nunca procesar tarjetas en nuestro código: pasarela externa (Stripe, Luma…).
- Webhooks verificados por firma e idempotentes.
- QR firmados y de un solo uso, para que no se puedan falsificar.
- Mínimo privilegio en las claves de API; claves de prueba fuera de producción.

## Incidentes

Si se sospecha una filtración: avisar al equipo, rotar credenciales, revisar qué datos se expusieron y, si son personales, valorar la notificación a la AEPD en 72h.
