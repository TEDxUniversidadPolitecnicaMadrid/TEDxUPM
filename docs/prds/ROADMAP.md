# ROADMAP

> Generado por `generate_map.py`. No editar a mano — regenerar desde el frontmatter de los PRDs.

```mermaid
graph TD
  WP-05["WP-05 — Pasarela de pago"]
  WP-06["WP-06 — Pases QR + check-in"]
  WP-07["WP-07 — Directorio y grafo por escuela"]
  WP-08["WP-08 — Acreditaciones automatizadas"]
  WP-09["WP-09 — Base del backend"]
  WP-10["WP-10 — Login por email + roles y permisos"]
  WP-11["WP-11 — Feed en directo"]
  WP-12["WP-12 — RGPD y privacidad"]
  WP-13["WP-13 — Auditoría de seguridad pre-lanzamiento"]
  WP-14["WP-14 — Pantallas en la sala"]
  WP-17["WP-17 — Newsletter y emails (Resend)"]
  WP-10 --> WP-05
  WP-05 --> WP-06
  WP-05 --> WP-07
  WP-06 --> WP-08
  WP-07 --> WP-08
  WP-09 --> WP-10
  WP-10 --> WP-11
  WP-07 --> WP-12
  WP-11 --> WP-12
  WP-06 --> WP-13
  WP-08 --> WP-13
  WP-11 --> WP-13
  WP-12 --> WP-13
  WP-07 --> WP-14
  WP-11 --> WP-14
```

| ID | Título | Estado | Progreso | Tamaño | Depende de | Camino crítico |
|---|---|---|---|---|---|---|
| WP-05 | Pasarela de pago | skeleton | 0/7 | L | WP-10 | sí |
| WP-06 | Pases QR + check-in | skeleton | 0/6 | M | WP-05 |  |
| WP-07 | Directorio y grafo por escuela | skeleton | 0/7 | L | WP-05 | sí |
| WP-08 | Acreditaciones automatizadas | skeleton | 0/4 | M | WP-06, WP-07 | sí |
| WP-09 | Base del backend | done | 5/5 | M | — | sí |
| WP-10 | Login por email + roles y permisos | done | 6/6 | M | WP-09 | sí |
| WP-11 | Feed en directo | skeleton | 0/6 | M | WP-10 |  |
| WP-12 | RGPD y privacidad | skeleton | 0/6 | M | WP-07, WP-11 |  |
| WP-13 | Auditoría de seguridad pre-lanzamiento | skeleton | 0/4 | M | WP-06, WP-08, WP-11, WP-12 | sí |
| WP-14 | Pantallas en la sala | skeleton | 0/4 | M | WP-07, WP-11 |  |
| WP-17 | Newsletter y emails (Resend) | in_progress | 2/4 | S | — |  |
