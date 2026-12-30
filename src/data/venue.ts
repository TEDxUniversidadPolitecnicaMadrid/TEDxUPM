// Hall de la ETSII (recinto 23, 577,44 m²) y montaje, en metros. Origen en el centro: x a la derecha, z hacia la entrada, −z hacia el auditorio.
// Fuentes: Plano_Hall+Salón-actos.pdf y Plano 1 de «Montaje Sala de la Máquina» (11/12/2026). Error aproximado ±0,3 m; las alturas no salen en planta.
export type Rect = [x0: number, z0: number, x1: number, z1: number];
const at = (x: number, z: number, w: number, d: number): Rect => [x - w / 2, z - d / 2, x + w / 2, z + d / 2];

export const HALL = { w: 28, d: 20.6 };
const CX = [-9.5, -4.4, 4.4, 9.5], CZ = [-6.2, -2.05, 2.05, 6.2], COL = .6;
// 12 columnas: las dos filas centrales solo tienen las de fuera (junto a la máquina no hay).
export const COLUMNS = CZ.flatMap((z, i) => CX.filter((_, j) => i % 3 === 0 || j % 3 === 0).map((x): [number, number] => [x, z]));
export const columnRects = COLUMNS.map(([x, z]) => at(x, z, COL, COL));
export const MACHINE = at(0, 0, 8, 4.2);
// Vanos de los muros: vestíbulo de entrada (02), vestíbulo del auditorio (98), pasillo (74) y puerta lateral izquierda.
export const DOORS = { entrance: [-3, 2.5], auditorium: [-3.85, 3.85], corridor: [-13.2, -11.5], side: [8, 9.7] } as const;

// Partner 1 y 2 miran a la entrada; 3 y 4, al auditorio. Pared trasera contra la máquina.
export const STANDS = ([[-2, 1], [2, 1], [-2, -1], [2, -1]] as const).map(([x, side]) => ({ x, side, rect: at(x, side * 4.1, 3.5, 4) }));
// Clubes, simuladores y robótica: franja entre la pared izquierda y la primera fila de columnas.
export const ACTIVITIES: Rect[] = [[-13.6, -7.8, -10.1, -3.3], [-13.6, -3.3, -10.1, 1.2], [-13.6, 1.2, -10.1, 6.2]];
export const CATERING: Rect = [5.5, -8.3, 14, 10.3];
export const BUFFETS = [-4.1, -.1, 3.9].map(z => at(13.2, z, .8, 2.85));
export const HIGH_TABLES = [-4.1, 0, 4.1].flatMap(z => [7.3, 11.2].map((x): [number, number] => [x, z]));
export const PHOTOCALL: Rect = [7.5, 7, 13.5, 10];
