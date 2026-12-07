---
id: WP-10
title: Login por email + roles y permisos
status: done
size: M
depends_on: [WP-09]
owner: null
external: false
tasks_done: 6
tasks_total: 6
issue: null
subtitle: Código por email (Better Auth) · attendee, speaker, staff, admin
---

# WP-10 — Login por email + roles y permisos

## Qué es

Login sin contraseña con un código de 6 cifras por email (Better Auth 1.7 + plugin `emailOTP`, envío con Resend), en `api/auth.ts`. Solo obtiene cuenta y sesión quien está en `ADMIN_EMAILS` o tiene una invitación activa (tabla `invitations`); la respuesta al pedir código es la misma en ambos casos. Sesión en cookie `httpOnly`. El rol se recalcula en cada petición (`api/_roles.ts`). Admin invita, revoca y lista; cada persona ve, edita su nombre y borra su cuenta en `/cuenta`. Páginas `/es|en/login/` y `/es|en/cuenta/`. Detalle y defensas: `docs/security/SECURITY_POLICY.md`.

## Por qué depende de WP-09

Necesita el proyecto y el esquema.

## Fuera de alcance

- Alta de usuarios por compra o invitación → WP-05
- Borrado de cuenta → WP-12

## Estado

Hecho y en producción (2026-12-05), probado de punta a punta. El alta por compra llega con WP-05.
