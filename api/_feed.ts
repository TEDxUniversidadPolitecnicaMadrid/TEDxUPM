// Validación del feed (WP-11), sin base de datos para probarla sola.
import { MAX_IMAGE_BYTES, MAX_TEXT, isMentioned, type Mention } from '../src/data/feed.js';

// Caracteres de control y de dirección: falsean cómo se ve un texto. Se admiten el salto de línea y el ZWJ de los emojis.
const CONTROL = /(?![\n\u200d])[\p{Cc}\p{Cf}]/u;
export const cleanText = (v: unknown) => {
  if (typeof v !== 'string') return null;
  const text = v.replace(/\r\n?/g, '\n').trim();
  return [...text].length <= MAX_TEXT && !CONTROL.test(text) ? text : null;
};

// La web reduce a 1600 px por lado. Más de esto, aunque pese poco, puede agotar la memoria de un móvil al abrirla.
const MAX_SIDE = 4096;

// JPEG (lo que manda la web) sin metadatos: ubicación, modelo del móvil, miniaturas o lo que vaya tras el final. Otra cosa, null.
export function imageOf(base64: unknown): Buffer | null {
  if (typeof base64 !== 'string' || base64.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4) return null;
  const data = Buffer.from(base64, 'base64');
  if (data.length > MAX_IMAGE_BYTES || data[0] !== 0xff || data[1] !== 0xd8) return null;
  const parts = [data.subarray(0, 2)];
  let sized = false;
  for (let at = 2; at + 4 <= data.length;) {
    if (data[at] !== 0xff) return null;
    const marker = data[at + 1], end = at + 2 + data.readUInt16BE(at + 2);
    if (marker === 0xda) { // empieza la imagen: hasta su marca de fin
      const eoi = data.indexOf(Buffer.from([0xff, 0xd9]), end);
      return eoi === -1 || !sized ? null : Buffer.concat([...parts, data.subarray(at, eoi + 2)]);
    }
    if (end > data.length) return null;
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) { // cabecera con las medidas
      if (end < at + 9 || Math.max(data.readUInt16BE(at + 5), data.readUInt16BE(at + 7)) > MAX_SIDE) return null;
      sized = true;
    }
    if (!(marker > 0xe0 && marker <= 0xef) && marker !== 0xfe) parts.push(data.subarray(at, end)); // fuera APP1–APP15 y comentarios
    at = end;
  }
  return null;
}

// Solo personas que quien escribe puede ver en el directorio (`people`) y cuyo @nombre sigue en el texto.
export const keepMentions = (text: string, ids: unknown, people: Mention[]) =>
  Array.isArray(ids) ? people.filter(p => ids.includes(p.id) && isMentioned(text, p.name)).slice(0, 10) : [];
