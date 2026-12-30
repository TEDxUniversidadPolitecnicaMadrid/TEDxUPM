---
id: WP-14
title: Pantallas en la sala
status: in_progress
size: M
depends_on: [WP-07, WP-11]
owner: null
external: false
tasks_done: 3
tasks_total: 6
issue: null
subtitle: Espera, llegadas, mapa y publicaciones aprobadas
---

# WP-14 — Pantallas en la sala

## Qué es

Una página a pantalla completa para las teles y proyectores del evento, en `/es/pantalla/`. Se inspira en `/tv` de HackSpain (una página con vistas), en versión pequeña. Se abre con una cuenta de staff o administración.

| Vista | Qué se ve |
|---|---|
| `?vista=espera` | La sala en 3D de `/preview` con la X, la firma, la fecha y la cuenta atrás |
| `?vista=llegadas` | La máquina de vapor y cuántas personas han entrado, sin nombres |
| `?vista=mapa` | Las escuelas en corro, con un punto por ficha visible del directorio, sin nombres |
| `?vista=directo` | Las seis últimas publicaciones aprobadas, que van entrando como avisos de móvil |

Sin `vista` rotan cada 15 segundos las que tienen algo que enseñar. Los datos se piden cada 20 segundos; si cae la red, se queda lo último y el pie lo avisa.

## Tareas

- [x] **Front:** las cuatro vistas, en horizontal y en vertical.
- [x] **Llegadas y totales por escuela:** `api/screen.ts`, solo staff, contrato en `src/data/screen.ts`.
- [x] **Enlace** en el menú de las páginas con sesión («Pantallas») para staff y administración.
- [ ] **Publicaciones aprobadas (Hammad):** depende de la moderación del feed (WP-11). Detalle abajo.
- [ ] **Probar con datos reales:** hasta ahora solo se ha visto con una API simulada y una base en memoria. Falta la base de desarrollo, con sesión de staff.
- [ ] **Decidir (equipo):** cuántas pantallas hay, dónde van y si cada una rota o se queda en una vista.

## Pendiente (Hammad): aprobar publicaciones

Lo que sale en la sala lo ve todo el mundo en grande, así que no sale nada sin que alguien lo apruebe antes. La vista ya está hecha; hoy `api/screen.ts` devuelve `posts: []`.

1. Guardar en `db/schema.sql` qué publicaciones están aprobadas.
2. «Mostrar en pantalla» y «Quitar de la pantalla» en el feed, para staff y administración.
3. Devolver en `posts` las últimas aprobadas, primero la más nueva (tipo `ScreenPost`). Al borrar una publicación, o si su autor pierde el acceso, deja de salir. La foto se pide a `/api/feed/images/`, que ya admite la sesión de staff.
4. Cambiar el aviso del feed: hoy dice que lo verán «todas las personas con acceso al evento» y habría que añadir que puede salir en las pantallas de la sala.

## Montarla el día del evento

1. Entrar con una cuenta de staff, mejor que de administración, y abrir «Pantallas» en el menú.
2. Para dejar una vista fija, pasar el ratón por el pie: aparece un menú.
3. Poner el navegador a pantalla completa y desactivar el reposo del ordenador.
4. No dejar el ordenador sin vigilar: tiene una sesión abierta.

## Por qué depende de WP-07 y WP-11

Muestra lo que producen el directorio y el feed.

## Fuera de alcance

- Cambiar las pantallas a distancia, como en HackSpain. Replantear si hay más de dos.
- Patrocinadores: ningún logo sin contrato firmado.
- Presentar por su nombre a quien llega: nadie ha aceptado eso.
