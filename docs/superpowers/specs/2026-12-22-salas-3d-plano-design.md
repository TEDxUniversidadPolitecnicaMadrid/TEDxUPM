# Salas 3D de /preview según plano

Aprobado el 22/12/2026.

**Qué y por qué.** Las dos salas de `src/components/final3d.ts` usaban medidas estimadas. Se rehacen con `Plano_Hall+Salón-actos.pdf` (oficial) y el Plano 1 de «Montaje Sala de la Máquina».

**Enfoques.** Elegido: geometría Three.js en el código actual. Descartados: imagen fija (no se puede recorrer) y modelo de Blender (más peso, sin más precisión).

**Escala.** El hall (recinto 23) mide 28,0 × 20,6 m = 577 m². Error aproximado: ±0,3 m. Las alturas no salen en planta: se estiman con la foto.

**Sala de la Máquina**
- Entrada en +z, auditorio en −z. 12 columnas: x = 4,5 / 9,6 / 18,4 / 23,5 m; las dos filas centrales solo tienen las exteriores.
- Portada: arquitectura sin montaje; los stands taparían la transformación de la X.
- Recorrido: 4 stands de 3,5 × 4 m rotulados «Partner 1–4», clubes, simuladores y robótica a la izquierda, catering con moqueta, 3 buffets y 6 mesas altas a la derecha, photocall de 6 × 3 m con letras TED.

**Salón de actos.** 17,6 × 18 m aprox., escenario de frente curvo, tres pasillos de escaleras rectos, puerta lateral junto al escenario.

**Límites.** Sin marcas reales. Grises, con rojo solo en la X, moquetas y elementos TED. No se tocan el exterior de la ETSII ni la maqueta de `/partners` (`hall3d.ts`).
