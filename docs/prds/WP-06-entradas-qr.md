---
id: WP-06
title: Pases QR + check-in
status: skeleton
size: M
depends_on: [WP-05]
owner: null
external: false
tasks_done: 0
tasks_total: 6
issue: null
subtitle: Tiene que funcionar el día del evento sí o sí
---

# WP-06 — Pases QR + check-in

## Qué es

Cada pase tiene un token aleatorio de 128 bits, que es lo que lleva el QR, y llega por email como imagen para que funcione sin cobertura. El escaneo (staff) devuelve `checked_in`, `already_checked_in`, `revoked` o `not_found`, y el pase es de un solo uso. Incluye la búsqueda manual de respaldo, deshacer el check-in (admin) y un CSV de respaldo la víspera. Se basa en `passes.ts` de HackSpain. Diseño (histórico, pensado para Convex): `docs/superpowers/specs/2026-11-28-backend-design.md`.

## Por qué depende de WP-05

El pase nace de una compra o de una invitación.

## Fuera de alcance

- Acreditación impresa → WP-08
- Modo sin conexión: no previsto
- Pantalla de llegadas en la sala → WP-14

## Estado

Esqueleto sin especificar. Pasa por la fase "fill" antes de construir.
