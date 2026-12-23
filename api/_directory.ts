// Validación de la ficha del directorio (WP-07) contra el contrato de src/data/directory.ts. Sin base de datos para probarla sola.
import { INTERESTS, ROLE_LABELS, SCHOOLS, type ProfileInput, type RoleLabel } from '../src/data/directory.js';
import { speakers } from '../src/data/final.js';
import type { Role } from './_roles.js';

// Texto recortado; vacío o lo que no es texto queda en null.
export const clean = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
// Caracteres de control y de formato (saltos, tabuladores, marcas invisibles de dirección…): falsean cómo se ve un nombre o un texto.
// Menos el ZWJ (U+200D), que une emojis compuestos (familias, profesiones…).
const CONTROL = /(?!\u200d)[\p{Cc}\p{Cf}]/u;
// Campo opcional: ausente o texto de como mucho `max` caracteres (sin contar espacios de los extremos), sin controles.
// Con `multiline` (la bio) se admite el salto de línea \n.
export const fits = (v: unknown, max: number, multiline = false) =>
  v == null || (typeof v === 'string' && v.trim().length <= max && !CONTROL.test(multiline ? v.replaceAll('\n', '') : v));
// hasOwn y no `in`: 'constructor' o 'toString' no son escuelas.
const listed = (list: object, v: unknown) => typeof v === 'string' && Object.hasOwn(list, v);

// Etiquetas que puede mostrar cada rol. El voluntariado se invita como staff.
export const roleLabelsFor = (role: Role) => (Object.keys(ROLE_LABELS) as RoleLabel[])
  .filter(l => l === 'attendee' || (l === 'speaker' ? role === 'speaker' : role === 'staff' || role === 'admin'));

// Devuelve el primer campo que no vale (la web lleva el foco a ese campo) o null si la ficha es válida.
export function profileError(input: Record<string, unknown>, role: Role): keyof ProfileInput | null {
  const { visible, school, affiliation, occupation, interests, roleLabel, talkSlug } = input;
  if (typeof visible !== 'boolean') return 'visible';
  if (!listed(SCHOOLS, school)) return 'school';
  if (school === 'other' ? !clean(affiliation) || !fits(affiliation, 100) : !fits(affiliation, 0)) return 'affiliation';
  if (!clean(occupation) || !fits(occupation, 100)) return 'occupation';
  if (!Array.isArray(interests) || interests.length < 1 || interests.length > 5 || new Set(interests).size !== interests.length
    || !interests.every(i => listed(INTERESTS, i))) return 'interests';
  if (!fits(input.company, 100)) return 'company';
  if (!fits(input.bio, 500, true)) return 'bio';
  if (!fits(roleLabel, 0) && !roleLabelsFor(role).includes(roleLabel as RoleLabel)) return 'roleLabel';
  if (!fits(talkSlug, 100) || (clean(talkSlug) && (role !== 'speaker' || !speakers.some(s => s.slug === talkSlug)))) return 'talkSlug';
  return null;
}
