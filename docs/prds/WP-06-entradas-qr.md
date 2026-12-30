---
id: WP-06
title: Pases QR + check-in
status: building
size: M
depends_on: [WP-10]
owner: null
external: false
tasks_done: 5
tasks_total: 6
issue: null
subtitle: Tiene que funcionar el día del evento sí o sí
---

# WP-06 — Pases QR + check-in

## Qué es

Cada pase tiene un token aleatorio de 128 bits, que es lo que lleva el QR, y llega por email como imagen para que funcione sin cobertura. El escaneo (staff) devuelve `checked_in`, `already_checked_in`, `revoked` o `not_found`, y el pase es de un solo uso. Incluye la búsqueda manual de respaldo, deshacer el check-in (staff y admin) y un CSV de respaldo la víspera. Se basa en `passes.ts` de HackSpain. Diseño (histórico, pensado para Convex): `docs/superpowers/specs/2026-11-28-backend-design.md`.

## Por qué depende de WP-10

El pase nace de una invitación o de una compra. No espera al TPV: WP-05 solo tendrá que llamar a `grantPurchase` (`api/_access.ts`).

## Fuera de alcance

- Acreditación impresa → WP-08
- Modo sin conexión: no previsto
- Pantalla de llegadas en la sala → WP-14

## Estado

Construido: pase por correo y en Mi cuenta, escáner, búsqueda, deshacer y CSV (`api/passes.ts`, `/es/escaner/`). Falta el ensayo en la puerta con móviles reales (iPhone y Android) y la wifi de la ETSII.
