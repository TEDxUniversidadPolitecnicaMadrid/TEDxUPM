// Máquina de vapor de balancín del vestíbulo de la ETSII (D. Napier & Son, 1832).
// Proporciones medidas sobre la foto de Wikimedia Commons «Maquina vapor Watt ETSIIM.jpg», resolviendo la cámara con las
// seis columnas (error medio, 1 px). Unidad: la altura de una columna. x: a lo largo, del cilindro al volante; y: desde el pie de las
// columnas; z: hacia quien mira. ESTIMADO, porque la foto no lo enseña: el cigüeñal y la cara trasera.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const RED = 0xeb0028, U = 3.78, BENCH = .8; // U: columna en unidades del modelo; BENCH: alto de la bancada de piedra
const BAY = .947, ROW = .19, ARM = .84, PIVOT = 1.24; // vano, media distancia entre filas, medio balancín y altura de su eje
const WX = .93, WY = .03, WZ = -.42, CRANK = .16; // eje del volante y radio de la manivela
const X = (x: number) => 1 + (x - .23) * U, Y = (y: number) => BENCH + (y + .145) * U, Z = (z: number) => (z + .2) * U;

type G = THREE.BufferGeometry;
type P2 = [number, number];
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): G => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const rod = (r0: number, r1: number, h: number, x = 0, y = 0, z = 0, seg = 14): G => new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y + h / 2, z);
const axle = (r: number, d: number, x = 0, y = 0, z = 0, seg = 20): G => new THREE.CylinderGeometry(r, r, d, seg).rotateX(Math.PI / 2).translate(x, y, z);
const turned = (pts: P2[], seg = 20): G => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg);
const poly = (pts: P2[]) => new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
const plate = (s: THREE.Shape, d: number, curveSegments = 24): G => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments }).translate(0, 0, -d / 2);
/** Barra entre dos puntos del plano xy. */
const bar = (a: P2, b: P2, w: number, d: number, z = 0): G => new THREE.BoxGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]), w, d).rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z);

/** Columna de fuste estriado, con basa y capitel. */
function column(): G {
  const g = turned([[.046, 0], [.06, .004], [.06, .018], [.046, .026], [.042, .03], [.041, .3], [.036, .925], [.036, .93], [.042, .937], [.038, .95], [.049, .978], [.049, 1]], 48), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < .03 || y > .925) continue; const k = 1 - .09 * (Math.floor(i / 12) % 3 === 0 ? 1 : 0); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals(); return g;
}
function gearRing(R: number, inner: number, d: number, teeth: number): G {
  const pts: P2[] = []; for (let i = 0; i < teeth; i++) for (const [r, k] of [[R - .025, 0], [R, .15], [R, .5], [R - .025, .65]]) { const a = (i + k) / teeth * Math.PI * 2; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const s = poly(pts), h = new THREE.Path(); h.absarc(0, 0, inner, 0, Math.PI * 2, true); s.holes.push(h); return plate(s, d, 48);
}
/** Balancín macizo: alma fina, reborde, nervio central y cubo. */
function beamParts(): G[] {
  const lens = (k: number, e: number) => { const s = new THREE.Shape(), L = ARM * k; s.moveTo(-L, e); s.quadraticCurveTo(-L * .45, .15 * k, 0, .15 * k); s.quadraticCurveTo(L * .45, .15 * k, L, e); s.lineTo(L, -e); s.quadraticCurveTo(L * .45, -.15 * k, 0, -.15 * k); s.quadraticCurveTo(-L * .45, -.15 * k, -L, -e); s.closePath(); return s; };
  const rim = lens(1, .022); rim.holes.push(new THREE.Path(lens(.88, .012).getPoints(12).reverse()));
  return [plate(lens(.97, .02), .022, 12), plate(rim, .07, 12), box(ARM * 1.8, .02, .06), box(.024, .28, .06), axle(.062, .13), axle(.036, .1, -ARM), axle(.036, .1, ARM), axle(.026, .1, -ARM / 2)];
}

/** Coloca una barra de largo 1 entre dos puntos. */
const dir = new THREE.Vector3();
function link(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  m.position.addVectors(a, b).multiplyScalar(.5); m.scale.set(U, a.distanceTo(b), U);
  m.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, dir.subVectors(b, a).normalize());
}

/** Los tres primeros hijos son la bancada; el resto, las piezas. `stone`: color de la bancada; `spins`: el volante va a girar. */
export function buildMachine(stone = 0xbdb8ae, spins = false) {
  const g = new THREE.Group(), iron = new THREE.MeshStandardMaterial({ color: RED, roughness: .42, metalness: .35 }), dark = new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: .5, metalness: .6 });
  const rock = new THREE.MeshStandardMaterial({ color: stone, roughness: .85 }), pit = new THREE.MeshStandardMaterial({ color: 0x070707, roughness: 1 });
  const add = (x: number, y: number, z: number, m: THREE.Material, ...parts: G[]) => { const o = new THREE.Mesh(mergeGeometries(parts.map(p => { const n = p.index ? p.toNonIndexed() : p; n.deleteAttribute('uv'); return n; })), m); o.position.set(X(x), Y(y), Z(z)); o.scale.setScalar(U); g.add(o); return o; };

  // Bancada de piedra: losa que se abre hacia arriba y escalón que se cierra, más el foso del volante.
  const slab = (w: number, d: number, h: number, y: number, flare: number) => { const b = new THREE.BoxGeometry(w, h, d), p = b.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { p.setX(i, p.getX(i) - Math.sign(p.getX(i)) * flare); p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * flare); } b.computeVertexNormals(); const o = new THREE.Mesh(b, rock); o.position.set(1, y + h / 2, 0); g.add(o); };
  slab(11.9, 6.2, .45, 0, .25); slab(10.6, 5, .35, .45, -.12);
  const hole = new THREE.Mesh(new THREE.BoxGeometry(X(1.64) - X(.1), .02, .32 * U), pit); hole.position.set((X(1.64) + X(.1)) / 2, BENCH + .005, Z(-.5)); g.add(hole);

  // Placa de asiento, redondeada por el lado del volante, con un resalte bajo cada columna.
  const plan = (e: number) => { const s = new THREE.Shape(), w = ROW + .06 + e; s.moveTo(-BAY - .09 - e, -w); s.lineTo(BAY + .05, -w); s.absellipse(BAY + .05, 0, .2 + e, w, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-BAY - .09 - e, w); s.closePath(); return s; };
  const lay = (e: number, h: number, y: number) => plate(plan(e), h, 12).rotateX(-Math.PI / 2).translate(0, y + h / 2, 0);
  const spots = [-BAY, 0, BAY].flatMap(x => [-ROW, ROW].map(z => [x, z] as P2));
  add(0, -.145, 0, iron, lay(0, .145, 0), lay(.012, .018, 0), lay(.012, .018, .127), ...spots.map(([x, z]) => box(.12, .146, .1, x, .073, z + Math.sign(z) * .02)));
  for (const [x, z] of spots) add(x, 0, z, iron, column());
  // Entablamento: vigas con cornisa, resaltes sobre las columnas y bellotas en las esquinas.
  for (const z of [-ROW, ROW]) add(0, 1, z, iron, box(BAY * 2 + .08, .085, .05, 0, .045, 0), box(BAY * 2 + .11, .014, .085, 0, .007, 0), box(BAY * 2 + .13, .022, .1, 0, .099, 0), ...[-BAY, 0, BAY].flatMap(x => [box(.1, .11, .1, x, .055, 0), box(.135, .02, .135, x, .105, 0)]));
  for (const x of [-BAY, BAY]) add(x, 1, 0, iron, box(.05, .085, ROW * 2, 0, .045, 0), box(.1, .022, ROW * 2, 0, .099, 0));
  for (const x of [-BAY, BAY]) for (const z of [-ROW, ROW]) add(x, 1.115, z, iron, turned([[0, 0], [.036, 0], [.036, .022], [.016, .03], [.016, .042], [.042, .058], [.044, .072], [.036, .074], [.034, .095], [.02, .118], [0, .13]], 16));

  // Balancín sobre dos soportes apoyados en las vigas.
  for (const z of [-ROW, ROW]) add(0, 1.11, z, iron, box(.17, .025, .09, 0, .012, 0), box(.045, .15, .07, -.045, .09, 0), box(.045, .15, .07, .045, .09, 0), box(.13, .03, .075, 0, .165, 0), axle(.034, .09, 0, PIVOT - 1.11, 0));
  add(0, PIVOT, 0, dark, axle(.026, ROW * 2 + .06));
  const beam = add(0, PIVOT, 0, iron, ...beamParts());

  // Cilindro con bridas, tubo de vapor y caja de válvulas con su puerta.
  add(-.8, 0, 0, iron, turned([[0, 0], [.125, 0], [.125, .025], [.095, .03], [.095, .2], [.103, .205], [.103, .22], [.095, .225], [.095, .4], [.103, .405], [.103, .42], [.095, .425], [.095, .6], [.125, .605], [.125, .63], [.05, .64], [.03, .68], [0, .68]], 28), rod(.028, .028, .6, -.1, 0, .09));
  add(-.63, 0, .03, iron, box(.13, .06, .17, 0, .03, 0), box(.07, .1, .09, 0, .11, 0), box(.12, .21, .15, 0, .265, 0), box(.09, .16, .02, 0, .265, .08), box(.1, .02, .12, 0, .5, 0), ...[-.045, .045].flatMap(x => [-.05, .05].map(z => rod(.008, .008, .48, x, .03, z, 6))));
  // Paralelogramo de Watt: bielas cortas colgadas del balancín, barra de unión y vástago del émbolo.
  const links = add(-ARM, 1, 0, iron, ...[-.06, .06].flatMap(z => [bar([0, .4], [0, .17], .026, .016, z), bar([ARM / 2, .3], [ARM / 2, .1], .026, .016, z), bar([0, .17], [ARM / 2, .1], .014, .014, z)]));
  const piston = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, 1, 10), iron), conrod = new THREE.Mesh(new THREE.CylinderGeometry(.022, .034, 1, 12), iron); g.add(piston, conrod);
  add(.42, 0, 0, iron, rod(.008, .008, 1.12, 0, 0, 0, 8)); // tirante de la bomba

  // Regulador de bolas sobre su columnilla.
  add(0, 0, 0, iron, turned([[0, 0], [.05, 0], [.05, .015], [.03, .025], [.024, .3], [.042, .315], [.042, .33], [0, .33]], 18));
  const gov = add(0, .33, 0, iron, rod(.009, .009, .27, 0, 0, 0, 8), rod(.02, .02, .03, 0, .05, 0, 12), new THREE.SphereGeometry(.018, 10, 8).translate(0, .235, 0), ...[-1, 1].flatMap(s => [bar([0, .23], [s * .16, .045], .014, .014), bar([0, .065], [s * .085, .13], .01, .01), new THREE.SphereGeometry(.034, 16, 12).translate(s * .163, .035, 0)]));

  // Volante de ocho radios, por detrás del bastidor, y rueda dentada en el mismo eje.
  const spokes = (n: number, turn: number, r0: number, r1: number, a: number, b: number, z: number) => Array.from({ length: n }, (_, i) => rod(a, b, r1 - r0, 0, r0, z, 10).rotateZ(turn + i * Math.PI * 2 / n));
  const rim = new THREE.Shape(); rim.absarc(0, 0, .83, 0, Math.PI * 2, false); const inner = new THREE.Path(); inner.absarc(0, 0, .737, 0, Math.PI * 2, true); rim.holes.push(inner);
  const wheel = add(WX, WY, WZ, iron, plate(rim, .1, 48), ...spokes(8, Math.PI / 8, .06, .75, .05, .026, 0), axle(.13, .11, 0, 0, 0, 28), axle(.09, .2, 0, 0, 0, 24));
  const gear = add(WX, WY, WZ - .19, iron, gearRing(.52, .445, .09, 84), ...spokes(8, 0, .05, .46, .032, .024, 0), axle(.09, .11, 0, 0, 0, 24));
  // La parte del volante que quedaría bajo el suelo se recoge dentro de la bancada, donde no se ve.
  if (!spins) for (const o of [wheel, gear]) { const p = o.geometry.attributes.position, floor = .02 / U - BENCH / U - .145 - WY; for (let i = 0; i < p.count; i++) if (p.getY(i) < floor) p.setY(i, floor); }
  add(WX, WY, 0, iron, axle(.05, .8, 0, 0, -.27), axle(.085, .16, 0, 0, -.2, 24), box(.22, .09, .16, 0, -.03, -.2));
  const crank = add(WX, WY, .02, iron, box(.06, CRANK + .05, .04, 0, CRANK / 2, 0), axle(.045, .05), axle(.02, .08, 0, CRANK, 0));

  g.traverse(o => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  const animate = (t: number) => {
    const w = Math.PI - .5 - t * .9; // arranca como en la foto: el émbolo arriba
    wheel.rotation.z = gear.rotation.z = -t * .9; crank.rotation.z = w;
    const tilt = Math.asin(CRANK * Math.cos(w) / ARM); beam.rotation.z = tilt; gov.rotation.y = t * 2.4;
    const end = Math.sin(tilt) * ARM; links.position.y = Y(PIVOT - end - .4);
    link(piston, a.set(X(-ARM), Y(.66), Z(0)), b.set(X(-ARM), links.position.y + .17 * U, Z(0)));
    link(conrod, a.set(X(WX - Math.sin(w) * CRANK), Y(WY + Math.cos(w) * CRANK), Z(.02)), b.set(X(Math.cos(tilt) * ARM), Y(PIVOT + end), Z(0)));
  };
  animate(0);
  return { group: g, animate };
}
