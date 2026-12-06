import { expect, test } from 'vitest';
import type { PublicProfile } from '../data/directory';
import { isProfile } from './Directory';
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
  expect(isProfile(first)).toBe(true);
  expect(isProfile({ ...first, school: 'nope' })).toBe(false);
  expect(isProfile({ ...first, roleLabel: 'ceo' })).toBe(false);
});
