---
id: WP-13
title: Auditoría de seguridad pre-lanzamiento
status: skeleton
size: M
depends_on: [WP-06, WP-08, WP-11, WP-12]
owner: null
external: false
tasks_done: 0
tasks_total: 4
issue: null
subtitle: OWASP + pentest con CVP
---

# WP-13 — Auditoría de seguridad pre-lanzamiento

## Qué es

Antes de abrir la venta: `/security-audit-owasp` sobre `api/`, `db/` y las páginas con datos, revisión del agente `security-auditor`, una prueba de intrusión sobre un despliegue de preview (agente `penetration-tester`, con el CVP de la cuenta) y la corrección de todo lo que salga. Cada WP anterior ya pasa su propio `/security-review`.

## Por qué depende de WP-06, WP-08, WP-11 y WP-12

Se audita el backend completo, no a trozos.

## Fuera de alcance

- Las revisiones de seguridad por fase, que van dentro de cada WP

## Estado

Esqueleto sin especificar. Pasa por la fase "fill" antes de construir.
