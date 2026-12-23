---
id: WP-11
title: Feed en directo
status: done
size: M
depends_on: [WP-10]
owner: null
external: false
tasks_done: 6
tasks_total: 6
issue: null
subtitle: Imágenes, reacciones, comentarios, menciones
---

# WP-11 — Feed en directo

## Qué es

Posts de hasta 500 caracteres con una imagen opcional (tipo y tamaño comprobados en el servidor), reacciones con emojis fijos, comentarios y @menciones (el autocompletado solo ofrece a quien está en el directorio). Se publica solo durante la ventana del evento y hay límite de ritmo por usuario. Cada uno borra lo suyo y los admin borran cualquier cosa. De cada autor solo se muestran el nombre y el avatar. Se basa en `feed.ts` y `feedSocial.ts` de HackSpain. Diseño (histórico, pensado para Convex): `docs/superpowers/specs/2026-11-28-backend-design.md`.

## Por qué depende de WP-10

Necesita sesión, roles y la ventana del evento.

## Fuera de alcance

- Feed en las pantallas de la sala → WP-14
- Borrado de cuenta → WP-12

## Estado

Construido en `api/feed.ts` y `/es/feed/`. Se consulta cada 10 s en vez de tiempo real y muestra iniciales en vez de avatar (no hay avatares en la ficha).
