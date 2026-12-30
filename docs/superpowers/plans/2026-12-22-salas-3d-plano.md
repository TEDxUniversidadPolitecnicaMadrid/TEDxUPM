# Salas 3D de /preview según plano: plan

Spec: `docs/superpowers/specs/2026-12-22-salas-3d-plano-design.md`. Sin dependencias nuevas. Ejecución en una sola sesión, sin commits hasta que se pidan.

- [x] `src/data/venue.ts`: medidas del hall y del montaje en metros, con el origen en el centro. `venue.test.ts`: todo cabe en la sala, nada se solapa y la ruta entrada → auditorio queda libre.
- [x] `makeHall(signs?)` en `final3d.ts`: sin `signs`, arquitectura (portada); con `signs`, montaje (recorrido).
- [x] `makeAud`: planta del recinto 90; el recorrido sube y baja por los pasillos.
- [x] `FinalHome.tsx`: rótulos del montaje en `es` y `en`.
- [x] Typecheck, tests, build y revisión visual a 1440 y 390 px.
