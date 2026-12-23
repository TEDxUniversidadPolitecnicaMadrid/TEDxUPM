// Materiales y piezas básicas de las salas 3D: texturas procedurales con relieve, a escala real, y fusión de mallas.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const RED = 0xeb0028;
// Los materiales llevan el color real del hall. La web va en grises con rojo TED (decisión del equipo): `tone` los pasa a gris.
const REAL_COLOR = false;
export const tone = (hex: number) => { const c = new THREE.Color(hex); if (REAL_COLOR) return c; const l = c.r * .2126 + c.g * .7152 + c.b * .0722; return c.setRGB(l * 1.02, l, l * .97); };

type Kind = 'tiles' | 'granite' | 'plaster' | 'wood' | 'fabric' | 'carpet' | 'brick' | 'roof';
const METRES: Record<Kind, number> = { tiles: 2.4, granite: .7, plaster: 4, wood: 1.6, fabric: .25, carpet: .5, brick: 3.2, roof: 3 };
// Generador con semilla: la sala sale igual en cada visita.
function random(seed: number) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

function paint(kind: Kind) {
  const N = 512, make = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  const a = make(), b = make(), c = a.getContext('2d')!, h = b.getContext('2d')!, r = random(kind.length * 97 + 11);
  const grey = (v: number, al = 1) => `rgba(${v},${v},${v},${al})`;
  c.fillStyle = grey(225); c.fillRect(0, 0, N, N); h.fillStyle = grey(128); h.fillRect(0, 0, N, N);
  // Manchas grandes y suaves, repetidas en los bordes para que no se vea la junta.
  const blots = (n: number, size: number, al: number) => { for (let i = 0; i < n; i++) { const x = r() * N, y = r() * N, s = size * (.5 + r()), v = r() < .5 ? 90 : 255; for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { if (x + dx + s < 0 || x + dx - s > N || y + dy + s < 0 || y + dy - s > N) continue; const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, s); g.addColorStop(0, grey(v, al)); g.addColorStop(1, grey(v, 0)); c.fillStyle = g; c.fillRect(x + dx - s, y + dy - s, s * 2, s * 2); } } };
  const specks = (n: number, size: number, al: number, bump = al) => { for (let i = 0; i < n; i++) { const x = r() * N, y = r() * N, s = 1 + r() * size, v = r() < .5 ? 40 : 255; c.fillStyle = grey(v, al * r()); c.fillRect(x, y, s, s); h.fillStyle = grey(v, bump * r()); h.fillRect(x, y, s, s); } };
  if (kind === 'tiles') {
    const T = N / 8; h.fillStyle = grey(40); h.fillRect(0, 0, N, N); c.fillStyle = grey(110); c.fillRect(0, 0, N, N);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = grey(190 + r() * 50); c.fillRect(i * T + 1, j * T + 1, T - 2, T - 2); h.fillStyle = grey(165 + r() * 14); h.fillRect(i * T + 1.5, j * T + 1.5, T - 3, T - 3); }
    blots(24, 90, .1); specks(5000, 2, .12, .05);
  } else if (kind === 'granite') { blots(20, 60, .02); specks(30000, 1.8, .4, .12); }
  else if (kind === 'plaster') { blots(30, 140, .03); specks(9000, 2, .05, .16); }
  else if (kind === 'wood') {
    for (let x = 0; x < N; x++) { const v = 205 + 14 * Math.sin(x * Math.PI * 14 / N + Math.sin(x * Math.PI * 4 / N) * 3) + r() * 22; c.fillStyle = grey(v, .55); c.fillRect(x, 0, 1, N); h.fillStyle = grey(v * .6, .3); h.fillRect(x, 0, 1, N); }
    blots(14, 120, .08);
  } else if (kind === 'brick') { // hiladas finas y una verdugada oscura cada 0,8 m
    for (let j = 0; j < 64; j++) for (let i = 0; i < 17; i++) { c.fillStyle = grey(196 + r() * 44); c.fillRect((i - j % 2 / 2) * 32, j * 8, 31, 7); }
    for (let j = 0; j < 4; j++) { c.fillStyle = grey(95, .8); c.fillRect(0, j * 128, N, 9); h.fillStyle = grey(60); h.fillRect(0, j * 128, N, 9); } blots(20, 120, .07);
  } else if (kind === 'roof') { // teja curva: canales verticales
    for (let x = 0; x < N; x++) { const v = Math.abs(Math.sin(x * Math.PI * 12 / N)); c.fillStyle = grey(130 + v * 100); c.fillRect(x, 0, 1, N); h.fillStyle = grey(v * 220); h.fillRect(x, 0, 1, N); }
    for (let j = 0; j < 8; j++) { c.fillStyle = grey(90, .35); c.fillRect(0, j * 64, N, 5); } blots(40, 70, .12);
  } else { // tejido y moqueta
    const s = kind === 'fabric' ? 4 : 3;
    for (let x = 0; x < N; x += s) for (let y = 0; y < N; y += s) { const v = ((x + y) / s % 2 ? 235 : 185) + r() * 20 - (kind === 'carpet' ? r() * 70 : 0); c.fillStyle = grey(v); c.fillRect(x, y, s, s); h.fillStyle = grey(v * .8); h.fillRect(x, y, s, s); }
  }
  const tex = (cv: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const map = tex(a); map.colorSpace = THREE.SRGBColorSpace;
  return { map, bumpMap: tex(b) };
}
const cache = new Map<Kind, ReturnType<typeof paint>>();
/** Pinta las texturas de una en una, cediendo el hilo entre ellas: al montar la sala ya están en caché y la página se bloquea menos. */
export async function warm(...kinds: Kind[]) {
  for (const k of kinds) if (!cache.has(k)) { cache.set(k, paint(k)); await new Promise(r => setTimeout(r)); }
}
/** La veta corre en horizontal en vez de en vertical. */
export const across = (m: THREE.MeshStandardMaterial) => { m.userData.across = true; return m; };
/** Material con textura. Al fusionar (`bake`) las UV se calculan en metros, así que el grano mide lo mismo en todas las piezas. */
export function surface(kind: Kind, color: number, o: THREE.MeshStandardMaterialParameters = {}, keep = false) {
  if (!cache.has(kind)) cache.set(kind, paint(kind));
  const m = new THREE.MeshStandardMaterial({ color: keep ? color : tone(color), roughness: .85, bumpScale: kind === 'tiles' ? 1.4 : .8, ...cache.get(kind)!, ...o });
  m.userData.metres = METRES[kind]; return m;
}
export const plain = (color: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: tone(color), roughness: .6, ...o });
export const light = (v = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v * .97) });
export const glass = () => new THREE.MeshStandardMaterial({ color: tone(0xa9c4bc), transparent: true, opacity: .2, roughness: .05, metalness: .2, side: THREE.DoubleSide, depthWrite: false });

export type V3 = [number, number, number];
export function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; }
export const slab = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
/** Caja con cantos redondeados: el brillo del canto es lo que quita el aspecto de bloque. */
export const rbox = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, r = .015) => mesh(new RoundedBoxGeometry(w, h, d, r > .03 ? 2 : 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z);
export const cyl = (r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 24) => mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m, x, y, z);
export const turned = (pts: [number, number][], m: THREE.Material, x: number, y: number, z: number, seg = 28) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), m, x, y, z);
/** Tubo recto entre dos puntos. */
export function pipe(a: V3, b: V3, r: number, m: THREE.Material, seg = 10) {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), o = mesh(new THREE.CylinderGeometry(r, r, p.distanceTo(q), seg), m);
  o.position.copy(p).add(q).multiplyScalar(.5); o.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, q.sub(p).normalize()); return o;
}
/** Tubo curvo que pasa por los puntos. */
export const bent = (pts: V3[], r: number, m: THREE.Material) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', .2), pts.length * 8, r, 8), m);
/** Tela que cae en pliegues desde un contorno (u de 0 a 1 → punto y normal hacia fuera). */
function drape(edge: (u: number) => [number, number, number, number], h: number, pleats: number, amp: number, m: THREE.Material) {
  const U = pleats * 8, V = 6, g = new THREE.PlaneGeometry(1, 1, U, V), p = g.attributes.position;
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const u = i / U, t = j / V, [x, z, nx, nz] = edge(u % 1), out = amp * (.25 + t * .9) * (1 + Math.sin(u * pleats * Math.PI * 2) + .4 * Math.sin(u * pleats * 1.0 * Math.PI * 4 + 1));
    p.setXYZ(j * (U + 1) + i, x + nx * out, h * (1 - t), z + nz * out);
  }
  g.computeVertexNormals(); const o = mesh(g, m); (m as THREE.MeshStandardMaterial).side = THREE.DoubleSide; return o;
}
export const roundCloth = (r: number, h: number, m: THREE.Material) => drape(u => { const a = -u * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, Math.cos(a), Math.sin(a)]; }, h, 16, .035, m);
export function boxCloth(w: number, d: number, h: number, m: THREE.Material) {
  const P = 2 * (w + d);
  return drape(u => { let s = u * P; if (s < d) return [w / 2, d / 2 - s, 1, 0]; s -= d; if (s < w) return [w / 2 - s, -d / 2, 0, -1]; s -= w; if (s < d) return [-w / 2, -d / 2 + s, -1, 0]; s -= d; return [-w / 2 + s, d / 2, 0, 1]; }, h, Math.round(P / .14), .012, m);
}
export function group(x: number, y: number, z: number, ry: number, ...parts: THREE.Object3D[]) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; if (parts.length) g.add(...parts); return g; }

/** Cartel o pantalla: lienzo dibujado sobre un plano que mira a +z. `lit`: emite luz (pantallas). */
export function picture(w: number, h: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, lit = false) {
  const cv = document.createElement('canvas'), k = 1024 / Math.max(w, h); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  const c = cv.getContext('2d')!, map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const go = () => { c.clearRect(0, 0, cv.width, cv.height); c.save(); draw(c, cv.width, cv.height); c.restore(); map.needsUpdate = true; };
  go(); document.fonts.ready.then(go);
  return mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshBasicMaterial({ map }) : new THREE.MeshStandardMaterial({ map, roughness: .55 }));
}

/** Fusiona las mallas quietas por material: cientos de piezas en unas pocas llamadas de dibujo. */
export function bake(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>(), p = new THREE.Vector3(), n = new THREE.Vector3();
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.Material, src = o.geometry as THREE.BufferGeometry, g = src.index ? src.toNonIndexed() : src.clone(); g.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const s = m.userData.metres as number | undefined, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    if (s) for (let i = 0; i < pos.count; i++) { // proyección por la cara dominante, en metros
      p.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i); const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
      if (ay > ax && ay > az) uv.setXY(i, p.x / s, p.z / s); else if (ax > az) uv.setXY(i, p.z / s, p.y / s); else uv.setXY(i, p.x / s, p.y / s);
      if (m.userData.across) uv.setXY(i, uv.getY(i), uv.getX(i));
    }
    const list = by.get(m); if (list) list.push(g); else by.set(m, [g]);
  });
  const out = new THREE.Group();
  by.forEach((gs, m) => { const o = new THREE.Mesh(mergeGeometries(gs), m), solid = !m.transparent && !(m instanceof THREE.MeshBasicMaterial); gs.forEach(g => g.dispose()); o.castShadow = solid; o.receiveShadow = solid; out.add(o); });
  return out;
}

/** Deja la escena lista sin bloquear la página: compila los shaders en segundo plano y saca la luz ambiente de la propia sala,
    fotografiada en 360° desde `at`. El entorno negro inicial evita compilar cada material dos veces (sin y con reflejos). */
export async function prepare(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, at?: V3, intensity = 1) {
  if (!at) { await r.compileAsync(scene, cam); return; }
  const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }), cube = new THREE.CubeCamera(.1, 60, rt), pm = new THREE.PMREMGenerator(r);
  cube.position.set(...at); let env = pm.fromCubemap(rt.texture); scene.environment = env.texture; scene.environmentIntensity = intensity;
  r.setRenderTarget(rt); const offscreen = r.compileAsync(scene, cam); r.setRenderTarget(null); await Promise.all([offscreen, r.compileAsync(scene, cam)]);
  for (let i = 0; i < 2; i++) { cube.update(r, scene); const next = pm.fromCubemap(rt.texture); env.dispose(); env = next; scene.environment = env.texture; } // 2 pasadas: un rebote de luz más
  rt.dispose(); pm.dispose();
}
