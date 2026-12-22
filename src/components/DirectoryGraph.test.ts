import { expect, test } from 'vitest';
import type { PublicProfile } from '../data/directory';
import { findPeople, isProfile } from './Directory';
import { layoutDirectory, sharedInterests } from './DirectoryGraph';

test('groups people in a stable layout and finds shared interests', () => {
  const first: PublicProfile = {
    id: 'a', name: 'Persona A', school: 'etsii', occupation: 'Estudiante', interests: ['ai', 'energy'],
    affiliation: null, company: null, bio: null, roleLabel: null, talkSlug: null,
  };
  const second: PublicProfile = { ...first, id: 'b', interests: ['energy', 'space'] };
  const third: PublicProfile = { ...first, id: 'c', school: 'etsit' };

  const layout = layoutDirectory([first, second, third]);
  expect(layoutDirectory([third, second, first])).toEqual(layout);
  expect(layout.map(group => group.nodes.map(node => node.person.id))).toEqual([['a', 'b'], ['c']]);
  expect(layout[0].nodes[0].y).not.toBe(layout[0].nodes[1].y);
  expect(sharedInterests(first, second)).toEqual(['energy']);
  // En corro, con escuelas de tamaños muy distintos: ninguna pisa a otra.
  const sizes = { etsii: 40, etsit: 12, etsam: 1, inef: 3, etsin: 2 };
  const ring = layoutDirectory(Object.entries(sizes).flatMap(([school, n]) => Array.from({ length: n }, (_, i) => ({ ...first, id: school + i, school: school as PublicProfile['school'] }))));
  for (const a of ring) for (const b of ring) if (a !== b) expect(Math.hypot(a.center.x - b.center.x, a.center.y - b.center.y)).toBeGreaterThan(a.radius + b.radius + 48);

  // Mucha gente en una escuela: nadie se pisa.
  const crowd = layoutDirectory(Array.from({ length: 80 }, (_, i) => ({ ...first, id: String(i) })))[0].nodes;
  for (const a of crowd) for (const b of crowd) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(44);

  const all = { name: '', school: '', interest: '' };
  const alone: PublicProfile = { ...first, id: 'd', name: 'Ángela', interests: ['sport'] };
  const ids = (filters: Partial<typeof all>, me?: PublicProfile) => findPeople([alone, second, third, first], me, { ...all, ...filters }).map(person => person.id);
  expect(ids({}, first)).toEqual(['a', 'c', 'b', 'd']); // yo, 2 en común, 1, ninguno
  expect(ids({})).toEqual(['d', 'b', 'c', 'a']); // sin ficha propia, el orden de la API
  expect(ids({ name: ' angela' }, first)).toEqual(['d']);
  expect(ids({ school: 'etsit' }, first)).toEqual(['c']);
  expect(isProfile(first)).toBe(true);
  expect(isProfile({ ...first, school: 'nope' })).toBe(false);
  expect(isProfile({ ...first, roleLabel: 'ceo' })).toBe(false);
});
