# Decisiones

Registro breve. Una entrada por decisión: fecha, qué, por qué, consecuencia. Las nuevas van arriba.

## 2026-12-22 · Pases, feed y base de desarrollo (WP-06, WP-07, WP-11)
- **Base aparte**: recurso Neon `tedx-dev` para preview y local. Las ramas que aún no lleven `api/_db.ts` siguen usando la real en sus previews.
- **Acceso = pase**: una fila activa de `invitations` da acceso, directorio y QR, venga de una invitación o de una compra. No hay tabla `tickets`. Reactivar a alguien genera un QR nuevo; cambiar el rol, no.
- **Quien es admin solo por `ADMIN_EMAILS` no tiene pase**: hay que invitarle también. Crear la fila sola le dejaría acceso al salir de la variable.
- **Deshacer una entrada lo puede hacer el staff**, no solo admin como decía el diseño de noviembre: en la puerta no se puede esperar a otra persona. CSV y envío de pases, solo admin.
- **Escáner solo con conexión**. Sin red avisa y se usa el CSV descargado la víspera.
- **Borrar la cuenta** anula una invitación, pero conserva una entrada comprada.
- **Si un admin quita el acceso, comprar no lo devuelve**; tras una devolución, sí.
- **Acreditaciones (WP-08)**: A6, cuatro por folio, impresas desde el navegador sin librería de PDF. La escuela sale solo si la ficha es visible.
- **Feed como el de HackSpain** en publicaciones con imagen, reacciones, comentarios y menciones. Fuera: pestañas de GitHub y equipos. Consulta cada 10 s en vez de tiempo real, e imágenes en Postgres (máx. 2 MB) para no añadir otro servicio. Se muestran iniciales: no hay avatares.
- **Conservación**: pases, entradas y feed se borran a mano un mes después del evento, como el directorio. Pendiente de confirmar por el equipo.

## 2026-12-22 · Entradas, condiciones y aviso legal para el alta del TPV
El banco pide ver un servicio con precio, el aviso legal con nombre y DNI del autónomo y las condiciones de contratación. Se crean `/{lang}/entradas/` (general 25 €, miembros de la UPM 15 €, IVA incluido, sin venta abierta; una sola modalidad de jornada completa, sin turno de tarde), `/{lang}/condiciones/` y `/{lang}/aviso-legal/`. El pie enlaza solo el aviso legal; entradas y condiciones se enlazarán al abrir la venta. La de entradas usa el lenguaje de `/preview` (`.wf`), pero no enlaza a ella mientras siga sin publicarse. El repositorio es público, así que nombre, DNI y domicilio del titular van en variables de Vercel (`VITE_LEGAL_NAME`, `VITE_LEGAL_NIF`, `VITE_LEGAL_ADDRESS`), que se publican en el HTML al compilar. Pendiente del equipo antes de `main`: titular, política de devoluciones, cómo se acredita ser miembro de la UPM y entidad del TPV.

## 2026-12-06 · Boletín con doble confirmación y purga a 30 días (WP-17)
El alta queda pendiente hasta que la persona pulsa el botón del enlace del correo (token en el fragmento `#t=`, 48 h, un solo uso). Cada alta purga las pendientes cuyo enlace caducó hace más de 30 días, y como mucho se envían 50 correos de confirmación por hora en total (cuota de Resend compartida con el login). Pendiente del equipo: (1) qué hacer con las filas anteriores a WP-17, sin confirmar y sin caducidad, que la purga no toca; (2) firmar las bajas con un `NEWSLETTER_SECRET` propio en vez de `BETTER_AUTH_SECRET`, para que rotar el secreto del login no rompa los enlaces de baja ya enviados.

## 2026-12-05 · Proyecto de Vercel en la cuenta de Hammad; boletín en Neon
Jorge transfirió el proyecto `tedxupm` (dominio incluido). El Upstash del boletín se quedó en su cuenta, así que el boletín pasa a la tabla `subscribers` de Neon. Los correos que quedaron en Upstash no se migran. Arreglo de las rutas `/api/auth/*` con barra final (PR #42 y #43).

## 2026-11-30 · Backend en `api/` del mismo proyecto (opción A); se retira `app/`
Dos proyectos de Vercel y Convex eran demasiada configuración para el equipo. Se borra `app/` (recuperable del historial) y el backend pasa a funciones de Vercel en `api/`, junto a la web, con Neon (Postgres), Better Auth (código por email en vez de enlace mágico) y Resend. Sustituye a las dos entradas del 2026-11-28 sobre Convex. Ya no se adapta código de HackSpain, así que sobra su aviso de licencia; se repondrá si un WP vuelve a copiar algo suyo.

## 2026-11-28 · Backend con Convex + Next.js en `app/` (retirado el 2026-11-30)
Un segundo proyecto (`app/`, Convex + Next.js) separado de la web Vite, que sigue intacta. Convex da base de datos, funciones y auth sin servidor propio, con región UE. Consecuencia: dos proyectos de Vercel (el de `app/` aún no existe) y una dependencia nueva de Convex y Resend. Cuentas provisionales personales: migrar a cuentas de TEDx antes de producción. Adaptamos el patrón de roles de HackSpain (MIT).

## 2026-11-28 · Login con enlace mágico (Convex Auth 2.x), no con código OTP (retirado el 2026-11-30)
La 2.x solo ofrece enlace mágico por correo (10 min, un solo uso, mismo navegador); el texto del correo es fijo y en inglés. Se acepta: es más simple y sin contraseñas. El acceso se limita por elegibilidad (admin, invitación o entrada pagada).

## 2026-11-28 · Pasarela de pago sin decidir
WP-05 elegirá proveedor. Hasta entonces `tickets` queda vacía; quien la escriba debe normalizar el correo (minúsculas).

## 2026-11-28 · WP-01 a WP-04 cerrados
Se dan por terminados. WP-09 y WP-10 quedan pendientes de la prueba manual de login antes de marcarse como hechos.

## 2026-11-18 · Arranque: esta reorganización entra directa en `main`
`dev` y `staging` todavía no existen; se crean desde `main` justo después. A partir de ahí, todo pasa por el flujo normal. Las URL antiguas (`/es/about/`, `/en/partners/`…) redirigen temporalmente a la portada de su idioma (`vercel.json`). Ponytail no se instala como plugin del proyecto (sin hooks de terceros): su escalera vive en `docs/engineering/CODING_STANDARDS.md`.

## 2026-11-18 · Ramas dev, staging y main
`main` es producción (Vercel ya publica desde ahí). Se crean `dev` (integración) y `staging` (validación con el equipo). Todo cambio entra por PR `feature/* → dev → staging → main`. Detalle en `docs/workflows/GIT_WORKFLOW.md`.

## 2026-11-18 · La web pública es solo la coming soon
Por la PRD WP-02: hasta tener identidad, ponentes y entradas, el público ve fecha, lugar, contador y las llamadas a empresas y ponentes. Las rutas `/about`, `/partners` y `/prototype` dejan de publicarse.

## 2026-11-18 · La web de Jorge pasa a `src/legacy/`
Se conserva como referencia, fuera del build, y se borrará cuando la nueva web cubra su contenido. Se eliminan `gsap` y `@gsap/react`, que solo usaba esa versión, y el `logo_upm_blanco.png` suelto de la raíz (hay copia en `referencias/demos/img/`).

## 2026-11-18 · El estudio de referencias y las PRD entran en `main`, sin el logo de BBVA
BBVA no ha firmado: su logo no puede llegar a `main` ni a producción. Se quitó `bbva-blanco.png` y el nombre en las demos HTML. Las PRD lo mencionan como plan (WP-01), lo cual es interno. La rama `rediseno-cartel` (Abril) sí lo lleva y no se fusiona tal cual.

## 2026-11-18 · Coming soon minimalista
Negro puro en oscuro, blanco puro en claro, rojo TED. La X de luz (idea de Abril) en bucle. Contador con segundos (decisión del equipo de web, aunque el estudio proponía solo días y horas). Ver `docs/design/DESIGN.md`.
