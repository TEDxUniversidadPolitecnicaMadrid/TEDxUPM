/* ── Palacio de las Artes y la Industria (hoy ETSII y Museo de Ciencias Naturales), en metros. x: de norte a sur; z: hacia la Castellana (oeste).
   Planta: Catastro (parcela 1771110VK4717B), comprobada sobre la ortofoto PNOA. Alzados: fotos actuales y grabado de 1887.
   Alturas y despiece de fachada: ESTIMADOS a partir de las fotos (no hay alzado acotado publicado). ── */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { across, bake, bent, cyl, group, mesh, picture, pipe, plain, slab, surface, turned, type V3 } from './materials3d';

type Opening = { x: number; y: number; w: number; h: number; arch?: boolean; blind?: boolean };

export function makePalacio(r: THREE.WebGLRenderer, X: THREE.Object3D, shadows: boolean) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0); scene.fog = new THREE.Fog(0, 190, 330);
  const brick = surface('brick', 0xc9ae84), red = surface('brick', 0x9c5a44), stone = surface('plaster', 0xe6dcc4), tile = surface('roof', 0xb5643e, { roughness: .9 }), tileZ = across(surface('roof', 0xb5643e, { roughness: .9 })), zinc = surface('plaster', 0xb4babf, { roughness: .42, metalness: .45, flatShading: true }), flat = surface('plaster', 0x8d8f90), iron = plain(0x3c444b, { roughness: .5, metalness: .3 }), pane = plain(0x2b3238, { roughness: .12, metalness: .6 }), sky = plain(0x7f8b92, { roughness: .2, metalness: .5 });
  const A = new THREE.Group(), add = (...o: THREE.Object3D[]) => A.add(...o);
  const block = (x0: number, x1: number, z0: number, z1: number, h: number, m: THREE.Material = brick, y = 0) => slab(x1 - x0, h, z1 - z0, m, (x0 + x1) / 2, y + h / 2, (z0 + z1) / 2);

  // Paño de fachada que mira a +z, con huecos de verdad: jamba, arco de ladrillo rojo, alféizar y carpintería.
  function face(w: number, h: number, ops: Opening[], m: THREE.Material = brick, trim: THREE.Material = red, frame: THREE.Material = iron) {
    const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(p => new THREE.Vector2(...p as [number, number]))), g = new THREE.Group();
    for (const o of ops) {
      const q = o.w / 2, hole = new THREE.Path(); hole.moveTo(o.x - q, o.y); hole.lineTo(o.x + q, o.y); hole.lineTo(o.x + q, o.y + o.h);
      if (o.arch) hole.absarc(o.x, o.y + o.h, q, 0, Math.PI, false); else hole.lineTo(o.x - q, o.y + o.h); hole.closePath(); s.holes.push(hole);
      const top = o.y + o.h + (o.arch ? q : 0);
      g.add(slab(o.w, top - o.y, .05, o.blind ? m : pane, o.x, (top + o.y) / 2, -.5), slab(o.w + .4, .18, .3, stone, o.x, o.y - .09, .05));
      if (o.arch) { const a = new THREE.Shape(); a.absarc(0, 0, q + .42, 0, Math.PI, false); a.absarc(0, 0, q + .02, Math.PI, 0, true); a.closePath(); g.add(mesh(new THREE.ExtrudeGeometry(a, { depth: .14, bevelEnabled: false, curveSegments: 14 }), trim, o.x, o.y + o.h, 0)); }
      else g.add(slab(o.w + .4, .25, .1, trim, o.x, top + .13, .04));
      if (o.blind) continue;
      const n = Math.max(1, Math.round(o.w / .9)), rows = Math.max(2, Math.round((top - o.y) / 1.1));
      for (let i = 1; i < n; i++) g.add(slab(.07, top - o.y, .08, frame, o.x - q + o.w * i / n, (top + o.y) / 2, -.45));
      for (let i = 1; i < rows; i++) g.add(slab(o.w, .06, .08, frame, o.x, o.y + (top - o.y) * i / rows, -.45));
    }
    g.add(mesh(new THREE.ExtrudeGeometry(s, { depth: .6, bevelEnabled: false, curveSegments: 14 }), m, 0, 0, -.6)); return g;
  }
  const at = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; add(o); };
  // Cornisa que rodea un volumen: friso rojo, canecillos y vuelo de piedra.
  function cornice(x0: number, x1: number, z0: number, z1: number, y: number, k = 1) {
    const b = (e: number, h: number, dy: number, m: THREE.Material) => add(block(x0 - e, x1 + e, z0 - e, z1 + e, h, m, y + dy));
    b(.08, .5 * k, -1.25 * k, red); b(.12, .16, -.6 * k, stone); b(.55, .22, 0, stone); b(.38, .2, .22, brick);
    for (let x = x0 + .2; x <= x1; x += .75) for (const z of [z0 - .22, z1 + .22]) add(slab(.28, .42 * k, .5, red, x, y - .24 * k, z));
    for (let z = z0 + .2; z <= z1; z += .75) for (const x of [x0 - .22, x1 + .22]) add(slab(.5, .42 * k, .28, red, x, y - .24 * k, z));
  }
  // Torreón de esquina: pilastras, cornisa y ático.
  function tower(x0: number, x1: number, z0: number, z1: number, h: number) {
    add(block(x0, x1, z0, z1, h)); cornice(x0, x1, z0, z1, h); add(block(x0, x1, z0, z1, 1.5, brick, h + .4), block(x0 - .25, x1 + .25, z0 - .25, z1 + .25, .22, stone, h + 1.9), block(x0 - .15, x1 + .15, z0 - .15, z1 + .15, 2.2, red), block(x0 - .22, x1 + .22, z0 - .22, z1 + .22, .3, stone, 2.2), block(x0 - .12, x1 + .12, z0 - .12, z1 + .12, .35, stone, h * .5));
    for (const x of [x0 + .4, x1 - .4]) for (const z of [z0 - .05, z1 + .05]) add(slab(.55, h * .4, .25, stone, x, h * .72, z), slab(.75, .4, .35, stone, x, h * .9, z), slab(.8, .7, .35, red, x, h * .5, z));
  }
  // Cubierta de teja a cuatro aguas (o a dos, con hastial) con la cumbrera a lo largo del lado mayor.
  function roof(x0: number, x1: number, z0: number, z1: number, y: number, h: number, hip: boolean) {
    const w = x1 - x0, d = z1 - z0, alongX = w > d, L = Math.max(w, d) / 2, q = Math.min(w, d) / 2, e = hip ? L - q : L, P: V3[] = [[-L, 0, q], [L, 0, q], [e, h, 0], [-e, h, 0], [L, 0, -q], [-L, 0, -q]];
    const put = (ids: number[], m: THREE.Material) => { const g = new THREE.BufferGeometry(), v = ids.flatMap(i => P[i]); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(ids.length * 2).fill(0), 2)); g.computeVertexNormals(); at(mesh(g, m), (x0 + x1) / 2, y, (z0 + z1) / 2, alongX ? 0 : Math.PI / 2); };
    put([0, 1, 2, 0, 2, 3, 4, 5, 3, 4, 3, 2], alongX ? tile : tileZ); put([1, 4, 2, 5, 0, 3], hip ? (alongX ? tileZ : tile) : brick);
    add(alongX ? pipe([(x0 + x1) / 2 - e, y + h, (z0 + z1) / 2], [(x0 + x1) / 2 + e, y + h, (z0 + z1) / 2], .22, tile) : pipe([(x0 + x1) / 2, y + h, (z0 + z1) / 2 - e], [(x0 + x1) / 2, y + h, (z0 + z1) / 2 + e], .22, tile));
  }
  const line = (n: number, len: number, o: Omit<Opening, 'x'>): Opening[] => Array.from({ length: n }, (_, i) => ({ x: -len / 2 + len * (i + .5) / n, ...o }));

  // Galerías delanteras: arcadas de ladrillo, teja y dos bandas de lucernario.
  for (const [x0, x1, n] of [[-72.4, -20.5, 14], [38.2, 89.9, 14]] as const) {
    const w = x1 - x0, zb = -2.5, zf = 14.3, H = 9.2; add(block(x0, x1, zb, zf - .6, H)); at(face(w, H, line(n, w - 1.5, { y: 3, w: 2.3, h: 2.7, arch: true })), (x0 + x1) / 2, 0, zf);
    add(block(x0, x1, zf, zf + .15, 2.2, red), block(x0, x1, zf, zf + .22, .22, stone, 2.2), block(x0, x1, zf - .1, zf + .1, .5, red, 7.75)); cornice(x0, x1, zb, zf, H, .7); roof(x0, x1, zb - .5, zf + .5, H + .4, 4.3, false);
    for (let i = 0; i < n; i++) add(slab(.7, .7, .12, red, x0 + .75 + (w - 1.5) * i / n, 7.1, zf + .03));
    const a = Math.atan2(4.3, 8.9); for (const s of [-1, 1]) for (let x = x0 + 2; x < x1 - 2; x += 2.6) { const g = slab(2.4, .12, 1.9, sky, x + 1.2, H + .4 + 4.3 * .52 + .1, 5.9 + s * 8.9 * .48); g.rotation.x = s * a; add(g); }
  }
  // Pabellones de los extremos: torreones, portada en arco, ventanas altas y cubierta a cuatro aguas.
  for (const [x0, x1, out] of [[-89.8, -72.5, -1], [89.9, 107.4, 1]] as const) {
    const z0 = -51.5, z1 = 17.8, H = 14.6, c = (x0 + x1) / 2, w = x1 - x0; add(block(x0 + .6, x1 - .6, z0 + .6, z1 - .6, H));
    for (const s of [0, Math.PI]) at(face(w, H, [{ x: 0, y: .3, w: 3.6, h: 4.6, arch: true }, ...line(3, 8, { y: 9, w: 1.5, h: 2.6, arch: true })]), c, 0, s ? z0 : z1, s);
    const L = z1 - z0; at(face(L, H, [...line(16, L - 9, { y: 9, w: 1.6, h: 2.4, arch: true }), ...line(16, L - 9, { y: 3, w: 1.6, h: 2.6 })]), out < 0 ? x0 : x1, 0, (z0 + z1) / 2, out * Math.PI / 2);
    at(face(L, H, line(16, L - 9, { y: 10, w: 1.6, h: 1.8, arch: true })), out < 0 ? x1 : x0, 0, (z0 + z1) / 2, -out * Math.PI / 2);
    add(block(x0 - .12, x1 + .12, z0 - .12, z1 + .12, .35, stone, 7.6), block(x0 - .12, c - 2.4, z0 - .12, z1 + .12, 2.2, red), block(c + 2.4, x1 + .12, z0 - .12, z1 + .12, 2.2, red)); cornice(x0, x1, z0, z1, H); roof(x0 + 1, x1 - 1, z0 + 2, z1 - 2, H + .4, 4.2, true);
    for (const x of [x0, x1 - 4]) for (const z of [z0 - .9, z1 - 3]) { tower(x, x + 4, z, z + 4.2, 15.6); if (z > 0) at(face(1.7, 5, [{ x: 0, y: .6, w: 1.1, h: 2.7, arch: true }]), x + 2, 8.7, z + 4.35); }
  }
  // Cuerpos que flanquean la entrada (el de la izquierda es la puerta del Museo).
  for (const [x0, x1] of [[-20.5, -5.8], [23.6, 38.2]] as const) {
    const c = (x0 + x1) / 2, H = 14.8, z = 15.6; add(block(x0, x1, -2.5, z - .6, H)); at(face(x1 - x0, H, [{ x: 0, y: .9, w: 3.8, h: 5, arch: true }, { x: -1.15, y: 9.3, w: 1.5, h: 2.9, arch: true }, { x: 1.15, y: 9.3, w: 1.5, h: 2.9, arch: true }]), c, 0, z);
    cornice(x0, x1, -2.5, z, H); add(block(x0 + .5, x1 - .5, -2, z - .5, .3, flat, H + .2)); for (let i = 0; i < 4; i++) add(block(c - 3, c + 3, z, z + 2.6 - i * .5, .22, stone, i * .22));
    for (const x of [x0, x1 - 4.3]) { tower(x, x + 4.3, 13.9, 18.7, 15.6); at(face(1.9, 5.2, [{ x: 0, y: .6, w: 1.2, h: 2.9, arch: true }]), x + 2.15, 8.7, 18.85); }
  }

  // Pabellón de entrada de la ETSII: pilastras jónicas pareadas, gran arco con luneta y puerta porticada.
  const CX = 8.9, Z = 34.4, PH = 18.9;
  add(block(-5.3, 23.1, 18, Z - 4, PH), block(-5.3, CX - 4.4, 30, Z - .6, PH), block(CX + 4.4, 23.1, 30, Z - .6, PH), block(CX - 4.5, CX + 4.5, 30, Z - .6, 3, brick, 15.9));
  { // Muro central con un hueco de 7,6 m rematado en medio punto
    const s = new THREE.Shape(), q = 3.8, sp = 11.6; s.moveTo(-8.8, 0); s.lineTo(-q, 0); s.lineTo(-q, sp); s.absarc(0, sp, q, Math.PI, 0, true); s.lineTo(q, 0); s.lineTo(8.8, 0); s.lineTo(8.8, PH); s.lineTo(-8.8, PH); s.closePath();
    const ring = new THREE.Shape(); ring.moveTo(-q - 1.25, 0); ring.lineTo(-q - 1.25, sp); ring.absarc(0, sp, q + 1.25, Math.PI, 0, true); ring.lineTo(q + 1.25, 0); ring.lineTo(q, 0); ring.lineTo(q, sp); ring.absarc(0, sp, q, 0, Math.PI, false); ring.lineTo(-q, 0); ring.closePath();
    add(mesh(new THREE.ExtrudeGeometry(s, { depth: .8, bevelEnabled: false, curveSegments: 28 }), brick, CX, 0, Z - .8), mesh(new THREE.ExtrudeGeometry(ring, { depth: .3, bevelSize: .06, bevelThickness: .06, bevelSegments: 2, curveSegments: 28 }), stone, CX, 0, Z));
    const lun = new THREE.Shape(); lun.absarc(0, 0, q, 0, Math.PI, false); lun.closePath(); add(mesh(new THREE.ShapeGeometry(lun, 28), pane, CX, sp, Z - .6));
    for (let i = -4; i <= 4; i++) { const x = i * .8, h = Math.sqrt(q * q - x * x); add(slab(.09, h, .12, iron, CX + x, sp + h / 2, Z - .5)); } for (const y of [.9, 1.8, 2.7]) add(slab(2 * Math.sqrt(q * q - y * y), .08, .12, iron, CX, sp + y, Z - .5));
    add(slab(7.6, 2.2, .5, stone, CX, sp - 1.1, Z - .35), slab(8, .2, .7, stone, CX, sp + .05, Z - .25), slab(7.6, .3, 3.2, stone, CX, sp - 2.35, Z - 2.2), slab(.2, 9, 3.2, stone, CX - 3.75, 4.6, Z - 2.2), slab(.2, 9, 3.2, stone, CX + 3.75, 4.6, Z - 2.2));
    at(face(7.6, 8.1, [-2.4, 0, 2.4].flatMap(x => [{ x, y: .1, w: 1.7, h: 3.7 }, { x, y: 5.6, w: 1.5, h: 1.9 }]), stone, stone), CX, 1.2, Z - 3.2);
    // Clave con figura y medallones
    add(turned([[0, 0], [.35, .1], [.45, .9], [.62, 1.7], [.75, 2.3], [.5, 2.6], [.3, 2.75], [.36, 3.1], [.25, 3.4], [0, 3.5]], stone, CX, 14.5, Z + .45, 14), slab(1.3, .4, .9, stone, CX, 14.5, Z + .4));
    for (const s of [-1, 1]) { const x = CX + s * 6.95; add(slab(3, 4.4, .12, red, x, 13.6, Z + .04), slab(3.3, .15, .2, stone, x, 11.3, Z + .06), slab(3.3, .15, .2, stone, x, 15.9, Z + .06), mesh(new THREE.TorusGeometry(1, .16, 8, 28), stone, x, 13.7, Z + .14), mesh(new THREE.SphereGeometry(.72, 16, 12).scale(.85, 1.1, .45), stone, x, 13.65, Z + .1)); }
    const text = picture(16.4, .95, (c, w, h) => { c.fillStyle = '#b9b5ae'; c.fillRect(0, 0, w, h); c.fillStyle = '#25231f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${h * .6}px Georgia, serif`; c.fillText('ESCUELA TECNICA SUPERIOR DE INGENIEROS INDUSTRIALES', w / 2, h * .54, w * .95); }); text.position.set(CX, 17.75, Z + .1); scene.add(text);
    add(slab(17.6, .22, .5, stone, CX, 17.1, Z + .1), slab(17.6, .22, .7, stone, CX, 18.5, Z + .15), slab(17.6, .2, .3, stone, CX, 10.2, Z + .02), slab(17.6, 1.1, .5, brick, CX, 19.2, Z - .2), slab(17.8, .25, .8, stone, CX, 19.85, Z - .15), slab(17.6, 3.8, .25, red, CX, 1.9, Z - .05)); add(slab(7.4, 4.2, .6, stone, CX, -1.9, Z));
    for (let i = 0; i < 7; i++) add(slab(10.4 - i * .3, .17, 4.2 - i * .36, stone, CX, .085 + i * .17, Z + 1.4 - i * .18));
  }
  for (const s of [-1, 1]) { // Machones con dos pilastras cada uno
    const x = CX + s * 11.7, z = Z + .9; add(block(x - 3, x + 3, 30, z, PH), block(x - 3.15, x + 3.15, 30, z + .55, 3.8, red), block(x - 3.2, x + 3.2, 30, z + .7, .9, stone), block(x - 3.3, x + 3.3, 30, z + .8, .45, stone, 3.8), block(x - 3.1, x + 3.1, 30, z + .12, .3, stone, 10.2));
    for (const d of [-1.65, 1.65]) {
      const f = new THREE.Shape(), R = .72; f.moveTo(-R, 0); for (let i = 0; i < 7; i++) f.absarc(-R + R * (2 * i + 1) / 7, -.4, R / 8.5, Math.PI, 0, true); f.lineTo(R, 0); f.closePath(); // fuste estriado
      add(mesh(new THREE.ExtrudeGeometry(f, { depth: 10.6, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2), stone, x + d, 5.4, z));
      add(slab(2, .5, .95, stone, x + d, 4.5, z + .35), slab(1.75, .35, .8, stone, x + d, 4.95, z + .3), slab(1.6, .3, .7, stone, x + d, 5.25, z + .28), slab(1.55, .8, .65, stone, x + d, 16.3, z + .25), slab(1.95, .22, .95, stone, x + d, 17.05, z + .3));
      for (const e of [-.68, .68]) { const v = cyl(.34, .34, .75, stone, x + d + e, 16.65, z + .32, 16); v.rotation.x = Math.PI / 2; add(v); }
      for (const e of [-.5, .5]) add(slab(.5, 1.1, .9, stone, x + d + e, 18.1, z + .4), slab(.5, .5, 1.2, stone, x + d + e, 18.5, z + .5));
    }
    add(block(x - 3.15, x + 3.15, 29.5, z + .3, .4, stone, 17.2), block(x - 3.3, x + 3.3, 29.5, z + 1.25, .4, stone, 18.75), block(x - 3, x + 3, 29.8, z + .35, 1.8, brick, 19.15), block(x - 3.25, x + 3.25, 29.6, z + .65, .3, stone, 20.95));
    // Fachada lateral del pabellón
    const side = face(12, PH, [...line(3, 11, { y: 11.2, w: 1.5, h: 3, arch: true }), ...line(3, 11, { y: 5.6, w: 1.6, h: 2.6 })]); at(side, CX + s * 14.8, 0, 24.2, s * Math.PI / 2);
    add(slab(.2, 3.8, 12, red, CX + s * 14.85, 1.9, 24.2), slab(.35, .35, 12, stone, CX + s * 14.85, 10.2, 24.2), slab(.35, .35, 12, stone, CX + s * 14.85, 3.95, 24.2));
  }
  cornice(-5.7, 23.5, 18.4, 29, PH, 1); add(block(-5, 22.8, -15, Z - .8, .4, flat, PH + .2));
  // Nave de la Sala de la Máquina: cubierta de zinc y lucernario de vidrio (12 × 17 m, medido en la ortofoto)
  add(block(-5.6, 23.4, -15, 18.6, PH), block(-.5, 16.5, 3.2, 15.8, .5, iron, PH + .6), block(-.2, 16.2, 3.5, 15.5, .3, sky, PH + .95)); for (let i = 0; i <= 11; i++) add(slab(.12, .12, 12, iron, -.2 + 16.4 * i / 11, PH + 1.3, 9.5)); for (let i = 0; i <= 8; i++) add(slab(16.4, .12, .12, iron, 8, PH + 1.3, 3.5 + 12 * i / 8));

  // Cúpula octogonal de 22,3 m entre caras: tambor de hierro con 24 ventanas, gajos de zinc con nervios y linterna.
  const DZ = -16.5, AP = 11.15, K = 1 / Math.cos(Math.PI / 8), oct = (o: THREE.Object3D) => { const g = group(CX - .4, 0, DZ, Math.PI / 8, o); add(g); }, y0 = PH + .2, y1 = y0 + 6.3;
  add(block(-5.7, 23.2, -39.7, -3, PH - .5), block(-6, 23.5, -40, -2.7, .35, stone, PH - .5)); oct(cyl((AP + .5) * K, (AP + .5) * K, .8, iron, 0, y0, 0, 8));
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, w = 2 * AP * Math.tan(Math.PI / 8); at(face(w, 6.3, line(3, w - .8, { y: .9, w: 1.9, h: 3, arch: true }), iron, iron), CX - .4 + Math.sin(a) * AP, y0, DZ + Math.cos(a) * AP, a); const e = a + Math.PI / 8; add(cyl(.3, .3, 6.3, iron, CX - .4 + Math.sin(e) * AP * K, y0 + 3.15, DZ + Math.cos(e) * AP * K, 8)); }
  const prof = Array.from({ length: 21 }, (_, i): [number, number] => { const t = i / 20 * 1.36; return [(AP + .35) * K * Math.cos(t) ** .86, y1 + .5 + 12.2 * Math.sin(t)]; }), topY = prof[20][1], topR = prof[20][0];
  oct(turned(prof, zinc, 0, 0, 0, 8)); oct(cyl((AP + .9) * K, (AP + .7) * K, .5, iron, 0, y1 + .2, 0, 8));
  for (let i = 0; i < 8; i++) { const e = i * Math.PI / 4 + Math.PI / 8; add(bent(prof.filter((_, j) => j % 2 === 0).map(([q, y]): V3 => [CX - .4 + Math.sin(e) * (q + .03), y, DZ + Math.cos(e) * (q + .03)]), .13, zinc)); }
  oct(cyl(topR * 1.02, topR * 1.05, 3.6, iron, 0, topY + 1.7, 0, 8)); oct(cyl(topR * 1.28, topR * 1.2, .35, iron, 0, topY + 3.6, 0, 8)); oct(turned([[topR * 1.2, 0], [topR * 1.05, .7], [topR * .7, 1.3], [topR * .25, 1.6], [0, 1.65]], zinc, 0, topY + 3.75, 0, 8)); add(turned([[.28, 0], [.1, .4], [.26, .8], [.08, 1.1], [.16, 1.7], [.04, 2], [.03, 4.4], [0, 4.5]], iron, CX - .4, topY + 5.3, DZ, 10));
  for (let i = 0; i < 8; i++) for (const d of [-.45, .45]) { const a = i * Math.PI / 4, q = topR * Math.cos(Math.PI / 8) * 1.06; at(slab(.75, 2.6, .06, pane, 0, 0, 0), CX - .4 + Math.sin(a) * q + Math.cos(a) * d, topY + 1.9, DZ + Math.cos(a) * q - Math.sin(a) * d, a); }

  // Alas traseras, patios y ábside
  for (const [x0, x1] of [[-72.5, -5.8], [23.3, 89.9]] as const) { add(block(x0, x1, -48.6, -31.4, x0 < 0 ? 9.2 : 13)); if (x0 < 0) roof(x0, x1, -49, -31, 9.3, 4.3, false); else add(block(x0 + .5, x1 - .5, -48, -32, .3, flat, 13)); }
  add(block(-72.6, -50.6, -31, -2, 6), block(-20, -5.8, -31, -2.5, 7, flat), block(34.7, 62.2, -15.5, -2.5, 6, flat), block(34.7, 62.2, -31, -18.7, 6, flat), block(66.2, 89.9, -27, -7, 15, flat)); roof(-72.6, -50.6, -31, -2, 6, 2.4, false);
  add(block(-5.7, 22.8, -66, -39, 13, brick)); const ap = cyl(14.2, 14.2, 13, brick, 8.6, 6.5, -65.8, 40); add(ap, cyl(14.6, 14.6, .4, stone, 8.6, 13.2, -65.8, 40));

  // Suelo: acera, calzada de la calle José Gutiérrez Abascal y césped
  const paving = surface('tiles', 0x8f8c86), road = surface('granite', 0x4a4b4d, { roughness: .95 }), lawn = surface('carpet', 0x4f5a3c, { roughness: 1 });
  add(slab(260, .1, 190, road, 8, -.16, -10), slab(210, .14, 26, paving, 8, -.07, 27), slab(9.5, .02, 26, road, 30.5, .01, 28), slab(45, .3, 14, lawn, -48, .02, 26), slab(44, .3, 14, lawn, 64, .02, 26), slab(230, .3, 26, lawn, 8, -.1, 68), slab(230, .2, 3, paving, 8, -.05, 53.5));
  for (let x = -90; x < 110; x += 5) add(slab(2.2, .01, .14, stone, x, -.1, 46.5));
  for (const [x0, x1] of [[-70, -26], [42, 86]]) for (let x = x0; x <= x1; x += .5) add(slab(.04, 1.5, .04, iron, x, .9, 33.4)); for (const c of [-48, 64]) for (const y of [.4, 1.55]) add(slab(44, .06, .06, iron, c, y, 33.4));
  for (const x of [-60, -36, -12, 32, 52, 78]) add(turned([[.2, 0], [.16, .5], [.06, .7], [.05, 3.4], [.09, 3.5], [.05, 3.6]], iron, x, 0, 38, 10), cyl(.24, .15, .5, sky, x, 3.95, 38, 6), cyl(.03, .3, .22, iron, x, 4.3, 38, 6));

  // Árboles: tronco y ramas con hojas sueltas. Cada hoja toma la normal de la copa, así la luz la modela como un volumen.
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const bark = surface('wood', 0x5a4a3c), leaf = plain(0x66714e, { roughness: .95, side: THREE.DoubleSide }), T = new THREE.Group(), pos: number[] = [], nor: number[] = [], v = new THREE.Vector3(), n = new THREE.Vector3();
  T.add(turned([[.26, 0], [.17, .5], [.13, 3.2]], bark, 0, 0, 0, 9));
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4, q = k ? .8 + rnd() * 1.25 : 0, c = new THREE.Vector3(Math.cos(a) * q, 4 + rnd() * 2.9, Math.sin(a) * q); T.add(pipe([0, 2.3 + rnd() * .8, 0], [c.x, c.y, c.z], .05, bark, 5));
    for (let i = 0; i < 210; i++) { n.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); const o = c.clone().addScaledVector(n, 1.25 * (.55 + .45 * rnd())), t = new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize().multiplyScalar(.2), b = t.clone().cross(v.set(rnd() - .5, rnd() - .5, rnd() - .5)).normalize().multiplyScalar(.14), m = o.clone().sub(v.set(0, 4.8, 0)).normalize().add(n).normalize(); for (const p of [o.clone().sub(t), o.clone().add(b), o.clone().add(t), o.clone().sub(t), o.clone().add(t), o.clone().sub(b)]) { pos.push(p.x, p.y, p.z); nor.push(m.x, m.y, m.z); } }
  }
  const leaves = new THREE.BufferGeometry(); leaves.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaves.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); leaves.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2)); T.add(mesh(leaves, leaf));
  const spots: [number, number][] = []; for (let i = 0; i < 6; i++) spots.push([-68 + i * 8.2, 25 + (i % 2) * 5], [45 + i * 7.6, 26 + (i % 2) * 4]); for (let i = 0; i < 16; i++) { const x = -88 + i * 12.5; if (Math.abs(x - CX) > 26) spots.push([x, 62 + (i * 7) % 11]); } for (let i = 0; i < 12; i++) spots.push([-80 + i * 16, -86 - (i * 5) % 9]);
  const o = new THREE.Object3D(); for (const q of bake(T).children as THREE.Mesh[]) { const im = new THREE.InstancedMesh(q.geometry, q.material as THREE.Material, spots.length); im.castShadow = im.receiveShadow = true; spots.forEach(([x, z], i) => { o.position.set(x, 0, z); o.rotation.y = i * 1.9; o.scale.setScalar(.85 + (i * 37 % 10) * .045); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); scene.add(im); }

  scene.add(bake(A));
  X.scale.setScalar(6.4); X.position.set(31, 3.2, 38.5); X.rotation.y = .2; X.castShadow = true; scene.add(X);
  const pm = new THREE.PMREMGenerator(r); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .5; pm.dispose();
  const sun = new THREE.DirectionalLight(0xffffff, 3.2); sun.position.set(95, 95, 120); sun.castShadow = shadows; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .12;
  Object.assign(sun.shadow.camera, { left: -125, right: 125, top: 90, bottom: -90, near: 10, far: 420 }); scene.add(sun);
  return { scene, target: new THREE.Vector3(9, 8.5, 6) };
}
