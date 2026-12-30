import { expect, test } from 'vitest';
import { ACTIVITIES, BUFFETS, CATERING, columnRects, COLUMNS, HALL, HIGH_TABLES, MACHINE, PHOTOCALL, STANDS, type Rect } from './venue';

const hit = (a: Rect, b: Rect) => a[0] < b[2] - 1e-6 && b[0] < a[2] - 1e-6 && a[1] < b[3] - 1e-6 && b[1] < a[3] - 1e-6;
const tables = HIGH_TABLES.map(([x, z]): Rect => [x - .4, z - .4, x + .4, z + .4]);
const solid = [MACHINE, ...columnRects, ...STANDS.map(s => s.rect), ...ACTIVITIES, ...BUFFETS, ...tables, PHOTOCALL];

test('superficie y columnas del plano oficial', () => {
  expect(Math.abs(HALL.w * HALL.d - 577.44)).toBeLessThan(1);
  expect(COLUMNS).toHaveLength(12);
});
test('todo cabe en la sala y nada se solapa', () => {
  for (const [x0, z0, x1, z1] of [...solid, CATERING]) {
    expect(Math.max(-x0, x1)).toBeLessThanOrEqual(HALL.w / 2);
    expect(Math.max(-z0, z1)).toBeLessThanOrEqual(HALL.d / 2);
  }
  solid.forEach((a, i) => solid.slice(i + 1).forEach(b => expect(hit(a, b), `${a} / ${b}`).toBe(false)));
});
test('flujo entrada → auditorio libre', () => {
  const route: Rect[] = [[-8.5, 7, 0, 10], [-8.5, -9.5, -5, 10], [-8.5, -9.5, 0, -7]];
  for (const r of route) expect(solid.some(s => hit(r, s))).toBe(false);
});
