---
id: WP-09
title: Base del backend
status: done
size: M
depends_on: []
owner: null
external: false
tasks_done: 5
tasks_total: 5
issue: null
subtitle: api/ (Vercel Functions) + Neon Postgres
---

# WP-09 — Base del backend

## Qué es

Funciones de Vercel en `api/`, en el mismo proyecto que la web (`tedxupm`), con Postgres en Neon (`DATABASE_URL` en todos los entornos). Esquema en `db/schema.sql`, aplicado con `npm run db:migrate` (repetible). Pruebas con `vitest` (`npm test`). Secretos solo en Vercel. Detalle: `docs/architecture/SYSTEM.md`.

## Por qué es raíz

Todo lo demás del backend vive aquí.

## Fuera de alcance

- Login y roles → WP-10
- Cualquier pantalla de producto → WP de cada feature

## Estado

Hecho y en producción (2026-12-05). Sustituye al primer intento con Convex + Next.js en `app/`, retirado el 2026-11-30.
