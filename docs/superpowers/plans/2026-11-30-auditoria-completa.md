# Auditoría completa 2026-11-30 · plan de arreglos y traspaso

> Histórico en lo técnico: `app/` (Convex + Next.js) se retiró ese mismo día y el proyecto de Vercel único es `tedxupm`. Siguen abiertas las decisiones del equipo D1–D3.

> Para quien continúe (Claude, Cursor…): reglas en `CLAUDE.md` (nunca `Co-Authored-By`/`Claude-Session`, nunca `.env*`, mínimo código, push/merge con visto bueno humano). Marca `[x]` y añade una línea en «Registro» al terminar cada punto.

**Contexto:** el repo pasó a la organización pública `TEDxUniversidadPolitecnicaMadrid/TEDxUPM`. Abril fusionó la web nueva (`/:lang/preview/`, fichas de ponentes) hasta `main` (ace7a42). Rama de trabajo local: `fix/vercel-build` (sobre `origin/dev`): `app/vercel.json` (convex deploy antes del build) + `.gitignore`/guías Convex de `app/`.
**Comprobado hoy:** `app/` typecheck ✅ · 35/35 tests ✅ · build ✅ · raíz typecheck ✅ · build ✅ · `npm audit` 0 en raíz y `app/`. Sin secretos en el historial (103 commits, todas las ramas).
**Fuentes:** security-auditor (riesgo técnico BAJO, confidencialidad/cumplimiento MEDIO), code-reviewer de la web nueva, ted-compliance.

## Decisiones que necesita el equipo (bloquean P1)
- [ ] **D1 Ponentes:** ¿José Manuel Arguijo, Álvaro Marín Malumbres y Claudia Rebollo están confirmados y han dado permiso escrito para foto y LinkedIn? (`src/data/final.ts:9-18` dice «pendientes de permiso… no se publica hasta tenerlo», pero está en `main` y `/img/ponentes/*.webp` es público).
- [ ] **D2 Nombre oficial:** «Politecnica» (CLAUDE.md, app) o «Politécnica» (web de Abril). Fijarlo una vez en `src/data/event.ts` y en `CLAUDE.md`.
- [ ] **D3 Historial:** ¿reescribir historial para quitar nombres sin confirmar y BBVA ya públicos? (requiere acuerdo del equipo; si no, solo se quitan hacia delante).

## P1 · antes de seguir publicando
- [ ] **A3 / CR-1** Según D1: si no hay permiso, quitar `photo` y `linkedin` de `src/data/final.ts` y borrar `public/img/ponentes/*.webp`; usar el nombre real en vez de «Clau «Quiero Ser Ingeniera»» (`final.ts:16`).
- [ ] **A2** Borrar la rama remota `demo/bbva` (`git push origin --delete demo/bbva`) y su preview en Vercel; quitar fecha de reunión y estado de negociación de `docs/prds/cerrados/WP-01-logo-bbva.md:12,32`.
- [ ] **A1** Quitar nombres de ponentes no confirmados de `docs/prds/cerrados/WP-04-ponentes.md:22`, `referencias/demos/suizo-cartel.html:285-288`, `referencias/demos/index.html:368-371` y las fotos de `referencias/demos/img/ponentes/`. Valorar sacar `referencias/` del repo público.
- [ ] **TED-1** «TEDxUPM» visible en `src/components/Partners.tsx:37,47,57,107,117,127` → nombre completo o «El equipo organizador…».
- [ ] **TED-4** Pie legal «This independent TEDx event is operated under license from TED.» en `app/src/app/layout.tsx` (lo heredan /login, /privacidad…).
- [ ] **P1/P2 Vercel y GitHub** (manual): `CONVEX_DEPLOY_KEY` solo en *Production*; Git Fork Protection activa; protección de rama en `main` (PR obligatorio).

## P2
- [ ] **CR-5..7 Accesibilidad web nueva:** `FinalHome.tsx` Explore: quitar `aria-hidden` del pad con botones (o usar `inert`); no ocultar la cabecera si `:focus-within`; `Site.tsx:30-33` menú móvil: cerrar con Escape y devolver foco al botón, no cerrar con cualquier clic.
- [ ] **CR-4** Hueco «Por anunciar» (`final.ts:18`): solo visual (`aria-hidden`) o quitarlo.
- [ ] **CR-2** `scripts/prerender.mjs:18`: `noindex` solo en páginas `preview/…`, o dejar un TODO; hoy toda la web es noindex.
- [ ] **CR-8** Nombre público duplicado (`FinalHome.tsx` NAME, literales en `prerender.mjs`) → usar `event.name`.
- [ ] **B4** Aviso de privacidad del boletín incompleto (`ComingSoon.tsx:27,66`): página de privacidad revisada (base legal, encargados Vercel/Upstash, AEPD) y enlazada.
- [ ] **B1** Boletín sin doble confirmación ni límite: regla de Vercel Firewall ya; doble opt-in en WP-17.

## P3
- [ ] **B2** `api/subscribe.ts:12`: `new URL(origin)` lanza con `Origin: null` → comparar `origin !== new URL(request.url).origin`.
- [ ] **B3** Cabeceras de seguridad en el `vercel.json` raíz (`headers` en `/(.*)`, mismos valores que `app/next.config.ts`).
- [ ] **Info** Quitar `manifest: true` de `vite.config.ts:7`.
- [ ] **CR-9..12** `key` frágil en el programa, `<time>` sin `dateTime`, `block()` exportado sin uso, title «Preview» sin traducir.
- [ ] **App** `privacidad/page.tsx` sigue como borrador: aprobar texto con el equipo.

## Pendiente de la sesión anterior
- [ ] Apuntar el remoto local a la org: `git remote set-url origin https://github.com/TEDxUniversidadPolitecnicaMadrid/TEDxUPM.git`.
- [ ] PR `fix/vercel-build` → `dev` → `staging` → `main`.
- [ ] Vercel: Jorge (owner de la org) instala la app de Vercel en la org con acceso a `TEDxUPM`; crear cuenta Vercel del TEDx e importar dos proyectos: web (raíz `.`) y app (raíz `app`, `CONVEX_DEPLOY_KEY` prod solo Production). Dominio `tedxuniversidadpolitecnicamadrid.es` → proyecto web. Plan de despliegue: `docs/superpowers/plans/2026-11-28-hardening-deploy.md` (tarea E).

## Registro
- 2026-11-30 · Auditoría completa (3 agentes) y este plan. Pull de main/staging/dev; `fix/vercel-build` rebasada sobre dev.
