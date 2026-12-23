---
id: WP-07
title: Directorio y grafo por escuela
status: done
size: L
depends_on: [WP-10]
owner: null
external: false
tasks_done: 7
tasks_total: 7
issue: null
subtitle: Opt-in · escuela UPM + intereses
---

# WP-07 — Directorio y grafo por escuela

## Qué es

Un único directorio para asistentes, ponentes, voluntariado y organización. Todos tienen la misma ficha, con nombre, escuela o afiliación, ocupación e intereses. Empresa, bio y avatar son opcionales. Se eligen la escuela de la UPM y los intereses de listas cerradas. Para quienes vienen de fuera, el perfil puede indicar otra afiliación.

La participación es voluntaria y recíproca. La opción de aparecer en el directorio empieza desactivada. Quien la activa puede consultar las fichas de las demás personas que también la han activado y retirarse desde **Mi cuenta**. El directorio solo devuelve los campos de la ficha compartida. La etiqueta visible del rol es opcional y se gestiona de forma independiente de los permisos de la cuenta.

## Cómo encaja cada perfil

| Perfil | Presencia en el directorio |
|---|---|
| Asistente | Su escuela e intereses permiten descubrir a compañeros de su centro y de otras escuelas. La ocupación da contexto al abrir la ficha. |
| Ponente | La ficha puede enlazar a su charla confirmada. La agenda enlaza de vuelta a la ficha cuando la persona participa en el directorio. |
| Voluntariado | Usa la misma ficha y puede mostrar su rol. Aparece en el mapa por su escuela e intereses, como cualquier participante. |
| Organización | Cada integrante puede compartir su ficha y mostrar su función. Las consultas sobre el evento tienen un acceso común a **Ayuda del evento**. |

## Primera versión

- Ficha editable desde **Mi cuenta**, con control para entrar y salir del directorio.
- Lista consultable por escuela e interés, pensada para usar también desde el móvil.
- Mapa que agrupa por escuela y dibuja las afinidades al seleccionar a una persona. La ficha y las conexiones permiten ver qué intereses comparte con los demás. La referencia es el [grafo de HackSpain](https://github.com/HackSpain/hackspain26/blob/master/apps/app/src/components/participant-directory/connection-graph.tsx).
- Enlace entre la ficha y la charla en la agenda para ponentes confirmados que compartan su perfil.

El [borrador de backend (histórico, pensado para Convex)](../superpowers/specs/2026-11-28-backend-design.md#perfil-directorio-y-grafo) recoge el diseño inicial del perfil y del grafo.

## Por qué depende de WP-10

Los perfiles son de quienes tienen acceso, por invitación o por compra (`grantPurchase`, que llamará WP-05).

## Fuera de alcance

- Mensajes privados, "conectar" e importación de LinkedIn: descartados
- Grafo en las pantallas de la sala → WP-14
- Borrado de cuenta → WP-12

## Estado

Construido: ficha, lista con filtros, mapa por escuela, enlace en los dos sentidos entre charla y ficha, y acceso para quien compra (activado hoy por invitación).
