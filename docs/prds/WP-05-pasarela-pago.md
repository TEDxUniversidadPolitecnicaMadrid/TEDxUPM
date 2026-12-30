---
id: WP-05
title: Pasarela de pago
status: skeleton
size: L
depends_on: [WP-10]
owner: null
external: true
tasks_done: 0
tasks_total: 7
issue: null
subtitle: Proveedor sin decidir (Stripe u otro)
---

# WP-05 — Pasarela de pago

## Qué es

La venta de entradas con una pasarela de pago externa. **El proveedor no está decidido**: Stripe es un candidato, pero no se da por hecho. Luma quedó descartada. Sea cual sea el proveedor, se cumplen estas reglas:

- **Datos de tarjeta:** nunca pasan por nuestro código. El pago se hace en la página del proveedor.
- **Compra:** una entrada por compra y por email, y el comprador es el asistente.
- **Aforo:** `CAPACITY` es el aforo total, y las invitaciones también cuentan.
- **Confirmación de pago:** el proveedor nos avisa por webhook, que verificamos por firma e idempotencia. Ese aviso da de alta al asistente y crea su pase.
- **Reembolsos:** revocan el pase.
- **Invitaciones:** ponentes, voluntarios y organización entran sin pagar.
- **Claves:** con los permisos mínimos, y las de prueba nunca en producción.

Diseño (histórico, pensado para Convex): `docs/superpowers/specs/2026-11-28-backend-design.md`.

## Por qué es externo

Para construirlo falta decidir el proveedor, quién es el titular de la cuenta (la UPM, una asociación…), los precios y los tipos de entrada, y el IVA y las facturas. Para abrir la venta hacen falta además la política de privacidad (WP-12) y la auditoría (WP-13).

## Por qué depende de WP-10

El webhook crea usuarios con su rol, y la elegibilidad del login lee las entradas. WP-10 deja preparado el punto de enganche: una tabla `tickets` y la elegibilidad del login, que comprueba si existe una entrada o una invitación.

## Fuera de alcance

- Pase con QR y check-in → WP-06
- Perfil del asistente → WP-07
- Lista de espera y cancelaciones → WP-16 (cerrado por ahora)

## Estado

Esqueleto sin especificar, bloqueado hasta que se elija proveedor.
