---
id: WP-12
title: RGPD y privacidad
status: skeleton
size: M
depends_on: [WP-07, WP-11]
owner: null
external: true
tasks_done: 0
tasks_total: 6
issue: null
subtitle: Bloquea abrir la venta
---

# WP-12 — RGPD y privacidad

## Qué es

- **Dos esquemas de protección de datos:** "Europa" (RGPD) y "normal". Falta concretar qué los distingue.
- **Datos que se conservan:** los contactos se guardan entre ediciones para poder ofrecer la compra en futuras ediciones, con base legal y aviso en la política de privacidad.
- **Baja en cualquier momento:** un enlace en cada email y una vía por petición. La baja borra a la persona de las listas de contacto.
- **Borrado de usuario:** perfil, avatar, posts, comentarios, reacciones y sesión. La entrada se conserva por obligaciones contables.
- **Exportación:** los datos de una persona, a petición suya.
- **Logs:** sin datos personales.
- **Política de privacidad:** publicada, con el plazo de conservación.

Diseño (histórico, pensado para Convex): `docs/superpowers/specs/2026-11-28-backend-design.md`.

## Por qué es externo

La política de privacidad y la base legal para conservar contactos entre ediciones hay que cerrarlas con el equipo, y con la UPM si es la responsable del tratamiento.

## Por qué depende de WP-07 y WP-11

Borra y exporta los datos que crean el directorio y el feed.

## Fuera de alcance

- Newsletter y envío de emails → WP-17
- Auditoría técnica → WP-13

## Estado

Esqueleto sin especificar.
