# Seguridad y datos

La web utiliza datos personales para el acceso al evento, el boletín y el directorio de asistentes. Este documento recoge los controles de estos flujos y los criterios para futuras funciones, como entradas y pagos.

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

### Lista de novedades (WP-17)

- La home envía `POST /api/subscribe/`. El mismo origen, el límite de 2 KB, la casilla de consentimiento y el campo trampa se comprueban en servidor. Neon guarda el correo normalizado, la fecha y la versión del consentimiento. El formulario enlaza la política de privacidad.
- Resend envía un enlace sin correo en la URL y con el token en el fragmento (`#t=`), que el navegador no envía al servidor. La página `/{lang}/boletin/` exige pulsar el botón, que envía el token por POST a `/api/subscribe/confirm/`. El token es aleatorio, se guarda su SHA-256, caduca a las 48 horas y se consume una vez (una sola sentencia `update`).
- Un alta confirmada no genera otro correo. Los intentos de envío para una dirección pendiente se reservan en Neon con un mínimo de 24 horas entre ellos, también si Resend falla. Un reenvío sustituye el token previo. La respuesta al alta válida es neutra, tarda como mínimo 1,5 s (como el login) y la API nunca registra direcciones ni tokens.
- Tope global: si en la última hora se enviaron más de 50 correos de confirmación, no se envía ninguno más y la respuesta es la misma. Protege la cuota de Resend, que comparte con el login.
- Cada alta borra antes las altas sin confirmar cuyo enlace caducó hace más de 30 días. Las filas anteriores a WP-17 (sin caducidad) no se tocan: pendiente de decisión del equipo (ver `DECISIONS.md`).
- Los registros anteriores a WP-17 quedan sin confirmar y no reciben correos automáticos. Seleccionar solo `confirmed_at is not null` para futuros boletines.
- Cada futuro envío debe incluir `/{lang}/boletin/#baja=<token>`. Se genera con `unsubscribeToken(unsubscribe_id, BETTER_AUTH_SECRET)`. El HMAC se puede volver a calcular con el identificador aleatorio del registro sin guardar otro secreto por suscriptor. La rotación de `BETTER_AUTH_SECRET` invalida los enlaces de baja ya enviados (pendiente: un `NEWSLETTER_SECRET` propio, ver `DECISIONS.md`).
- El botón de baja envía `POST /api/subscribe/unsubscribe/` y elimina el registro. Para una solicitud manual verificada en el correo de contacto, normaliza el correo y ejecuta `delete from subscribers where email = $1` con el correo como parámetro, sin pegarlo en el SQL ni registrarlo.
- Requisito antes de `main`: configurar en Vercel Firewall una regla de límite por IP para POST a `/api/subscribe` y sus subrutas, incluidas las variantes con barra final. Revisar el umbral con el equipo y validar en preview, junto con los rewrites de confirmación y baja.
- Vercel debe tener `DATABASE_URL`, `RESEND_API_KEY`, `SENDER_EMAIL` y `BETTER_AUTH_SECRET`. El origen de los enlaces es el dominio público del evento en producción (`VERCEL_ENV=production`) y, si no, `VERCEL_URL`.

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
- El aviso de `/login/` enlaza la política de `/{lang}/privacidad/`. Revisar sus campos pendientes con el equipo antes de publicarla.

## Directorio (`api/directory.ts`, WP-07)

- Opt-in y recíproco: `visible` empieza en false; solo quien es visible ve a los demás (si no, 403 `NOT_VISIBLE`). Se sale desde «Mi cuenta».
- Solo devuelve los campos de `PublicProfile` (nombre, escuela, ocupación, intereses y opcionales) y, en `me`, el id de quien pregunta para marcar su ficha. Nunca correo ni rol de permisos. Quien pierde el acceso deja de aparecer.
- Listas cerradas y longitudes comprobadas en la API y, las longitudes, también en la base. Charla solo para ponentes y de `speakers`. PUT con `Origin` del mismo host y cuerpo ≤ 4 KB. `cache-control: no-store`. Sin datos personales en logs.
- Borrar la cuenta borra la ficha (`on delete cascade`). «Borrar mi ficha» (`DELETE /api/directory/me`) la borra sola.
- Sin texto libre que suplante funciones: la etiqueta visible es de lista cerrada y según el rol (`roleLabelsFor`); cada charla, en una sola ficha (índice único). Sin caracteres de control ni de formato (la bio admite saltos de línea). Nombre, ocupación, empresa, afiliación y bio no admiten enlaces, correos ni teléfonos (`hasContact`): caza lo evidente, no sustituye a la moderación.
- Aviso de finalidad, base (consentimiento), quién lo ve y conservación junto al formulario, en «Mi cuenta».
- **Purga**: en marzo de 2027 (un mes después del evento) se borran todas las fichas con `delete from profiles`. Queda pendiente de hacer a mano; apuntarlo en el calendario del equipo.

## Pases y control de entrada (`api/passes.ts`, WP-06)

- El QR es un token aleatorio de 128 bits sin datos personales. La entrada se marca con un único `update … where checked_in_at is null`: dos escáneres a la vez no dejan pasar dos veces.
- `scan`, `checkin`, `undo` y `search`: staff o admin. `send` y `list.csv`: solo admin. El rol se recalcula en cada petición; `Origin` del mismo host; `no-store`.
- El CSV lleva correos: se descarga la víspera, no se comparte por chat y se borra después. Las celdas que empiezan por `= + - @` se neutralizan.
- En la búsqueda, el staff ve el correo enmascarado; queda registrado cuántos resultados salieron, nunca lo buscado.
- Deshacer exige la hora de la entrada que se ve: una pantalla antigua no borra otra posterior.
- Las acreditaciones (`/{lang}/acreditaciones/`, solo admin) usan el mismo QR y la escuela solo de quien tiene la ficha visible.
- La cámara solo está permitida en `/{lang}/escaner/`. La imagen se analiza en el móvil y no se envía.

## Feed (`api/feed.ts`, WP-11)

- Leer y escribir exige acceso. Se publica solo dentro del horario y con ritmo limitado (publicación 10 s, comentario 3 s; 20 imágenes por persona y día, 200 MB en total), contado aparte (`feed_usage`): borrar no devuelve cupo. Cada persona borra lo suyo; un admin, todo.
- Texto siempre como texto, nunca como HTML. Imágenes: solo JPEG, máx. 2 MB, sin metadatos (se quitan en el servidor), servidas con `nosniff` y solo con sesión.
- El nombre lo elige cada persona; la etiqueta de ponente u organización la calcula el servidor y un admin ve además el correo. Quien pierde el acceso deja de salir.
- Solo se puede mencionar a quien aparece en el directorio y a quien publica podría ver.
- **Purga** en marzo de 2027, junto con el directorio: `delete from "user"` (arrastra fichas, sesiones y feed) y `delete from invitations`. De `purchases` se conserva lo que exija la ley. A mano; apuntarlo en el calendario.

## Pantallas de la sala (`api/screen.ts`, WP-14)

- Solo staff o admin. Lo que devuelve se proyecta en público: totales, nunca nombres ni correos. Por escuela solo cuentan las fichas visibles de quien tiene acceso.
- Ninguna publicación sale sin aprobación previa. Hasta que exista, `posts` va vacío.
- El ordenador de la pantalla tiene una sesión abierta: usar una cuenta de staff, no de administración, y no dejarlo sin vigilar.

## Pagos (futuro, WP-05)

- El webhook llama a `grantPurchase` y `revokePurchase` (`api/_access.ts`), que aguantan avisos repetidos y desordenados. Si `grantPurchase` devuelve `blocked`, un admin había quitado el acceso: hay que devolver el dinero.
- Nunca procesar tarjetas en nuestro código: pasarela externa (Stripe, Luma…).
- Webhooks verificados por firma e idempotentes.
- Mínimo privilegio en las claves de API; claves de prueba fuera de producción.

## Incidentes

Si se sospecha una filtración: avisar al equipo, rotar credenciales, revisar qué datos se expusieron y, si son personales, valorar la notificación a la AEPD en 72h.
