# Sistema

## Qué hay hoy

Sitio estático prerenderizado: una sola página («coming soon») en dos idiomas, sin analítica. En el mismo proyecto de Vercel, funciones en `api/` para el boletín y el login (ver «Backend»).

```
index.html ──> src/main.tsx ──> App ──> ComingSoon(locale)
                    │                       └── data/event.ts, components/TedxMark, assets/wordmark.json
                    └── styles.css (reset Tailwind + globales + .cs-*)
```

## Build

`npm run build` hace tres pasos:

1. `vite build` → `dist/` (cliente).
2. `vite build --ssr src/entry-server.tsx --outDir .prerender` → función `render(path)`.
3. `node scripts/prerender.mjs` → escribe `dist/es/index.html`, `dist/en/index.html` y `dist/index.html` (español) con el HTML ya renderizado, título, descripción, canonical, hreflang y Open Graph. También `robots.txt` y `sitemap.xml`. Todo lleva `noindex` salvo, en producción, las páginas de `PUBLIC` (hoy, solo la portada). La portada incluye los datos del evento para Google (schema.org).

En el navegador, `main.tsx` hidrata el HTML existente (`hydrateRoot`).

## Rutas

| URL | Contenido |
|---|---|
| `/`, `/es/` | Coming soon en español |
| `/en/` | Coming soon en inglés |
| `/es/partners/`, `/en/partners/` | Página para empresas |
| `/es/preview/`, `/en/preview/` | Web nueva (portada 3D, ponentes, programa, cómo llegar). Sin enlazar desde la home y con `noindex`; **no está protegida**: la ve quien tenga la URL. Pasa a ser la home el día del lanzamiento (`src/App.tsx`) |
| `/:lang/preview/ponentes/:slug/` | Ficha de cada ponente; las genera el prerender a partir de `speakers` en `src/data/final.ts` |
| `/es/login/`, `/en/login/` | Entrar con código por email |
| `/es/cuenta/`, `/en/cuenta/` | Cuenta: datos, nombre, ficha del directorio, borrar cuenta; invitaciones si es admin |
| `/es/entradas/`, `/en/entradas/` | Tipos de entrada y precios (sin venta abierta), con el alta de novedades |
| `/es/condiciones/`, `/es/aviso-legal/` (y en `/en/`) | Condiciones de contratación y aviso legal. Titular en `VITE_LEGAL_*` (Vercel) |
| `/es/directorio/`, `/en/directorio/` | Directorio de participantes: lista filtrable por escuela e interés y mapa por escuela. Solo con sesión y ficha visible (`GET /api/directory`) |

| `/es/escaner/`, `/en/escaner/` | Control de entrada para el staff: cámara, búsqueda manual y deshacer. Única ruta con permiso de cámara (`vercel.json`) |
| `/es/acreditaciones/`, `/en/acreditaciones/` | Acreditaciones para imprimir (A6, cuatro por A4). Solo admin |
| `/es/feed/`, `/en/feed/` | Feed en directo. Solo con sesión; se publica dentro del horario que fija un admin al pie de la página |

El idioma sale del primer segmento de la URL (`localeOf` en `src/data/event.ts`); la página, del segundo (`pageOf`), y el ponente, del cuarto (`slugOf`). El 3D de `/preview` (`src/components/final3d.ts`) se carga solo en el navegador, como `hall3d.ts`. Las medidas del hall y del montaje salen del plano oficial y están en `src/data/venue.ts`; las alturas son estimadas. El exterior (Palacio de las Artes y la Industria) está en `src/components/palacio3d.ts`: planta del Catastro y la ortofoto PNOA, alturas estimadas con fotos. El mobiliario del montaje está en `src/components/props3d.ts` y las texturas y la luz, en `src/components/materials3d.ts` (`REAL_COLOR` cambia de grises a los colores reales del hall). El selector ES/EN son enlaces normales (recarga completa).

## Estado en el cliente

- Contador: `null` durante el prerender (el servidor no sabe la hora del visitante) y se actualiza cada segundo tras hidratar. Objetivo: `2027-02-26T09:00:00+01:00`.
- Tema claro/oscuro: sigue `prefers-color-scheme`; el botón guarda la elección en `localStorage` (`theme`) y un script en `index.html` la aplica antes de pintar.

## Despliegue

Vercel (`vercel.json`: framework vite, `cleanUrls`, `trailingSlash`, cabeceras de seguridad con CSP en `Report-Only`). `main` es producción; cualquier otra rama subida genera un preview. Ver `docs/workflows/GIT_WORKFLOW.md`.

## Dependencias

Producción: `react`, `react-dom`, `@fontsource/inter` (pesos 400–700), `three` (3D de `/preview`); backend: `better-auth`, `@neondatabase/serverless`, `resend`, `qrcode` (genera el QR del pase en el servidor), `jsqr` (lo lee en el móvil; Safari de iOS no trae lector propio, y solo se carga en el escáner). Desarrollo: `vite`, `@vitejs/plugin-react`, `tailwindcss` + `@tailwindcss/vite`, `typescript`, `vitest`, tipos.

## Backend (`api/`)

Funciones de Vercel en `api/` (firma `fetch`), desplegadas con la web en el único proyecto `tedxupm`. Base de datos: Postgres en Neon. Correo: Resend (remitente en el dominio del evento). Los archivos con guion bajo (`api/_roles.ts`) no se publican como función.

- `api/auth.ts`: Better Auth 1.7 + `emailOTP` (código de 8 cifras, 10 min, 3 intentos, con hash; tope de 30 al día por correo con acceso en `otp_sends`). Solo expone 3 rutas suyas (sign-out, enviar código, entrar) más las propias `/api/auth/me` (GET, PATCH nombre, DELETE cuenta) y `/api/auth/invitations` (solo admin). `vercel.json` reescribe `/api/auth/*` a esta función.
- `api/_roles.ts`: roles `attendee | speaker | staff | admin`. `ADMIN_EMAILS` manda sobre la invitación activa; sin ninguna de las dos, no hay acceso. Pruebas en `api/_roles.test.ts`.
- `api/subscribe.ts`: alta en el boletín (tabla `subscribers`).
- `api/directory.ts`: directorio (WP-07, contrato en `src/data/directory.ts`). `GET/PUT/DELETE /api/directory/me` (ficha propia) y `GET /api/directory` (fichas visibles, solo para quien también es visible). Validación en `api/_directory.ts` (pruebas en `api/_directory.test.ts`). `vercel.json` reescribe `/api/directory/*` a esta función.
- `api/_db.ts`: única conexión. Producción usa `DATABASE_URL`; preview y local, solo `DEV_DATABASE_URL` (recurso `tedx-dev` de Neon). Si falta, falla en vez de caer en la real.
- `api/_access.ts`: dar y quitar acceso. Una fila activa de `invitations` es a la vez acceso y pase. `grantInvitation` y `grantPurchase(email, name, reference)`; el webhook del TPV solo tendrá que llamar a `grantPurchase` (repetible con la misma referencia) y a `revokePurchase`.
- `api/passes.ts` (WP-06): `me` (mi pase), `scan`, `checkin`, `undo`, `search` (staff), `send`, `list.csv` y `badges` (admin). Correo y QR en `api/_passes.ts`.
- `api/feed.ts` (WP-11, contrato en `src/data/feed.ts`): publicaciones, reacciones, comentarios, imágenes, personas mencionables y horario. El navegador lo consulta cada 10 s con la pestaña a la vista.
- `api/screen.ts` (WP-14, contrato en `src/data/screen.ts`): `GET /api/screen`, solo staff. Llegadas y totales por escuela para las pantallas de la sala (`/{lang}/pantalla/`), que lo consultan cada 20 s.
- `db/schema.sql`: tablas de Better Auth, `invitations`, `otp_sends` (tope de códigos por correo), `subscribers`, `profiles`, `purchases`, `posts`, `post_images`, `post_comments`, `post_reactions`, `feed_usage` y `feed_window`. Se aplica con `npm run db:migrate` (repetible).

Defensas y datos personales: `docs/security/SECURITY_POLICY.md`.

### Cómo se ejecuta

```
npm test                                          # vitest sin base (salta la integración)
vercel env run -e preview -- npm test              # todo, contra la base de desarrollo
npm run db:migrate -- --dev                       # esquema en la base de desarrollo (con DEV_DATABASE_URL)
vercel env run -e production -- npm run db:migrate -- --prod  # esquema en la base real
vercel deploy                                     # preview para probar las funciones
```

Variables (solo nombres; los valores viven en Vercel, nunca en el repo): `DATABASE_URL`, `DEV_DATABASE_URL`, `BETTER_AUTH_SECRET`, `RESEND_API_KEY`, `SENDER_EMAIL`, `ADMIN_EMAILS`.

## Lo que vendrá (no existe)

Pagos (WP-05): ver `docs/prds/`.
