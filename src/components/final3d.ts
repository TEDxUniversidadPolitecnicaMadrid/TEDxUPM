// Escenas 3D de la web final. Se carga solo en el navegador (import dinámico), nunca en el prerender.
// Reglas comunes (decisión del equipo): negro y grises con el rojo solo en la X; un único movimiento de cámara
// (deriva lenta de izquierda a derecha ligada al scroll); nada se mueve solo: si no haces scroll, todo queda quieto.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import artwork from '../assets/wordmark.json';
import { columnRects, COLUMNS, DOORS, HALL, MACHINE, type Rect } from '../data/venue';
import { buildMachine } from './maquina3d';
import { across, bake, bent, cyl, glass, group, light, mesh, pause, picture, pipe, plain, rbox, prepare, RED, slab, small, surface, turned, type V3 } from './materials3d';
import { makePalacio } from './palacio3d';
import { setup, type Signs } from './props3d';

export type { Signs };
export { warm } from './materials3d';

export type Explorable = 'hall' | 'aud';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => t * t * (3 - 2 * t);
const range = (p: number, a: number, b: number) => ease(clamp01((p - a) / (b - a)));

const mat = (color: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...o });
function box(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z); o.castShadow = o.receiveShadow = true;
  return o;
}
// La X de la identidad: mismos vértices que el SVG de la coming soon.
const X_PTS: [number, number][] = [[4, 4], [32, 4], [50, 34], [68, 4], [96, 4], [66, 50], [96, 96], [68, 96], [50, 66], [32, 96], [4, 96], [34, 50]];
function shapeOf(pts: [number, number][]) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(...xy(x, y)) : s.moveTo(...xy(x, y))));
  return s;
}
const xy = (x: number, y: number): [number, number] => [(x - 50) / 100, (50 - y) / 100];

function renderer(canvas: HTMLCanvasElement) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: !small() });
  r.setPixelRatio(Math.min(devicePixelRatio, small() ? 1.25 : 1.75));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = !small();
  return r;
}
// Escenas quietas: las sombras se calculan una sola vez.
function freeze(r: THREE.WebGLRenderer) { r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true; }
// Un solo lenguaje de cámara para todos los renders.
function drift(cam: THREE.PerspectiveCamera, target: THREE.Vector3, r: number, h: number, p: number, a0 = -.3, a1 = .3) {
  const a = a0 + (a1 - a0) * ease(p);
  cam.position.set(target.x + Math.sin(a) * r, h, target.z + Math.cos(a) * r); cam.lookAt(target);
}
function fit(r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, canvas: HTMLCanvasElement, fov: number) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  r.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? fov * 1.3 : fov; cam.updateProjectionMatrix();
}

/* ── Sala de la Máquina con la X que se convierte en la máquina (escultura fija: no se anima) ── */
type Hall = { scene: THREE.Scene; morph: (p: number) => void; bounds: Bounds; start: [THREE.Vector3, THREE.Vector3] };
// ground: altura del suelo según z (gradas del salón).
type Bounds = { x: number; z: number; zMin?: number; blocks: Rect[]; ground?: (z: number) => number };

// Muro a lo largo de x con vanos: tramos llenos entre huecos y, si el muro es más alto que la puerta, dintel encima.
function openWall(len: number, h: number, gaps: (readonly [number, number])[], door: number, m: THREE.Material, t = .3) {
  const g = new THREE.Group(); let from = -len / 2;
  for (const [a, b] of gaps) { g.add(slab(a - from, h, t, m, (from + a) / 2, h / 2, 0)); if (h > door) g.add(slab(b - a, h - door, t, m, (a + b) / 2, (h + door) / 2, 0)); from = b; }
  g.add(slab(len / 2 - from, h, t, m, (from + len / 2) / 2, h / 2, 0));
  return g;
}
// Letras rojas del logotipo real extruidas («TED» o «TEDx»), centradas.
function letters(withX: boolean) {
  const paths = artwork.letters.filter(l => l.red).slice(0, withX ? 4 : 3).map((l, i) => `<path d="${l.d}"${i === 3 ? ' transform="translate(132.75 -9.1) scale(.58)"' : ''}/>`).join('');
  const shapes = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg">${paths}</svg>`).paths.flatMap(pa => SVGLoader.createShapes(pa));
  const g = new THREE.ExtrudeGeometry(shapes, { depth: withX ? 14 : 30, bevelThickness: 1.6, bevelSize: 1, bevelSegments: 3, curveSegments: 10 }); g.scale(1, -1, 1); g.center();
  // El SVG tiene la Y hacia abajo: al voltearla, los triángulos quedan del revés. Se les invierte el giro.
  for (const a of [g.attributes.position, g.attributes.uv]) for (let i = 0; i < a.count; i += 3) for (let c = 0; c < a.itemSize; c++) { const v = a.getComponent(i + 1, c); a.setComponent(i + 1, c, a.getComponent(i + 2, c)); a.setComponent(i + 2, c, v); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: RED, emissive: RED, emissiveIntensity: .12, roughness: .28 }));
  m.castShadow = true; return m;
}
// Rótulo de texto sobre un plano, visto desde +z.
function sign(lines: string[], w: number, h: number, align: CanvasTextAlign = 'center') {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * h / w); const c = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const draw = () => {
    c.clearRect(0, 0, cv.width, cv.height); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.textAlign = align;
    let px = cv.height / lines.length * .75; c.font = `600 ${px}px Inter, Arial, sans-serif`;
    px *= Math.min(1, 980 / Math.max(...lines.map(l => c.measureText(l).width))); c.font = `600 ${px}px Inter, Arial, sans-serif`;
    lines.forEach((l, i) => c.fillText(l, align === 'left' ? 8 : 512, cv.height / 2 + (i - (lines.length - 1) / 2) * px * 1.2)); tex.needsUpdate = true;
  };
  draw(); document.fonts.ready.then(draw);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
}

function makeHall(event?: { signs: Signs; name: [string, string] }): Hall {
  const { w: W, d: L } = HALL, FLOOR1 = 5.5, TOP = 10.5, iw = 19, il = 12.4, gx = (W - iw) / 2, gz = (L - il) / 2; // iw × il: hueco central, entre columnas
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0); scene.fog = new THREE.Fog(0, 16, 46);
  // La portada es la misma sala en volúmenes lisos y oscuros, para que mande la X; el recorrido (`event`) lleva los materiales reales.
  const skin = (kind: Parameters<typeof surface>[0], color: number, grey: number, o: THREE.MeshStandardMaterialParameters = {}) => event ? surface(kind, color, o) : new THREE.MeshStandardMaterial({ color: grey, roughness: 1, side: THREE.DoubleSide });
  const tiles = skin('tiles', 0xb5745a, 0x3c3c3c, { roughness: .38 }), granite = skin('granite', 0x8b8e90, 0x5a5a5a, { roughness: .55 }), cream = skin('plaster', 0xe6dcc6, 0x8c8c8c), ochre = skin('plaster', 0xd8c69c, 0x626262), stone = skin('granite', 0xcfc4b0, 0x8c8c8c, { roughness: .7 });
  const steel = plain(0x3c4643, { roughness: .45, metalness: .6 }), wood = skin('wood', 0x8a5a34, 0, { roughness: .45 }), brass = plain(0xb49a5e, { roughness: .3, metalness: .9 }), black = plain(0x141414, { roughness: .5 }), pane = glass(), tube = light(event ? 2.2 : .1), sky = light(event ? 1.7 : .55);
  const A = new THREE.Group(), add = (...o: THREE.Object3D[]) => A.add(...o);
  add(slab(W, .1, L, tiles, 0, -.05, 0));

  // Muros con los vanos del plano, zócalo de granito de 1,7 m, moldura y rodapié.
  const walls: [number, (readonly [number, number])[], number, number, number, number][] = [[W, [DOORS.corridor, DOORS.auditorium], 3.4, 0, -L / 2 - .15, 0], [W, [[-DOORS.entrance[1], -DOORS.entrance[0]]], 3.4, 0, L / 2 + .15, Math.PI], [L, [[-DOORS.side[1], -DOORS.side[0]]], 2.6, -W / 2 - .15, 0, Math.PI / 2], [L, [], 0, W / 2 + .15, 0, -Math.PI / 2]];
  for (const [len, gaps, door, x, z, ry] of walls) {
    const g = group(x, 0, z, ry, openWall(len, TOP + 1.4, gaps, door, ochre)), low = openWall(len, 1.7, gaps, door, granite, .36), cap = openWall(len, .07, gaps, door, stone, .42), foot = openWall(len, .16, gaps, door, granite, .42); cap.position.y = 1.7; g.add(low, cap, foot);
    for (const [a, b] of gaps) g.add(rbox(.16, door, .46, stone, a, door / 2, 0), rbox(.16, door, .46, stone, b, door / 2, 0), rbox(b - a + .5, .2, .48, stone, (a + b) / 2, door + .08, 0));
    add(g);
  }
  // Puerta de madera de dos hojas con cuarterones, cristal y tirador, mirando a +z.
  const doorSet = (w: number, h: number) => { const g = group(0, 0, 0, 0, rbox(w + .24, h + .12, .1, wood, 0, h / 2 + .06, 0)); for (const q of [-1, 1]) { const x = q * w / 4, l = w / 2 - .02; g.add(rbox(l, h - .04, .07, wood, x, h / 2, .05, .01), rbox(l - .2, h * .3, .03, wood, x, h * .22, .09, .012), slab(l - .24, h * .42, .012, black, x, h * .66, .087), rbox(l - .2, .03, .03, wood, x, h * .66, .095), rbox(.03, h * .42, .03, wood, x, h * .66, .095), pipe([q * .07, h * .42, .13], [q * .07, h * .54, .13], .012, brass)); } return g; };
  const place = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; add(o); };
  for (const z of [-6.2, 2.05]) place(doorSet(1.6, 2.5), W / 2 - .05, 0, z, -Math.PI / 2);
  place(doorSet(1.6, 2.5), -W / 2 - .2, 0, (DOORS.side[0] + DOORS.side[1]) / 2, Math.PI / 2);
  for (const x of [-7.3, 0, 7.3]) place(doorSet(1.7, 2.4), x, FLOOR1 + .2, -L / 2 + .06);
  for (const s of [-1, 1]) for (const z of [-4.1, 4.1]) place(doorSet(1.5, 2.4), s * (W / 2 - .06), FLOOR1 + .2, z, -s * Math.PI / 2);
  // Estancias detrás de los vanos: vestíbulos y pasillo, para que las puertas no den al vacío.
  for (const [a, b, s, d] of [[-5, 5, -1, 2.6], [DOORS.corridor[0] - .3, DOORS.corridor[1] + .3, -1, 5], [-3.4, 3, 1, 5.5]] as [number, number, number, number][]) {
    const x = (a + b) / 2, z0 = s * (L / 2 + .3), z1 = z0 + s * d, z = (z0 + z1) / 2, w = b - a; add(slab(w, .1, d + .7, tiles, x, -.05, z - s * .2), slab(w, .1, d, cream, x, 3.7, z), slab(w, 3.7, .1, ochre, x, 1.85, z1), slab(w, 1.7, .14, granite, x, .85, z1), slab(.1, 3.7, d, ochre, a, 1.85, z), slab(.1, 3.7, d, ochre, b, 1.85, z), slab(Math.min(1.4, w * .5), .03, .14, tube, x, 3.62, z)); if (w > 4) place(doorSet(1.8, 2.5), x, 0, z1 - s * .1, s > 0 ? Math.PI : 0);
  }
  for (const x of [-2.1, 2.1]) add(rbox(.6, 3.4, .6, granite, x, 1.7, -L / 2 - .1)); // los dos pilares del paso al auditorio
  add(rbox(9.6, .13, .6, stone, 0, .065, -L / 2 + .45));

  // Galería: forjado con vigas y casetones, cornisa en tres molduras, pretil con remate y pasamanos.
  for (const [y, top] of [[FLOOR1, false], [TOP, true]] as [number, boolean][]) {
    for (const s of [-1, 1]) {
      add(slab(gx, .3, L, cream, s * (W / 2 - gx / 2), y + .05, 0), slab(iw, .3, gz, cream, 0, y + .05, s * (L / 2 - gz / 2)));
      for (const [len, along, edge] of [[il, true, iw / 2], [iw, false, il / 2]] as [number, boolean, number][]) {
        const strip = (h: number, t: number, yy: number, m: THREE.Material, off = 0) => { const e = s * (edge + off), l = len + 2 * (off < 0 ? off : 0) + (along ? 0 : t); add(along ? rbox(t, h, l, m, e, yy, 0, .012) : rbox(l, h, t, m, 0, yy, e, .012)); };
        strip(.85, .34, y - .22, cream); strip(.1, .46, y + .24, stone); strip(.06, .54, y + .31, cream); strip(.05, .42, y - .56, stone);
        if (!top) { strip(.86, .2, y + .75, cream); strip(.09, .32, y + 1.2, stone); }
        const rail = y + (top ? 1.3 : 1.42); add(along ? pipe([s * edge, rail, -il / 2], [s * edge, rail, il / 2], .025, steel) : pipe([-iw / 2, rail, s * edge], [iw / 2, rail, s * edge], .025, steel));
        const n = Math.round(len / 1.5); for (let i = 0; i <= n; i++) { const q = -len / 2 + len * i / n, y0 = y + (top ? .3 : 1.2); add(along ? pipe([s * edge, y0, q], [s * edge, rail, q], .016, steel, 8) : pipe([q, y0, s * edge], [q, rail, s * edge], .016, steel, 8)); }
        if (top) add(along ? slab(.012, .85, len, pane, s * edge, y + .8, 0) : slab(len, .85, .012, pane, 0, y + .8, s * edge));
      }
      // Vigas entre columnas y muro, y fluorescentes en el techo de la galería.
      for (const z of [-6.2, -2.05, 2.05, 6.2]) add(rbox(gx, .42, .34, cream, s * (W / 2 - gx / 2), y - .26, z)); for (const x of [-9.5, -4.4, 4.4, 9.5]) add(rbox(.34, .42, gz, cream, x, y - .26, s * (L / 2 - gz / 2)));
      for (const z of [-8.2, -4.1, 0, 4.1, 8.2]) add(rbox(.2, .05, 1.6, steel, s * (W / 2 - gx / 2), y - .14, z), slab(.12, .02, 1.5, tube, s * (W / 2 - gx / 2), y - .172, z)); for (const x of [-7, 0, 7]) add(rbox(1.6, .05, .2, steel, x, y - .14, s * (L / 2 - gz / 2)), slab(1.5, .02, .12, tube, x, y - .172, s * (L / 2 - gz / 2)));
    }
  }
  // Columnas: basa y fuste de granito abajo, capitel, y pilastra clara arriba.
  for (const [x, z] of COLUMNS) add(rbox(.74, .3, .74, granite, x, .15, z, .02), rbox(.6, FLOOR1 - .9, .6, granite, x, .3 + (FLOOR1 - .9) / 2, z, .025), rbox(.7, .1, .7, stone, x, FLOOR1 - .62, z), rbox(.52, TOP - FLOOR1 - 1, .52, stone, x, (FLOOR1 + TOP) / 2 - .1, z, .02), rbox(.64, .28, .64, stone, x, FLOOR1 + .5, z), rbox(.62, .12, .62, stone, x, TOP - .72, z));

  // Mural, tablones, reloj, radiadores y extintores.
  const mural = picture(7, 1.75, (c, w, h) => { c.fillStyle = '#4b443b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = (i * 137) % w, y = (i * 71) % h, g = 60 + (i * 53) % 120; c.strokeStyle = `rgba(${g},${g * .96},${g * .88},.75)`; c.lineWidth = 6 + i % 14; c.beginPath(); c.moveTo(x - 90, y); c.bezierCurveTo(x - 20, y - 70 - i % 50, x + 40, y + 80, x + 120, y - 20 + i % 40); c.stroke(); c.strokeStyle = 'rgba(15,14,12,.6)'; c.lineWidth = 3; c.stroke(); } }); mural.position.set(0, 4.6, -L / 2 + .09); add(rbox(7.2, 1.95, .1, wood, 0, 4.6, -L / 2 + .03), mural);
  const face = picture(.46, .46, (c, w) => { c.fillStyle = '#f2f0ea'; c.fillRect(0, 0, w, w); c.translate(w / 2, w / 2); c.fillStyle = '#111'; for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.fillRect(-9, -w * .45, 18, 80); } c.fillRect(-14, -w * .3, 28, w * .33); c.rotate(2); c.fillRect(-9, -w * .4, 18, w * .43); }); face.geometry = new THREE.CircleGeometry(.23, 40); face.position.set(-6.4, 3.4, -L / 2 + .09); add(cyl(.27, .27, .08, wood, -6.4, 3.4, -L / 2 + .04, 40).rotateX(Math.PI / 2), face);
  for (const [x, w] of [[-8.6, 1.8], [6.2, 2.2], [9.6, 1.8]]) { const b = picture(w, 1, (c, q, h) => { c.fillStyle = '#8f8a7d'; c.fillRect(0, 0, q, h); for (let i = 0; i < 9; i++) { c.fillStyle = i % 4 === 2 ? '#d8d5cf' : '#f3f1ec'; const X = q * (.05 + (i % 5) * .19), Y = h * (i < 5 ? .08 : .54); c.fillRect(X, Y, q * .14, h * .37); c.fillStyle = '#77736b'; for (let j = 0; j < 7; j++) c.fillRect(X + 10, Y + 14 + j * h * .045, q * (.06 + (j * i % 5) * .012), 4); } }); b.position.set(x, 2.45, -L / 2 + .075); add(rbox(w + .1, 1.1, .06, wood, x, 2.45, -L / 2 + .04), b); }
  for (const z of [-3.6, 6.8]) for (let i = 0; i < 14; i++) add(rbox(.12, .72, .05, cream, W / 2 - .16, .5, z + i * .06, .02));
  const red = new THREE.MeshStandardMaterial({ color: RED, roughness: .3 }); for (const [x, z, ry] of [[-W / 2 + .3, 7.4, 0], [W / 2 - .3, .6, 0]]) add(group(x, .9, z, ry, turned([[0, 0], [.075, 0], [.08, .03], [.08, .42], [.05, .5], [.02, .52], [0, .52]], red, 0, 0, 0), cyl(.02, .02, .07, black, 0, .54, 0), bent([[0, .55, 0], [.1, .5, 0], [.1, .15, 0]], .012, black)));

  // Bóveda rebajada: cercha de celosía en cada eje de columnas, correas, lucernario central acristalado y lunetos laterales.
  const R = iw / 2 + .25, RISE = 4.2, Y0 = TOP + 1.2, P = (a: number, q: number, z: number): V3 => [Math.cos(a) * q, Y0 + Math.sin(a) * q * RISE / R, z], ZL = L - .1;
  const shell = (a: number, len: number, m: THREE.Material, q = R + .12) => { const o = mesh(new THREE.CylinderGeometry(q, q, ZL, 40, 1, true, Math.PI / 2 + a, len).rotateX(Math.PI / 2), m); o.scale.y = RISE / R; o.position.y = Y0; add(o); };
  const plaster = skin('plaster', 0xe2dccb, 0x626262, { side: THREE.DoubleSide }), skyIn = sky; skyIn.side = THREE.DoubleSide; shell(0, .85, plaster); shell(.85, Math.PI - 1.7, skyIn); shell(Math.PI - .85, .85, plaster);
  for (const z of [-L / 2 + .3, -6.2, -2.05, 2.05, 6.2, L / 2 - .3]) { const N = 28; for (let i = 0; i < N; i++) { const a = Math.PI * i / N, b = Math.PI * (i + 1) / N; add(pipe(P(a, R, z), P(b, R, z), .05, steel, 8), pipe(P(a, R - .5, z), P(b, R - .5, z), .05, steel, 8), pipe(P(a, i % 2 ? R : R - .5, z), P(b, i % 2 ? R - .5 : R, z), .022, steel, 6)); } if (Math.abs(z) < 9) for (const s of [-1, 1]) add(rbox(.24, 1.5, .24, steel, s * (iw / 2), TOP + .95, z, .02), pipe([s * iw / 2, TOP + .5, z], P(s > 0 ? .35 : Math.PI - .35, R - .5, z), .04, steel)); }
  for (let i = 0; i <= 12; i++) { const a = .85 + (Math.PI - 1.7) * i / 12; add(pipe(P(a, R + .02, -ZL / 2), P(a, R + .02, ZL / 2), i % 12 ? .025 : .07, steel, 6)); } for (let i = 1; i < 30; i++) { const z = -ZL / 2 + ZL * i / 30; for (let j = 0; j < 10; j++) add(pipe(P(.85 + (Math.PI - 1.7) * j / 10, R + .03, z), P(.85 + (Math.PI - 1.7) * (j + 1) / 10, R + .03, z), .014, steel, 5)); }
  for (const s of [-1, 1]) { const end = mesh(new THREE.CircleGeometry(R + .1, 40, 0, Math.PI), plaster, 0, Y0, s * L / 2); end.scale.y = RISE / R; add(end, slab((W - iw) / 2, .15, L, cream, s * (W / 2 + iw / 2) / 2, Y0 + 1.1, 0)); for (const z of [-4.12, 0, 4.12]) { add(mesh(new THREE.TorusGeometry(1.7, .07, 8, 28, Math.PI).rotateY(Math.PI / 2), steel, s * (iw / 2 + .1), TOP + .5, z), mesh(new THREE.CircleGeometry(1.68, 28, 0, Math.PI).rotateY(Math.PI / 2), pane, s * (iw / 2 + .1), TOP + .5, z)); } }
  for (const x of [-3.5, 3.5]) for (const z of [-3, 3]) add(pipe([x, 12.6, z], [x, 15.2, z], .012, black, 6), turned([[.05, .3], [.09, .25], [.28, 0], [.26, 0], [.07, .24]], steel, x, 12.3, z), turned([[0, 0], [.1, .02], [.12, .1], [0, .2]], tube, x, 12.32, z));

  if (!event) { // sin carpintería, barandillas, cristales ni carteles
    const drop = new Set<THREE.Material>([steel, wood, brass, black, pane, tube, red]), out: THREE.Object3D[] = [];
    A.traverse(o => { if (o instanceof THREE.Mesh && (drop.has(o.material) || o.material.map)) out.push(o); }); out.forEach(o => o.removeFromParent());
  }
  scene.add(bake(A));
  const blocks: Rect[] = [MACHINE, ...columnRects, ...(event ? setup(scene, event.signs, event.name, letters) : [])];
  // El sol entra por el lucernario; el resto de la luz indirecta la pone la propia sala (`selfLight`).
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8681, event ? .3 : .28));
  const sun = new THREE.DirectionalLight(0xffffff, event ? 1.5 : 1.05); sun.position.set(4, 13.6, 3); sun.target.position.set(0, 0, 0); sun.castShadow = true; sun.shadow.mapSize.set(small() ? 1024 : 4096, small() ? 1024 : 4096); sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, near: 2.6 }); scene.add(sun);
  if (event) for (const [x, y, z, v] of [[-11.7, 4.6, -4, 9], [-11.7, 4.6, 3, 9], [11.7, 4.6, -4, 9], [11.7, 4.6, 4, 9], [0, 4.6, 8.3, 9], [0, 4.6, -8.3, 9]]) { const l = new THREE.PointLight(0xffffff, v, 11, 1.6); l.position.set(x, y, z); scene.add(l); }
  else { const glow = new THREE.PointLight(RED, small() ? 20 : 42, 6.5, 1.6); glow.position.set(0, 1.1, 2.8); scene.add(glow); }

  // La máquina (de maquina3d.ts) con la bancada negra; la bancada es común a la X y a la máquina y nunca cambia.
  const MS = .64, { group: M } = buildMachine(0x141414); // bancada de 8 m, como en el plano
  if (event) M.traverse(o => { const m = o instanceof THREE.Mesh && o.material as THREE.MeshStandardMaterial; if (m && m.color.getHex() === RED) { m.color.setHex(0xa3001b); m.metalness = .55; m.roughness = .36; } }); // hierro pintado
  M.scale.setScalar(MS); M.position.x = -MS; scene.add(M); M.updateMatrixWorld(true);
  if (!event) { // de un solo color y siempre en rojo TED: la luz solo lo oscurece, nunca lo vira a naranja
    const top = new THREE.Color(RED), paint = new THREE.MeshStandardMaterial({ color: 0x9c001b, emissive: RED, emissiveIntensity: .2, roughness: 1, toneMapped: false }), foot = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 1 });
    paint.onBeforeCompile = sh => { sh.uniforms.top = { value: top }; sh.fragmentShader = 'uniform vec3 top;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = top * min(1., gl_FragColor.r / top.r);'); };
    M.children.forEach((o, i) => { (o as THREE.Mesh).material = i < 3 ? foot : paint; });
  }
  const base = M.children.slice(0, 3), body = M.children.slice(3);
  
  // La X de pie sobre la bancada, en sus 5 piezas (4 brazos y el rombo central).
  const BASE_TOP = .8 * MS, XS = 4.2;
  const xMat = [RED, 0x9c001b].map(color => new THREE.MeshBasicMaterial({ color, toneMapped: false })); // frente y canto, sin brillos
  const X = new THREE.Group(); X.position.set(0, BASE_TOP + .46 * XS, 0); X.scale.setScalar(XS); scene.add(X);
  const extrude = (pts: [number, number][]) => { const g = new THREE.ExtrudeGeometry(shapeOf(pts), { depth: .12, bevelEnabled: false }); g.translate(0, 0, -.06); return g; };
  const PIECES: [number, number][][] = [[[4, 4], [32, 4], [50, 34], [34, 50]], [[68, 4], [96, 4], [66, 50], [50, 34]], [[66, 50], [96, 96], [68, 96], [50, 66]], [[34, 50], [50, 66], [32, 96], [4, 96]], [[50, 34], [66, 50], [50, 66], [34, 50]]];
  const pieces = PIECES.map(pts => {
    const g = extrude(pts), c = new THREE.Vector3(); g.computeBoundingBox(); g.boundingBox!.getCenter(c); g.translate(-c.x, -c.y, 0);
    const m = new THREE.Mesh(g, xMat); m.position.copy(c); m.userData.home = c.clone(); m.castShadow = true; X.add(m); return m;
  });

  // Despiece continuo: un solo movimiento, sin fases ni saltos. Cada pieza de la máquina sale del brazo de la X
  // que le corresponde y viaja en línea recta hasta su sitio mientras crece; el brazo mengua a la vez, al ritmo de
  // las piezas que le quedan. Tramos cortos y casi en fila (pocas piezas en vuelo a la vez), con curva suave.
  X.updateMatrixWorld(true);
  const armAt = pieces.map(m => M.worldToLocal(X.localToWorld((m.userData.home as THREE.Vector3).clone())));
  const mc = new THREE.Vector3(); new THREE.Box3().setFromObject(M).getCenter(mc); M.worldToLocal(mc);
  const smooth = (t: number) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2); // entrada y salida suaves
  const parts = body.map(o => {
    const pos = o.position.clone(), dx = pos.x - mc.x, dy = pos.y - mc.y;
    const arm = Math.abs(dx) < 1.2 && Math.abs(dy) < 1 ? 4 : dy >= 0 ? (dx < 0 ? 0 : 1) : (dx < 0 ? 3 : 2);
    return { o, pos, scl: o.scale.clone(), arm, from: armAt[arm].clone(), order: 0, t: 0 };
  });
  parts.sort((a, b) => a.pos.y - b.pos.y).forEach((pt, i, all) => { pt.order = i / all.length; });
  const byArm = [0, 1, 2, 3, 4].map(a => parts.filter(pt => pt.arm === a));
  const morph = (p: number) => {
    base.forEach(o => { o.visible = true; });
    for (const pt of parts) {
      const t = smooth(clamp01((p - .02 - pt.order * .72) / .26)); pt.t = t; pt.o.visible = t > .001;
      pt.o.position.lerpVectors(pt.from, pt.pos, t);
      pt.o.scale.copy(pt.scl).multiplyScalar(Math.max(.001, .25 + .75 * t));
    }
    pieces.forEach((m, i) => {
      const left = byArm[i].length ? 1 - byArm[i].reduce((a, pt) => a + pt.t, 0) / byArm[i].length : 1 - smooth(clamp01(p / .7));
      m.visible = left > .01; m.position.copy(m.userData.home as THREE.Vector3); m.scale.setScalar(Math.max(.001, left));
    });
  };
  return { scene, morph, bounds: { x: W / 2 - .6, z: L / 2 - .6, blocks }, start: [new THREE.Vector3(-.25, 1.7, 9.6), new THREE.Vector3(0, 2.1, 0)] };
}

/* ── Salón de actos de la ETSII. Planta: recinto 90 del plano oficial (sala de 17,6 × 15,9 m, fondo de escenario de 6,9 × 2 m,
   tres pasillos de escaleras rectos). Alturas: estimadas. Paredes en paneles lisos y sin sombras de butacas, a propósito:
   el rayado mareaba. Escenario TEDx: alfombra roja redonda, letras TEDx sobre peana, pantalla apagada, fondo negro y
   baño de luz roja. Sin mesa presidencial, atril ni banderas (se retiran para el evento). ── */
function makeAud(name: [string, string]) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020202); scene.fog = new THREE.Fog(0x020202, 20, 44);
  const W = 17.6, D = 15.9, H = 8.6, RW = 6.9, RD = 2, F = -D / 2, sz = -6.9; // RW × RD: fondo del escenario; F: muro delantero; sz: centro del escenario
  // Sin color (como la sala de la máquina y la ETSII): grises; el rojo solo en las letras TEDx y la alfombra.
  const wood = surface('plaster', 0xb7a183, { roughness: .8, bumpScale: .3 }), stageM = surface('fabric', 0x3a3a3c, { roughness: 1 }), dark = surface('wood', 0x7a6248, { roughness: .8 }), boards = across(surface('wood', 0x9a7048, { roughness: .32 })), floorM = surface('carpet', 0x6a6a6c), white = surface('plaster', 0x8d8a84), black = plain(0x121214, { roughness: .45 }), chrome = plain(0xb0b2b5, { roughness: .3, metalness: .95 }), glow = light(1.3), dim = light(1);
  const A = new THREE.Group(), add = (...o: THREE.Object3D[]) => A.add(...o);
  // Muros (el delantero, abierto al fondo del escenario) revestidos de paneles lisos.
  const front = openWall(W, H, [[-RW / 2, RW / 2]], 5.4, dark); front.position.z = F - .15;
  add(slab(W, .1, D, floorM, 0, -.05, 0), front, slab(RW, 5.4, .3, dark, 0, 2.7, F - RD), slab(RW, .2, RD, white, 0, 5.5, F - RD / 2), slab(.3, H, D, dark, -W / 2 - .15, H / 2, 0), slab(.3, H, D, dark, W / 2 + .15, H / 2, 0), slab(W, H, .3, dark, 0, H / 2, D / 2 + .15), slab(W, .1, D, white, 0, H + .05, 0));
  for (const s of [-1, 1]) add(slab(.3, 5.4, RD, dark, s * (RW / 2 + .15), 2.7, F - RD / 2));
  // Paneles lisos de 2,6 m con junta fina: el muro queda en calma, sin rayado.
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) for (const y of [2.15, 6.45]) add(rbox(.06, 4.27, D / 6 - .03, wood, s * (W / 2 - .03), y, F + (i + .5) * D / 6, .01));
  for (const s of [-1, 1]) for (const i of [0, 1]) for (const y of [2.15, 6.45]) add(rbox((W - RW) / 4 - .03, 4.27, .06, stageM, s * (RW / 2 + (i + .5) * (W - RW) / 4), y, F + .03, .01)); add(slab(RW, H - 5.4, .06, stageM, 0, (H + 5.4) / 2, F + .03));
  for (let i = 0; i < 6; i++) for (const y of [2.15, 6.45]) add(rbox(W / 6 - .03, 4.27, .06, wood, -W / 2 + (i + .5) * W / 6, y, D / 2 - .03, .01)); // fondo de la sala
  // Puerta lateral junto al escenario, con barra antipánico
  add(rbox(.1, 2.4, 1.8, dark, -W / 2 + .08, 1.2, -4), ...[-.42, .42].flatMap(z => [rbox(.05, 2.2, .8, wood, -W / 2 + .14, 1.12, -4 + z), pipe([-W / 2 + .21, 1.05, -4 + z - .3], [-W / 2 + .21, 1.05, -4 + z + .3], .018, chrome)]), rbox(.05, .16, .4, glow, -W / 2 + .1, 2.6, -4));
  // Techo: bandas curvas de luz en foseados
  for (let i = 0; i < 6; i++) { const q = 4 + i * 1.9, arc = (t: number, m: THREE.Material, y: number) => { const o = mesh(new THREE.TorusGeometry(q, t, 6, 56, 1.2), m); o.scale.z = .35; o.rotation.set(Math.PI / 2, 0, Math.PI / 2 - .6); o.position.set(0, y, sz); add(o); }; if (sz + q < D / 2 - .1) { arc(.19, white, H - .02); arc(.09, dim, H - .06); } }
  // Cabina de control al fondo, en alto
  add(slab(8, 1.3, .06, black, 0, H - 1.5, D / 2 - .1), rbox(8.3, .12, .16, chrome, 0, H - .8, D / 2 - .08), rbox(8.3, .12, .16, chrome, 0, H - 2.2, D / 2 - .08), ...[-4, -2, 0, 2, 4].map(x => rbox(.08, 1.4, .12, chrome, x, H - 1.5, D / 2 - .08)));
  // Escenario bajo de madera de 12,5 m con el frente curvo; peldaños en el centro y a los lados
  const st = new THREE.Shape(); st.moveTo(-6.25, -F); st.lineTo(-6.25, 5.6); st.quadraticCurveTo(0, 4.2, 6.25, 5.6); st.lineTo(6.25, -F); st.lineTo(RW / 2, -F); st.lineTo(RW / 2, RD - F); st.lineTo(-RW / 2, RD - F); st.lineTo(-RW / 2, -F); st.closePath();
  add(mesh(new THREE.ExtrudeGeometry(st, { depth: .53, bevelThickness: .02, bevelSize: .02, bevelSegments: 2, curveSegments: 40 }).rotateX(-Math.PI / 2), boards));
  const edge: V3[] = Array.from({ length: 21 }, (_, i) => { const t = i / 20, x = -6.25 + 12.5 * t; return [x, .47, -(5.6 * (1 - t) ** 2 + 8.4 * t * (1 - t) + 5.6 * t * t) + .035]; }); add(bent(edge, .012, glow));
  add(rbox(1.4, .28, .5, boards, 0, .14, -4.7)); for (const s of [-1, 1]) add(rbox(.6, .28, 1.3, boards, s * 6.55, .14, -7.2));
  // Pantalla de fondo a lo ancho del escenario, apagada
  add(rbox(6.42, 3.67, .06, black, 0, 3, F - RD + .2), slab(6.3, 3.55, .01, plain(0x08080a, { roughness: .35 }), 0, 3, F - RD + .236));
  // Monitores de retorno en el borde, inclinados hacia el ponente
  for (const s of [-1, 1]) { const m = group(s * 2.3, .2, -4.2, Math.PI + s * .35, rbox(.95, .56, .06, black, 0, .22, 0, .015), rbox(.5, .05, .35, black, 0, -.05, -.05)); m.rotation.order = 'YXZ'; m.rotation.x = -.6; add(m); }
  // Puente de focos sobre el escenario y altavoces
  const TZ = -3.6, TY = H - 1; for (const y of [0, .3]) for (const z of [0, .3]) add(pipe([-7, TY + y, TZ + z], [7, TY + y, TZ + z], .024, chrome)); for (let i = 0; i < 46; i++) { const x = -7 + i * .304; for (const z of [0, .3]) add(pipe([x, TY + (i % 2) * .3, TZ + z], [x + .304, TY + (1 - i % 2) * .3, TZ + z], .009, chrome, 5)); }
  for (const x of [-5.5, -3.7, -1.9, 1.9, 3.7, 5.5]) { const f = group(x, TY - .3, TZ + .05, 0, cyl(.11, .14, .34, black, 0, 0, 0), cyl(.12, .12, .01, glow, 0, -.17, 0), mesh(new THREE.TorusGeometry(.17, .012, 6, 16, Math.PI), black, 0, .02, 0)); f.rotation.x = .75; add(f); } for (const x of [-6, 6]) add(pipe([x, TY + .3, TZ + .15], [x, H, TZ + .15], .012, black));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const b = rbox(.5, .28, .36, black, s * 7.6, 5.6 - i * .29, F + .6 - i * i * .012, .02); b.rotation.x = i * .05; add(b); }
  // Montaje TEDx: alfombra roja redonda y las letras de escenario (logotipo real extruido) con el nombre en blanco
  const carpet = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, .03, 72), surface('carpet', 0xd00024, { roughness: 1, bumpScale: 2 }, true)); (carpet.material as THREE.MeshStandardMaterial).map!.repeat.set(1, 1); carpet.position.set(0, .57, sz); carpet.receiveShadow = true; scene.add(carpet);
  const tedx = letters(true); tedx.scale.setScalar(.0115); tedx.position.set(-4.4, 1.72, F + .95); add(rbox(3.7, .6, .7, black, -4.4, .86, F + .95)); scene.add(tedx);
  const label = sign(name, 3, .75, 'left'); label.scale.setScalar(.72); label.position.set(-4.75, .86, F + 1.31); scene.add(label);
  // Gradas rectas: dos bloques de butacas (instanciadas) entre los tres pasillos de escaleras (izquierda, centro y derecha)
  const rows = 11, half = 12, Z0 = -2.6, PITCH = (D / 2 - Z0) / rows, RISE = .34;
  // Butaca: asiento y respaldo tapizados y curvos, carcasa trasera de madera, brazos de madera y pie de acero.
  const pad = surface('fabric', 0x6e3038, { roughness: .95 }), curve = (o: THREE.Mesh, k: number) => { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - k * p.getX(i) ** 2); o.geometry.computeVertexNormals(); return o; };
  const backrest = curve(rbox(.5, .62, .1, pad, 0, .4, .24, .045), .5), panel = curve(rbox(.51, .66, .025, wood, 0, .38, .3, .01), .5); backrest.rotation.x = panel.rotation.x = .12;
  const chair = bake(group(0, 0, 0, 0, rbox(.5, .13, .46, pad, 0, .02, 0, .055), backrest, panel, ...[-.285, .285].flatMap(x => [rbox(.055, .035, .4, wood, x, .22, .02, .015), rbox(.03, .4, .08, black, x, .02, .08, .01), rbox(.05, .02, .3, black, x, -.4, .08), rbox(.035, .24, .05, black, x, -.28, .08, .01)])));
  const seats = chair.children.map(c => { const q = c as THREE.Mesh, im = new THREE.InstancedMesh(q.geometry, q.material as THREE.Material, rows * half * 2); im.castShadow = im.receiveShadow = true; scene.add(im); return im; }), o = new THREE.Object3D(); let k = 0;
  for (let r = 0; r < rows; r++) {
    const z = Z0 + (r + .5) * PITCH, y = r * RISE;
    if (r) add(slab(W, y, PITCH, floorM, 0, y / 2, z));
    // Peldaño intermedio en los pasillos, con mamperlán y luz de cortesía
    if (r < rows - 1) for (const x of [-8.3, 0, 8.3]) add(slab(.86, RISE / 2, PITCH / 2, floorM, x, y + RISE / 4, z + PITCH / 4), rbox(.86, .02, .04, chrome, x, y + RISE / 2, z + .01, .005), slab(.6, .012, .01, dim, x, y + RISE / 2 - .04, z - .006), rbox(.86, .02, .04, chrome, x, y + RISE, z + PITCH / 2 + .01, .005));
    for (const s of [-1, 1]) for (let i = 0; i < half; i++) { o.position.set(s * (.85 + i * .6), y + .42, z + .02); o.updateMatrix(); seats.forEach(m => m.setMatrixAt(k, o.matrix)); k++; }
  }
  scene.add(bake(A));
  // Luz cálida de sala + foco sobre la alfombra
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9a9a, .7));
  for (const [x, z] of [[-5, 4], [5, 4], [-5, -2], [5, -2]]) { const l = new THREE.PointLight(0xffffff, 13, 14, 1.7); l.position.set(x, H - .8, z); scene.add(l); } // luz de sala
  const fill = new THREE.DirectionalLight(0xffffff, .3); fill.position.set(0, 8.3, 3); scene.add(fill); // sin sombra: la de cada fila de butacas rayaba la sala
  const spot = new THREE.SpotLight(0xffffff, 210, 30, .4, .6, 2); spot.position.set(0, H - 1.4, sz + 3.4); spot.castShadow = true; spot.shadow.bias = -.0004; spot.target = carpet; scene.add(spot);
  const back = new THREE.PointLight(RED, 7, 9, 2); back.position.set(-4.4, 2, F + .3); scene.add(back);
  for (const s of [-1, 1]) { const l = new THREE.PointLight(RED, 16, 8, 1.8); l.position.set(s * 6.9, .5, F + .7); scene.add(l); } // baño rojo en los laterales del escenario
  // Se camina por los pasillos y por delante del escenario, a la altura de cada grada.
  const ground = (z: number) => Math.min(rows - 1, Math.max(0, (z - Z0) / PITCH)) * RISE;
  const bounds: Bounds = { x: W / 2 - .3, z: D / 2 - .4, zMin: -3.8, blocks: [[-7.9, Z0, -.45, D / 2], [.45, Z0, 7.9, D / 2]], ground };
  return { scene, target: new THREE.Vector3(0, 1.7, sz), bounds, start: [new THREE.Vector3(0, ground(7) + 1.65, 7), new THREE.Vector3(0, 1.8, sz)] as [THREE.Vector3, THREE.Vector3] };
}

/** Espera a un momento tranquilo para construir una sala: sin scroll, o cuando ya está cerca. En móvil, solo si está cerca (memoria). */
export function calm(el: Element) {
  return new Promise<void>(done => {
    let y = scrollY, quiet = 0;
    const id = setInterval(() => {
      quiet = scrollY === y ? quiet + 1 : 0; y = scrollY;
      if (!el.isConnected || el.getBoundingClientRect().top < innerHeight * 1.5 || (quiet > 3 && !small() && !document.querySelector('dialog[open]'))) { clearInterval(id); done(); }
    }, 150);
  });
}

/* ── Montajes ── */
const progressOf = (el: HTMLElement) => { const b = el.getBoundingClientRect(); return clamp01(-b.top / (b.height - innerHeight)); };
const inViewOf = (el: HTMLElement) => { const b = el.getBoundingClientRect(); return clamp01((innerHeight - b.top) / (innerHeight + b.height)); };

// Bucle que solo dibuja mientras el elemento está en pantalla.
function loop(el: Element, frame: (dt: number) => void) {
  let last = 0, id = 0;
  const tick = (now: number) => { const dt = Math.min((now - last) / 1000, .1); last = now; if (!document.querySelector('dialog[open]')) frame(dt); // con el recorrido abierto, la página de detrás no gasta
    id = requestAnimationFrame(tick); };
  const io = new IntersectionObserver(e => { cancelAnimationFrame(id); if (e[e.length - 1].isIntersecting) id = requestAnimationFrame(tick); }); io.observe(el);
  return () => { cancelAnimationFrame(id); io.disconnect(); };
}

// Portada: sala fijada mientras se hace scroll; la X se transforma (0–72 %) y el plano final se queda quieto un tramo.
export async function mountHero(canvas: HTMLCanvasElement, section: HTMLElement, onStep: (step: 0 | 1 | -1) => void) {
  const r = renderer(canvas), cam = new THREE.PerspectiveCamera(50, 1, .1, 120); await pause();
  const hall = makeHall(), target = new THREE.Vector3(0, 2.4, 0);
  // En vertical la máquina no cabe a lo ancho: el campo de visión se abre a medida que se monta (alejar la cámara
  // la sacaría de la sala, detrás de la pared) y el encuadre sube un poco para dejar el texto debajo.
  let tall = false, fov = 50;
  await pause();
  let ready = false, dirty = true; const redraw = () => { dirty = true; };
  freeze(r); prepare(r, hall.scene, cam, [0, 5, 6], .3).then(() => { ready = dirty = true; }, () => {}); document.fonts.ready.then(redraw);
  const resize = () => {
    fit(r, cam, canvas, 50); fov = cam.fov; tall = canvas.clientHeight > canvas.clientWidth;
    cam.setViewOffset(canvas.clientWidth, canvas.clientHeight, 0, canvas.clientHeight * .1, canvas.clientWidth, canvas.clientHeight);
    dirty = true;
  };
  addEventListener('resize', resize); resize();
  let shown = -1, drawn = -1, lastStep = 9;
  const stop = loop(section, dt => {
    const goal = still() ? 1 : progressOf(section);
    shown = shown < 0 ? goal : shown + (goal - shown) * (1 - Math.exp(-dt * 7)); // scroll suavizado: no avanza a saltos
    if (Math.abs(goal - shown) < .0005) shown = goal;
    const p = shown, c = range(p, 0, .78);
    // El texto va aparte del dibujo: cambia aunque el 3D aún se esté preparando.
    // Sin tramo vacío: el texto de la sala sustituye al de la portada mientras la máquina se monta.
    // Con «reducir movimiento» la máquina sale ya montada, pero el texto sigue al scroll: si no, la portada abriría sin título.
    const step = (still() ? progressOf(section) : p) < .4 ? 0 : 1; if (step !== lastStep) { lastStep = step; onStep(step); }
    if (!ready || (p === drawn && !dirty)) return; // nada ha cambiado: no se gasta GPU
    drawn = p; dirty = false;
    drift(cam, target, 9.9 - .3 * c, 2.2 + 1.2 * c, p, -.05, .34); // sin salir de los 20,6 m de fondo de la sala
    if (tall) { cam.fov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * (1 + .5 * c)) * 180 / Math.PI; cam.updateProjectionMatrix(); }
    hall.morph(clamp01(p / .72));
    r.render(hall.scene, cam);
  });
  return () => { stop(); removeEventListener('resize', resize); r.dispose(); };
}

// La ETSII a media anchura: misma deriva, según cuánto se ve la ventana.
export async function mountWindow(canvas: HTMLCanvasElement) {
  const r = renderer(canvas), cam = new THREE.PerspectiveCamera(32, 1, .1, 1500), w = await makePalacio(r, !small());
  let ready = false, dirty = true, drawn = -1;
  freeze(r); prepare(r, w.scene, cam, undefined, 1.3).then(() => { ready = dirty = true; }, () => {});
  const resize = () => { fit(r, cam, canvas, 32); dirty = true; }; addEventListener('resize', resize); resize();
  const stop = loop(canvas, () => { const p = still() ? .5 : inViewOf(canvas); if (!ready || (p === drawn && !dirty)) return; drawn = p; dirty = false; drift(cam, w.target, 140, 30, p, .2, .7); r.render(w.scene, cam); });
  return () => { stop(); removeEventListener('resize', resize); r.dispose(); };
}

// Recorrido libre a pantalla completa: arrastrar para mirar, WASD/flechas (o botones en táctil) para moverse.
export function mountExplore(container: HTMLElement, which: Explorable, name: [string, string], signs: Signs) {
  const world = which === 'aud' ? makeAud(name) : makeHall({ signs, name });
  if ('morph' in world) world.morph(1); // en el recorrido la máquina está montada
  const r = new THREE.WebGLRenderer({ antialias: true }); r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(r.domElement);
  const cam = new THREE.PerspectiveCamera(62, 1, .1, 60); let ready = false, dirty = true;
  freeze(r); prepare(r, world.scene, cam, which === 'aud' ? [0, 6, -2] : [0, 5, 7], which === 'aud' ? 1.3 : 1).then(() => { ready = dirty = true; }, () => {}); document.fonts.ready.then(() => { dirty = true; });
  const controls = new OrbitControls(cam, r.domElement);
  controls.enablePan = false; controls.enableZoom = false; controls.enableDamping = true; controls.rotateSpeed = -.35;
  // Oclusión ambiental: la sombra de contacto que asienta los muebles en el suelo. En móvil se omite por rendimiento.
  let fx: EffectComposer | null = null, ao: GTAOPass | null = null;
  if (!small() && which === 'hall') { // en el salón, tan regular, solo añadía rayas
    fx = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: devicePixelRatio > 1 ? 2 : 4 }));
    ao = new GTAOPass(world.scene, cam, 1, 1); ao.updateGtaoMaterial({ radius: .4, distanceExponent: 1.2, thickness: 1, scale: 1.1, samples: 16 }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1, rings: 2, samples: 16 });
    fx.addPass(new RenderPass(world.scene, cam)); fx.addPass(ao); fx.addPass(new OutputPass());
  }
  const [pos, look] = world.start; cam.position.copy(pos); controls.target.copy(pos).addScaledVector(look.clone().sub(pos).normalize(), .01); controls.update();
  const resize = () => { const { clientWidth: w, clientHeight: h } = container; r.setSize(w, h); cam.aspect = w / h; cam.fov = w < h ? 80 : 62; cam.updateProjectionMatrix(); fx?.setPixelRatio(r.getPixelRatio()); fx?.setSize(w, h); const k = r.getPixelRatio() / 2; ao?.setSize(w * k, h * k); dirty = true; }; // oclusión a media resolución: es una sombra suave
  // Si el equipo no llega a ~45 fps, baja la nitidez y, al final, quita la oclusión.
  let slow = 0, frames = 0, level = 0;
  const adapt = (dt: number) => { slow += dt; if (++frames < 24) return; const avg = slow / frames; slow = frames = 0; if (avg < .022 || level > 2) return; level++; if (level === 3 && ao) ao.enabled = false; else r.setPixelRatio(Math.max(.75, r.getPixelRatio() * .8)); resize(); };
  const ro = new ResizeObserver(resize); ro.observe(container); resize();
  const MOVE: Record<string, [number, number]> = { ArrowUp: [1, 0], w: [1, 0], ArrowDown: [-1, 0], s: [-1, 0], ArrowLeft: [0, 1], a: [0, 1], ArrowRight: [0, -1], d: [0, -1] };
  const held = new Set<string>(), key = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  const down = (e: KeyboardEvent) => { if (MOVE[key(e)]) { e.preventDefault(); held.add(key(e)); } }, up = (e: KeyboardEvent) => held.delete(key(e)), blur = () => held.clear();
  addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', blur);
  const b: Bounds = world.bounds, free = (x: number, z: number) => Math.abs(x) < b.x && Math.abs(z) < b.z && !(b.zMin !== undefined && z < b.zMin) && !b.blocks.some(([x0, z0, x1, z1]) => x > x0 - .3 && x < x1 + .3 && z > z0 - .3 && z < z1 + .3);
  const fwd = new THREE.Vector3(), lk = new THREE.Vector3(); let speed = 0, spin = 0, wasMoving = false, last = performance.now();
  r.setAnimationLoop(now => {
    const raw = (now - last) / 1000, dt = Math.min(raw, .1); last = now;
    let move = 0, turn = 0; held.forEach(k => { move += MOVE[k][0]; turn += MOVE[k][1]; });
    const e = 1 - Math.exp(-dt * 12); speed += (Math.sign(move) * 3.2 - speed) * e; spin += (Math.sign(turn) * 1.3 - spin) * e;
    if (Math.abs(speed) > .01 || Math.abs(spin) > .005) {
      lk.subVectors(controls.target, cam.position); if (spin) lk.applyAxisAngle(THREE.Object3D.DEFAULT_UP, spin * dt);
      if (speed) { fwd.set(lk.x, 0, lk.z).normalize(); const p = cam.position, nx = p.x + fwd.x * speed * dt, nz = p.z + fwd.z * speed * dt; if (free(nx, p.z)) p.x = nx; if (free(p.x, nz)) p.z = nz; if (b.ground) p.y = b.ground(p.z) + 1.65; }
      controls.target.copy(cam.position).add(lk);
    }
    const moved = controls.update(); if (!ready || !(moved || dirty)) { wasMoving = false; return; }
    if (wasMoving) adapt(raw); wasMoving = moved; dirty = false; if (fx) fx.render(); else r.render(world.scene, cam);
  });
  return {
    press: (k: string, on: boolean) => (on ? held.add(k) : held.delete(k)),
    dispose: () => { r.setAnimationLoop(null); ro.disconnect(); controls.dispose(); removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur); ao?.dispose(); fx?.dispose(); world.scene.environment?.dispose(); r.dispose(); r.domElement.remove(); },
  };
}
