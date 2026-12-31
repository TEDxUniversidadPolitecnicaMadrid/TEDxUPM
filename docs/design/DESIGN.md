# Diseño

Fuente de verdad visual. Si cambias algo de esto en el código, cambia también este archivo.

## Principios

- **Minimalista.** Pocas piezas, mucho aire. Si un elemento no ayuda a que alguien recuerde la fecha, colabore o proponga una charla, sobra.
- **Identidad TEDx reconocible**: rojo TED sobre negro (o blanco), la X como pieza gráfica.
- **Real, no plantilla.** Fotos propias (ETSII, Sala de la Máquina), cifras propias, textos que no valgan para cualquier otro evento.
- Referencia principal: TEDxAmsterdam. Estudio completo en `referencias/index.html`.

## Color (tokens en `.cs`, `src/styles.css`)

| Token | Oscuro | Claro | Uso |
|---|---|---|---|
| `--bg` | `#000` | `#fff` | Fondo. Puro, sin grises |
| `--fg` | `#fff` | `#000` | Texto principal |
| `--muted` | `#8c8c8c` | `#6b6b6b` | Texto secundario |
| `--red` | `#eb0028` | `#eb0028` | Acento: X, etiquetas, subrayados, foco |
| `--edge` / `--glow` | rojo oscuro translúcido | rojo muy suave | Degradado lateral y del pie |

El tema sigue al sistema; el botón lo fija (`data-theme` en `<html>`). Todo color nuevo debe tener versión clara y oscura.

## Tipografía

Inter (`@fontsource/inter`, pesos 400, 500, 600, 700; no cargues otros sin añadirlos en `main.tsx`).
- Números del contador: 400, grandes (`clamp(46px, 7.5vw, 96px)`), cifras tabulares.
- Etiquetas: mayúsculas, 600–700, `letter-spacing` 0.12–0.24em, 11–14px.
- Títulos de las páginas interiores: iguales en todas, peso 500. Página (`h1`): `clamp(30px, 4.2vw, 64px)`, como los de sección de la portada; sección (`h2`): `clamp(22px, 2vw, 30px)`. Una sola regla en `styles.css`; no se repite por página. Excepciones: la portada (`/preview`), los apartados de textos legales y los títulos dentro de tarjetas.
- Texto de las páginas interiores: 12 (etiquetas en mayúsculas), 13 (botones), 14 (datos secundarios), 16 (lectura y campos) y 18 a 24 (nombres). Sin tamaños intermedios.
- Campos: borde `--edge` (3:1 sobre negro). Error sobre tarjeta: `#ff4d63`.
- Titulares (`h2`) de la coming soon: 600, `letter-spacing` negativo. La etiqueta «Próximamente» del `h1` sigue el estilo de etiqueta (700).
- Texto corrido: 16px, 400, `--muted`, máximo ~46 caracteres por línea en bloques. Excepción: los textos legales (`.ac-policy`) van en una columna a todo el ancho.

## Botones (decisión del equipo, 28/11/2026)

Solo hay dos tipos de botón. No inventes otros: reutiliza estos.

| Tipo | Aspecto | Al pasar el ratón o con foco | Dónde se usa hoy |
|---|---|---|---|
| **Sólido** | Recuadro rojo (`--red`), texto blanco | — | Enviar un formulario («Apuntarme», `.cs-sub button`) |
| **Subrayado** | Texto con subrayado rojo de 2px | El rojo sube desde el subrayado hasta rellenar el recuadro (`background-size` de `100% 2px` a `100% 100%`, 0.35s; 0.25s en la web nueva, `.wf-line`) y el texto queda en blanco | Enlaces de acción («Cómo llegar», llamadas, CTA de partners: `.cs-venue a`, `.cs-calls a`, `.pt-cta a`) |

Excepción: borrar algo («Borrar mi cuenta», «Borrar mi ficha») es un enlace de texto gris subrayado (`.ac-delete`), al otro extremo de la fila, para que no compita con la acción normal.

Comunes a los dos: mayúsculas, 700, 13px (15px en el CTA principal de página), `letter-spacing` 0.12em, sin bordes redondeados, alto mínimo de 44px. Si llevan flecha, la flecha sale en diagonal.

Regla de uso: sólido para la acción que envía algo; subrayado para todo lo que lleva a otro sitio. Uno sólido por bloque como máximo.

## Menú de las páginas con sesión

Títulos siempre al margen izquierdo, encima de su contenido; nunca centrados ni en una columna aparte. Dos columnas solo cuando las dos cosas se usan a la vez: mapa y ficha, escribir y leer, cámara y búsqueda, campos cortos de un formulario.

Directorio, En directo y Mi cuenta, para todos; Escáner y Pantallas, para el equipo; Acreditaciones, solo administración. La lista está en `MENU` (`src/components/Site.tsx`) y sale sola en esas páginas; no en la web pública, el login ni la pantalla proyectada. La página actual va subrayada en rojo; en el menú móvil, en texto rojo. En móvil se cierra con Escape.

## Pie

Uno solo para todas las páginas (`SiteFooter`, `.cs-foot`). El nombre del evento ocupa todo el ancho: en una línea en escritorio y apilado en cuatro por debajo de 720px, con los enlaces en lista. Escáner y acreditaciones no llevan pie.

## Imagen al compartir un enlace

`public/img/enlace.jpg` (1200 × 630), una para toda la web: negro, X maciza que se sale por los bordes, la máquina de la ETSII delante, dibujada en blanco con formas planas (no la foto: recortada y aclarada parecía una radiografía), fecha grande y nombre completo. Sin texto traducible, para que valga en ES y EN.

## Movimiento

- X: trazo que recorre la figura en bucle (`cs-run`, 9s) y brillo suave (`cs-glow`).
- Bloques inferiores: aparecen ligados al scroll (`animation-timeline: view()`), terminan cuando el elemento entra entero.
- Botones: ver «Botones». Al pulsar encogen un poco (`scale(.97)`, 160 ms), porque en el móvil no hay hover.
- Páginas con cuenta: menos de 300 ms, solo `transform` y `opacity`, curva `cubic-bezier(.23,1,.32,1)`. Con teclado, sin animación. Los `:hover`, dentro de `@media (hover:hover) and (pointer:fine)`.
- Mapa del directorio: el viaje a una escuela o persona se anima 250 ms; la rueda, el pellizco y el teclado van al instante.
- Siempre: respeta `prefers-reduced-motion` (todo se desactiva) y no bloquees el scroll ni retrases el contenido.

## `/preview`: 3D liso

Un solo momento 3D fuerte, la portada: la X que se convierte en la máquina. Sala y ETSII en volúmenes mates, sin texturas; los materiales reales, solo en los recorridos. La X y la máquina, siempre en rojo TED (`#EB0028`): la luz lo oscurece, nunca lo vira a naranja. La forma de la máquina sale de la foto de la real (`maquina3d.ts`); no se cambia a ojo.

- Fecha de la portada: pequeña, blanca, «26.02.2027».
- Ponentes: máximo 5 por fila; X gris detrás, roja al señalar. En táctil, se enciende al pasar por el centro de la pantalla, de una en una.
- Programa: línea del día, horizontal en escritorio y vertical por debajo de 1240px.
- Sin punto final en frases sueltas (lemas, rótulos).

## Pantallas de la sala (`/pantalla`, `.sn`)

Mismo lenguaje que `/preview`, para leer de lejos: la sala en 3D, la X maciza, el resplandor rojo y los textos abajo. Todo se mide con `--u` (1 % del ancho en 16:9). La sala se monta una vez; al pasar de la espera a las llegadas, la X se convierte en la máquina. El mapa y las publicaciones van sobre negro. El rojo, solo en la X, la marca, la máquina y las etiquetas.

## Accesibilidad (mínimos)

Contraste AA. Objetivos táctiles de 44px. Foco visible (contorno de 2px; rojo en botones). Un solo `h1`. Textos alternativos o `aria-hidden` en lo decorativo. Contador con `role="timer"` y etiqueta. Probar a 1440px y 390px sin scroll horizontal.

## Normas TED que afectan al diseño

- Nombre completo «TEDxUniversidad Politécnica Madrid» en público. «TEDxUPM» solo interno. Excepción: va como nombre alternativo en los datos para buscadores de la portada (`ALIAS` en `scripts/prerender.mjs`), para que la web salga al buscarlo; no es texto visible.
- Sin logos ni nombres de partners en la home. Van en `/partners`, y más pequeños que el logo TEDx.
- Logo UPM nunca junto al wordmark ni en la cabecera (pendiente de confirmar con TED).
- Pie obligatorio: «This independent TEDx event is operated under license from TED.»
- Un partner no puede dar charla ni decidir contenido.

## Qué no (decisiones del equipo)

- Textos de relleno o que valgan para cualquier evento («mentes brillantes», «Ideas que abren perspectivas. Personas que conectan.»).
- Degradados sin relación con el tema, dibujos de órbitas, etiquetas «01 /…» en cada sección, burbujas «SCROLL DOWN».
- Rejillas vacías de «speakers coming soon», cifras prestadas de TED, fotos de stock o generadas.
- Líneas grises separando bloques (se quitaron a petición).

> Pendiente de revisar con el equipo: la X tiene brillo y hay un indicador de scroll en el hero; el estudio desaconseja ambos.
