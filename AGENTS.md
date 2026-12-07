# AGENTS.md

Para agentes que no leen `CLAUDE.md` (Cursor, Codex…): las reglas del proyecto están en `CLAUDE.md` y obligan a todos. Las más importantes:

- Nunca `Co-Authored-By:` ni `Claude-Session:` en commits o PR.
- Nunca leer, escribir ni subir `.env*`.
- Mínimo código posible (`docs/engineering/CODING_STANDARDS.md`). Sin dependencias nuevas sin justificar.
- Push, merge y despliegues solo con visto bueno de una persona. Flujo `feature/* → dev → staging → main`.

Trabajo en curso y siguiente paso: `docs/superpowers/plans/` (el archivo más reciente tiene casillas y registro). Backend en `api/` + Neon (ver `docs/architecture/SYSTEM.md`).
