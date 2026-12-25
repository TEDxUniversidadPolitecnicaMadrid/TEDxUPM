---
id: WP-11
title: Feed en directo
status: in_progress
size: M
depends_on: [WP-10]
owner: hammad
external: false
tasks_done: 6
tasks_total: 9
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

## Pendiente (Hammad): reportes y avisos de menciones

Pedido por Abril el 23/12/2026. Con el mismo enfoque que el resto del feed: `api/feed.ts`, `db/schema.sql` y sus tests.

- [ ] **Reportar:** un botón en cada publicación y comentario, con un reporte por persona y mensaje. El autor no sabe quién le ha reportado.
- [ ] **Revisar:** administración y staff ven los mensajes reportados y deciden si borrarlos o descartar el reporte. Nada se oculta solo, para que un grupo no pueda tumbar un mensaje a base de reportes.
- [ ] **Menciones:** un aviso dentro de la web, «Te han mencionado», con un número y enlace al mensaje. Sin correos: el día del evento serían demasiados y gastarían el cupo de envíos de los pases.

Hay que aplicar el esquema nuevo en la base de desarrollo y, antes de publicar, en la real. La política de privacidad debe mencionar los reportes.
