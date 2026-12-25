import { expect, it } from 'vitest';
import { viewsOf } from './screen';

it('solo rotan las vistas con algo que enseñar', () => {
  expect(viewsOf({ arrived: 0, schools: [], posts: [] })).toEqual(['espera']);
  expect(viewsOf({ arrived: 3, schools: [{ school: 'etsii', people: 2 }], posts: [] })).toEqual(['espera', 'llegadas', 'mapa']);
});
