import { describe, expect, it } from 'vitest';
import { speakers } from '../src/data/final.js';
import { clean, hasContact, profileError } from './_directory.js';
import type { Role } from './_roles.js';

const ok = { visible: true, school: 'etsii', affiliation: null, occupation: 'Estudiante', interests: ['ai', 'energy'], company: null, bio: null, roleLabel: null, talkSlug: null };
const err = (patch: Record<string, unknown>, role: Role = 'attendee') => profileError({ ...ok, ...patch }, role);

describe('clean', () => {
  it('recorta y deja null lo vacío o lo que no es texto', () => {
    expect(clean('  Ana ')).toBe('Ana');
    expect(clean('   ')).toBeNull();
    expect(clean(42)).toBeNull();
  });
});

describe('hasContact', () => {
  it.each(['https://x.y', 'www.ejemplo.org', 'mira ejemplo.com', 'EJEMPLO.ES', 't.me/ana', 'bit.ly/3xY', 'ana@upm.es', 'ana.perez+x@alumnos.upm.es',
    '600123456', '600 12 34 56', '+34 600-123-456', '(+34) 600.123.456', '６００１２３４５６', '600\u00a0123\u00a0456'])('bloquea «%s»', v => expect(hasContact(v)).toBe(true));
  it.each(['Estudiante de 3.º de Industriales', '3.er/4.º curso', 'Node.js/React y ASP.NET', 'Vivo en Madrid.Es mi ciudad', 'Acme S.L. (I+D)', 'De 2019 a 2023, 240 ECTS', '2019-2023',
    'Me gusta la IA.Me apunto a todo', 'Hola\nmundo', '', null, 7])('deja pasar «%s»', v => expect(hasContact(v)).toBe(false));
});

describe('profileError', () => {
  it('acepta una ficha válida', () => expect(err({})).toBeNull());
  it('visible tiene que ser booleano', () => expect(err({ visible: 'true' })).toBe('visible'));
  it('escuela solo de la lista cerrada', () => {
    expect(err({ school: 'harvard' })).toBe('school');
    expect(err({ school: 'constructor' })).toBe('school');
  });
  it('afiliación obligatoria con «otra» y prohibida con una escuela', () => {
    expect(err({ school: 'other', affiliation: 'UCM' })).toBeNull();
    expect(err({ school: 'other', affiliation: '  ' })).toBe('affiliation');
    expect(err({ school: 'other', affiliation: 'x'.repeat(101) })).toBe('affiliation');
    expect(err({ affiliation: 'UCM' })).toBe('affiliation');
  });
  it('ocupación obligatoria y de 100 como mucho', () => {
    expect(err({ occupation: ' ' })).toBe('occupation');
    expect(err({ occupation: 'x'.repeat(101) })).toBe('occupation');
  });
  it('de 1 a 5 intereses de la lista, sin repetir', () => {
    expect(err({ interests: [] })).toBe('interests');
    expect(err({ interests: ['ai', 'data', 'cyber', 'space', 'energy', 'health'] })).toBe('interests');
    expect(err({ interests: ['ai', 'ai'] })).toBe('interests');
    expect(err({ interests: ['ai', 'cooking'] })).toBe('interests');
    expect(err({ interests: 'ai' })).toBe('interests');
  });
  it('límites de los opcionales', () => {
    expect(err({ company: 'x'.repeat(101) })).toBe('company');
    expect(err({ bio: 'x'.repeat(501) })).toBe('bio');
    expect(err({ bio: 'x'.repeat(500) })).toBeNull();
    expect(err({ company: 7 })).toBe('company');
  });
  it('sin caracteres de control ni de formato; la bio admite saltos de línea', () => {
    expect(err({ occupation: 'Estudiante\nde 3.º' })).toBe('occupation');
    expect(err({ company: 'ACME‮' })).toBe('company');
    expect(err({ school: 'other', affiliation: 'UCM\t' })).toBe('affiliation');
    expect(err({ bio: 'Hola\nmundo' })).toBeNull();
    expect(err({ bio: 'Ingeniera \u{1F469}\u200d\u{1F52C}' })).toBeNull(); // emoji compuesto con ZWJ
    expect(err({ bio: 'Hola\r\nmundo' })).toBe('bio');
    expect(err({ bio: 'Hola​mundo' })).toBe('bio');
  });
  it('sin enlaces, correos ni teléfonos en ningún campo de texto', () => {
    expect(err({ bio: 'Escríbeme a ana@upm.es' })).toBe('bio');
    expect(err({ company: 'ejemplo.com' })).toBe('company');
    expect(err({ occupation: '600 123 456' })).toBe('occupation');
    expect(err({ school: 'other', affiliation: 'www.ejemplo.org' })).toBe('affiliation');
  });
  it('etiqueta visible de la lista y según el rol', () => {
    expect(err({ roleLabel: 'attendee' })).toBeNull();
    expect(err({ roleLabel: 'ceo' }, 'staff')).toBe('roleLabel');
    expect(err({ roleLabel: 'speaker' })).toBe('roleLabel');
    expect(err({ roleLabel: 'speaker' }, 'speaker')).toBeNull();
    expect(err({ roleLabel: 'volunteer' }, 'speaker')).toBe('roleLabel');
    expect(err({ roleLabel: 'volunteer' }, 'staff')).toBeNull();
    expect(err({ roleLabel: 'organizer' }, 'admin')).toBeNull();
    expect(err({ roleLabel: 'organizer' })).toBe('roleLabel');
  });
  it('charla solo para ponentes y solo de un ponente confirmado', () => {
    const slug = speakers[0].slug;
    expect(err({ talkSlug: slug }, 'speaker')).toBeNull();
    expect(err({ talkSlug: slug })).toBe('talkSlug');
    expect(err({ talkSlug: 'no-existe' }, 'speaker')).toBe('talkSlug');
    expect(err({ talkSlug: '' })).toBeNull();
  });
});
