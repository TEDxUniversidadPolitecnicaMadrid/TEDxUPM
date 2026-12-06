---
id: WP-17
title: Newsletter y emails (Resend)
status: skeleton
size: S
depends_on: []
owner: null
external: false
tasks_done: 0
tasks_total: 4
issue: null
subtitle: Reconfigurar el alta y las bajas
---

# WP-17 — Newsletter y emails (Resend)

## Qué es

El formulario de novedades (`api/subscribe.ts`) ya guarda los correos en Neon (tabla `subscribers`) y Resend ya envía los códigos de login. Falta:

- **Doble confirmación:** correo con enlace para confirmar el alta; solo cuentan los confirmados.
- **Límite por IP** en `/api/subscribe`.
- **Bajas:** enlace de baja en cada envío.
- **Envío:** cómo se manda el boletín a los confirmados.

## Por qué es raíz

Afecta a la web que ya está publicada y no necesita el backend nuevo.

## Fuera de alcance

- Contactos de compradores entre ediciones → WP-12
- Emails de cambios de horario → WP-15

## Estado

Esqueleto sin especificar.
