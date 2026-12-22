// Montaje del evento en la Sala de la Máquina: mobiliario de stands, clubes, catering y photocall. Las posiciones salen del plano
// (src/data/venue.ts); el contenido de cada puesto es una propuesta. Medidas del mobiliario en metros. Cada pieza mira a +z.
import * as THREE from 'three';
import { ACTIVITIES, BUFFETS, CATERING, HIGH_TABLES, PHOTOCALL, STANDS, type Rect } from '../data/venue';
import { bake, bent, boxCloth, cyl, group, light, mesh, picture, pipe, plain, rbox, RED, roundCloth, slab, surface, tone, turned, type V3 } from './materials3d';

export type Signs = { activities: string[][]; catering: string };
type Draw = (c: CanvasRenderingContext2D, W: number, H: number) => void;
const FONT = 'Inter, Arial, sans-serif', red = `#${RED.toString(16)}`;

function palette() {
  return {
    white: plain(0xe9e7e2, { roughness: .45 }), panel: plain(0x23262e, { roughness: .5 }), black: plain(0x17181a, { roughness: .4 }), rubber: plain(0x101010, { roughness: .9 }),
    gloss: plain(0x0c0d10, { roughness: .12 }), steel: plain(0xb9bcc0, { roughness: .3, metalness: .95 }), alu: plain(0xd2d4d6, { roughness: .42, metalness: .8 }), dark: plain(0x3b3d40, { roughness: .4, metalness: .8 }),
    wood: surface('wood', 0xb98a55, { roughness: .5 }), felt: surface('carpet', 0x5a5c61), blackCloth: surface('fabric', 0x24252a), whiteCloth: surface('fabric', 0xf1eee8),
    redCloth: surface('fabric', 0x9a0a1e, { roughness: .8 }, true), redCarpet: surface('carpet', 0xb8001f, { roughness: 1 }, true), red: new THREE.MeshStandardMaterial({ color: RED, roughness: .35 }),
    leaf: plain(0x3f6b3a, { roughness: .6, side: THREE.DoubleSide }), soil: plain(0x2b211a, { roughness: 1 }), china: plain(0xf6f4ef, { roughness: .18 }), food: plain(0xc99455, { roughness: .7 }), food2: plain(0x7d5a36, { roughness: .7 }), green: plain(0x6f9a4a, { roughness: .7 }),
    glassware: new THREE.MeshStandardMaterial({ color: tone(0xdfe9e8), transparent: true, opacity: .35, roughness: .04, metalness: .3 }), wine: plain(0xe0b45a, { roughness: .1 }), glow: light(1.5),
  };
}
type Mats = ReturnType<typeof palette>;

/* ── Gráficas ── */
const text = (c: CanvasRenderingContext2D, s: string[], x: number, y: number, px: number, max: number, align: CanvasTextAlign = 'left', color = '#fff') => {
  c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.font = `600 ${px}px ${FONT}`;
  px *= Math.min(1, max / Math.max(...s.map(l => c.measureText(l).width))); c.font = `600 ${px}px ${FONT}`; s.forEach((l, i) => c.fillText(l, x, y + i * px * 1.18));
};
const waves = (c: CanvasRenderingContext2D, W: number, H: number, color: string, n = 26) => { c.strokeStyle = color; c.lineWidth = H / 420; for (let i = 0; i < n; i++) { c.beginPath(); for (let x = 0; x <= W; x += W / 90) { const t = x / W, y = H * (.55 + .02 * i) + Math.sin(t * 5 + i * .12) * H * .16 * t + Math.sin(t * 11 - i * .2) * H * .05; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); } };
const fade = (c: CanvasRenderingContext2D, W: number, H: number, a: string, b: string) => { const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H); };
const wall = (label: string[], inverse = false): Draw => (c, W, H) => { fade(c, W, H, inverse ? '#f4f3f0' : '#1a1b1f', inverse ? '#cfcdc8' : '#3a3c42'); waves(c, W, H, inverse ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.16)'); text(c, label, W * .07, H * (label.length > 1 ? .16 : .12), H * .1, W * .86, 'left', inverse ? '#141414' : '#fff'); };
const track: Draw = (c, W, H) => {
  const s = c.createLinearGradient(0, 0, 0, H * .5); s.addColorStop(0, '#8e979f'); s.addColorStop(1, '#dfe3e6'); c.fillStyle = s; c.fillRect(0, 0, W, H); c.fillStyle = '#50534f'; c.beginPath(); c.moveTo(0, H * .46); for (let i = 0; i <= 12; i++) c.lineTo(W * i / 12, H * (.44 - .06 * Math.abs(Math.sin(i * 1.7)))); c.lineTo(W, H); c.lineTo(0, H); c.fill();
  const road = (k: number, f: string) => { c.fillStyle = f; c.beginPath(); c.moveTo(W * .5, H * .47); c.quadraticCurveTo(W * (.5 - k * .1), H * .7, W * (.5 - k), H); c.lineTo(W * (.5 + k), H); c.quadraticCurveTo(W * (.5 + k * .3), H * .7, W * .52, H * .47); c.fill(); };
  road(.5, '#e8e8e8'); road(.46, '#2b2d30'); c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const t = (i + .5) / 5, y = H * (.5 + t * t * .5); c.fillRect(W * .5 - 6 * t, y, 12 * t, 26 * t); }
};
const chart: Draw = (c, W, H) => {
  fade(c, W, H, '#15171b', '#262a31'); c.fillStyle = 'rgba(255,255,255,.08)'; for (const [x, y, w, h] of [[.04, .08, .56, .5], [.64, .08, .32, .5], [.04, .64, .92, .28]]) c.fillRect(W * x, H * y, W * w, H * h);
  c.strokeStyle = '#fff'; c.lineWidth = H / 90; c.beginPath(); for (let i = 0; i <= 20; i++) { const x = W * (.07 + .5 * i / 20), y = H * (.48 - .3 * (i / 20) - .05 * Math.sin(i * 1.4)); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
  c.lineWidth = H / 14; c.strokeStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(W * .8, H * .33, H * .16, 0, 7); c.stroke(); c.strokeStyle = '#fff'; c.beginPath(); c.arc(W * .8, H * .33, H * .16, -1.57, 2.4); c.stroke();
  for (let i = 0; i < 16; i++) { const h = H * (.06 + .15 * Math.abs(Math.sin(i * .9))); c.fillStyle = `rgba(255,255,255,${.35 + .4 * (i % 3) / 2})`; c.fillRect(W * (.07 + .055 * i), H * .89 - h, W * .035, h); }
};
const model: Draw = (c, W, H) => { fade(c, W, H, '#dfe1e3', '#9ea2a7'); c.strokeStyle = '#2a2c30'; c.lineWidth = H / 260; const R = H * .32; for (let i = 0; i < 12; i++) { c.beginPath(); c.ellipse(W / 2, H / 2, R * Math.abs(Math.cos(i * Math.PI / 12)), R, 0, 0, 7); c.stroke(); c.beginPath(); c.ellipse(W / 2, H / 2 + R * Math.sin((i - 6) * Math.PI / 12), R * Math.cos((i - 6) * Math.PI / 12), R * .12 * Math.cos((i - 6) * Math.PI / 12), 0, 0, 7); c.stroke(); } };

/* ── Mobiliario ── */
const tv = (m: Mats, w: number, art: Draw) => { const h = w * .5625, s = picture(w - .03, h - .03, art, true); s.position.z = .026; return group(0, 0, 0, 0, rbox(w, h, .045, m.gloss, 0, 0, 0, .008), s); };
function tvStand(m: Mats, w: number, art: Draw, y = 1.45) { const t = tv(m, w, art); t.position.y = y; return group(0, 0, 0, 0, t, pipe([0, .04, -.05], [0, y, -.05], .03, m.dark), rbox(.7, .025, .45, m.dark, 0, .014, -.03), rbox(.4, .02, .22, m.dark, 0, .95, .02)); }
function laptop(m: Mats, art: Draw = chart) { const s = picture(.32, .2, art, true); s.position.set(0, .115, .006); const lid = group(0, .012, -.11, 0, rbox(.34, .225, .008, m.alu, 0, .113, 0, .004), s); lid.rotation.x = -.28; return group(0, 0, 0, 0, rbox(.34, .015, .235, m.alu, 0, .008, 0, .006), slab(.29, .002, .1, m.rubber, 0, .0165, -.035), slab(.1, .002, .06, m.dark, 0, .0165, .065), lid); }
function counter(m: Mats, w: number, face: THREE.Material, label: string, ink = '#fff') { const s = picture(w - .2, .62, (c, W, H) => text(c, [label], W / 2, H / 2, H * .34, W * .8, 'center', ink), false); (s.material as THREE.MeshStandardMaterial).transparent = true; s.position.set(0, .55, .286); return group(0, 0, 0, 0, rbox(w, .94, .55, face, 0, .53, 0, .05), rbox(w - .08, .07, .47, m.black, 0, .035, 0), rbox(w + .08, .045, .63, m.wood, 0, 1.02, 0, .018), slab(w - .1, .012, .012, m.glow, 0, .985, .282), s); }
function stool(m: Mats) { const legs = [0, 1, 2, 3].map(i => { const a = i * Math.PI / 2 + .785; return pipe([Math.cos(a) * .12, .7, Math.sin(a) * .12], [Math.cos(a) * .22, 0, Math.sin(a) * .22], .012, m.dark); }), foot = mesh(new THREE.TorusGeometry(.19, .009, 8, 28).rotateX(Math.PI / 2), m.dark, 0, .25, 0); return group(0, 0, 0, 0, ...legs, foot, turned([[0, 0], [.17, 0], [.19, .02], [.19, .05], [.16, .07], [0, .06]], m.wood, 0, .69, 0)); }
function chair(m: Mats) { // silla plegable
  const p: THREE.Object3D[] = []; for (const s of [-1, 1]) p.push(bent([[s * .2, 0, .22], [s * .2, .43, -.08], [s * .2, .84, -.22]], .011, m.dark), pipe([s * .18, 0, -.24], [s * .18, .44, .17], .011, m.dark));
  const back = rbox(.38, .2, .02, m.black, 0, .74, -.19, .01); back.rotation.x = -.25; return group(0, 0, 0, 0, ...p, rbox(.4, .03, .38, m.black, 0, .45, 0, .014), back);
}
function rollup(m: Mats, art: Draw) { const s = picture(.85, 2, art); s.position.set(0, 1.08, .012); return group(0, 0, 0, 0, rbox(.9, .08, .2, m.alu, 0, .04, 0, .03), rbox(.87, .03, .03, m.alu, 0, 2.09, 0), slab(.85, 2, .004, m.white, 0, 1.08, .005), pipe([0, .06, -.04], [0, 2.08, -.02], .01, m.alu), s); }
function plant(m: Mats, h = 1.5) {
  const p: THREE.Object3D[] = [turned([[0, 0], [.17, 0], [.23, .42], [.24, .45], [.215, .45], [.205, .4], [0, .4]], m.white, 0, 0, 0), cyl(.205, .205, .02, m.soil, 0, .4, 0)];
  for (let i = 0; i < 26; i++) { // hojas curvadas alrededor del tallo
    const g = new THREE.PlaneGeometry(.13, .62, 4, 8), q = g.attributes.position; for (let k = 0; k < q.count; k++) { const t = q.getY(k) / .62 + .5, w = Math.sin(Math.PI * Math.min(1, t * .93 + .05)); q.setXYZ(k, q.getX(k) * w, t * .5 + .06 * Math.sin(t * 3), t * t * .4 - Math.abs(q.getX(k)) * .5); } g.computeVertexNormals();
    const l = mesh(g, m.leaf), t = i / 26; l.position.y = .42 + t * (h - .95); l.rotation.set(0, i * 2.4, 0); l.scale.setScalar(1.05 - t * .35); p.push(l);
  }
  p.push(pipe([0, .4, 0], [0, h - .45, 0], .014, m.food2)); return group(0, 0, 0, 0, ...p);
}
function brochures(m: Mats) { const p: THREE.Object3D[] = [rbox(.32, .02, .3, m.dark, 0, .012, 0), pipe([0, 0, -.06], [0, 1.45, -.1], .014, m.dark)]; for (let i = 0; i < 4; i++) { const t = group(0, .5 + i * .28, 0, 0, rbox(.25, .22, .012, m.alu, 0, 0, -.02), rbox(.215, .27, .012, i % 2 ? m.white : m.red, 0, .035, 0), rbox(.25, .06, .02, m.alu, 0, -.09, .015)); t.rotation.x = -.3; p.push(t); } return group(0, 0, 0, 0, ...p); }
function shelves(m: Mats) { // vitrina con prototipos
  const p: THREE.Object3D[] = [rbox(1, 2, .03, m.white, 0, 1, -.17)]; for (const s of [-1, 1]) p.push(rbox(.03, 2, .36, m.white, s * .5, 1, 0));
  for (let i = 0; i < 5; i++) { const y = .1 + i * .46; p.push(rbox(.98, .03, .34, m.white, 0, y, 0)); if (i) p.push(slab(.9, .008, .012, m.glow, 0, y - .02, .15)); if (i === 4) break; for (let k = 0; k < 3; k++) { const x = -.32 + k * .32, q = y + .015; switch ((i * 3 + k) % 5) { case 0: p.push(turned([[0, 0], [.07, 0], [.09, .1], [.05, .2], [.03, .24], [0, .24]], m.red, x, q, 0)); break; case 1: p.push(rbox(.17, .24, .1, m.black, x, q + .12, 0, .02)); break; case 2: p.push(mesh(new THREE.IcosahedronGeometry(.1, 0), m.alu, x, q + .09, 0)); break; case 3: p.push(rbox(.2, .05, .15, m.wood, x, q + .03, 0), mesh(new THREE.TorusGeometry(.07, .02, 12, 28), m.steel, x, q + .14, 0)); break; default: p.push(...[0, 1, 2, 3].map(b => rbox(.035, .2 + b % 2 * .03, .14, b % 2 ? m.white : m.dark, x - .06 + b * .04, q + .11, 0, .004))); } } }
  return group(0, 0, 0, 0, ...p);
}
function sofa(m: Mats, w = 1.5) { const n = Math.max(1, Math.round(w / .72)), p: THREE.Object3D[] = [rbox(w, .22, .75, m.felt, 0, .25, 0, .05), rbox(w, .5, .2, m.felt, 0, .52, -.3, .08)]; for (const s of [-1, 1]) p.push(rbox(.16, .42, .78, m.felt, s * w / 2, .37, 0, .07)); for (let i = 0; i < n; i++) { const c = (w - .18) / n; p.push(rbox(c - .01, .15, .58, m.felt, -w / 2 + .09 + c * (i + .5), .43, .06, .06)); } for (const x of [-1, 1]) for (const z of [-1, 1]) p.push(pipe([x * (w / 2 - .08), .15, z * .3], [x * (w / 2 - .04), 0, z * .34], .014, m.wood)); return group(0, 0, 0, 0, ...p); }
function coffeeTable(m: Mats) { return group(0, 0, 0, 0, turned([[0, 0], [.34, 0], [.35, .015], [.34, .03], [0, .03]], m.wood, 0, .38, 0, 40), ...[0, 1, 2].map(i => { const a = i * 2.09; return pipe([Math.cos(a) * .2, .38, Math.sin(a) * .2], [Math.cos(a) * .27, 0, Math.sin(a) * .27], .012, m.dark); }), rbox(.2, .012, .28, m.white, .05, .417, .02, .004), rbox(.2, .012, .28, m.red, -.02, .429, .03, .004)); }
function headset(m: Mats) { const strap = mesh(new THREE.TorusGeometry(.085, .012, 8, 28).rotateX(Math.PI / 2), m.rubber, 0, .07, -.07); strap.scale.set(1, 1.6, 1.15); return group(0, 0, 0, 0, rbox(.18, .1, .095, m.white, 0, .06, .05, .035), rbox(.15, .07, .02, m.gloss, 0, .06, .098, .009), strap); }
function podium(m: Mats, h: number, ...on: THREE.Object3D[]) { on.forEach(o => { o.position.y += h; }); return group(0, 0, 0, 0, rbox(.42, h, .42, m.white, 0, h / 2, 0, .012), slab(.4, .012, .4, m.glow, 0, .03, 0), ...on); }
// Focos de brazo en lo alto de la pared del stand.
const armLight = (m: Mats, x: number) => { const h = group(x, 2.86, .5, 0, cyl(.05, .07, .13, m.black, 0, 0, 0), cyl(.055, .055, .006, m.glow, 0, -.067, 0)); h.rotation.x = .5; return [bent([[x, 2.62, .02], [x, 2.88, .1], [x, 2.92, .48]], .012, m.black), h]; };

function racingRig(m: Mats) { // simulador: chasis de perfil, bacquet, volante, pedales y tres pantallas curvas. Se conduce hacia −z.
  const p: THREE.Object3D[] = []; for (const s of [-1, 1]) p.push(rbox(.05, .09, 1.55, m.dark, s * .27, .1, 0, .008), pipe([s * .27, .12, -.32], [s * .27, .74, -.24], .024, m.dark), ...[-.7, .7].map(z => cyl(.03, .035, .05, m.rubber, s * .27, .03, z)));
  for (const z of [-.72, -.32, .3, .72]) p.push(rbox(.54, .05, .06, m.dark, 0, .11, z, .008)); p.push(pipe([-.27, .74, -.24], [.27, .74, -.24], .024, m.dark));
  // bacquet: base, respaldo envolvente y orejeras
  const back = group(0, .34, .62, 0, rbox(.46, .82, .09, m.black, 0, .42, 0, .045), rbox(.26, .62, .05, m.felt, 0, .38, -.045, .025), rbox(.3, .16, .1, m.black, 0, .84, -.01, .045), ...[-1, 1].flatMap(s => { const w = rbox(.07, .52, .2, m.black, s * .235, .32, -.07, .035), e = rbox(.06, .17, .13, m.black, s * .17, .84, -.05, .028); w.rotation.y = s * .25; return [w, e]; }), ...[-.07, .07].map(x => rbox(.045, .5, .012, m.red, x, .45, -.075, .005))); back.rotation.x = .28;
  p.push(back, rbox(.4, .1, .5, m.felt, 0, .3, .35, .045), ...[-1, 1].map(s => rbox(.08, .17, .52, m.black, s * .23, .32, .35, .035)));
  const wheel = group(0, .86, -.12, 0, mesh(new THREE.TorusGeometry(.145, .017, 12, 40), m.rubber), rbox(.27, .035, .015, m.alu, 0, 0, 0), rbox(.035, .14, .015, m.alu, 0, -.07, 0), cyl(.045, .045, .03, m.red, 0, 0, .01).rotateX(Math.PI / 2)); wheel.rotation.x = -.3; p.push(wheel, pipe([0, .86, -.13], [0, .8, -.32], .03, m.black), rbox(.22, .16, .2, m.black, 0, .8, -.36, .03));
  const plate = rbox(.44, .02, .32, m.alu, 0, .2, -.68); plate.rotation.x = .5; p.push(plate, ...[-.12, 0, .12].map(x => { const q = rbox(.06, .15, .014, m.steel, x, .3, -.64, .005); q.rotation.x = -.35; return q; }), rbox(.09, .18, .12, m.black, .34, .56, .16, .02), pipe([.34, .64, .16], [.34, .76, .13], .008, m.steel), mesh(new THREE.SphereGeometry(.024, 14, 10), m.red, .34, .77, .13));
  for (const s of [-1, 0, 1]) { const t = tv(m, .74, track); t.position.set(s * .7, 1.12, -.72 + Math.abs(s) * .15); t.rotation.y = -s * .46; p.push(t); }
  p.push(pipe([0, .1, -.82], [0, 1.1, -.77], .03, m.dark), pipe([-.72, 1.1, -.64], [0, 1.1, -.78], .02, m.dark), pipe([.72, 1.1, -.64], [0, 1.1, -.78], .02, m.dark), rbox(.7, .04, .3, m.dark, 0, .04, -.82)); return group(0, 0, 0, 0, ...p);
}
function robotArm(m: Mats, a = .5, b = -1.25) { // seis ejes, articulado
  const joint = (r: number, w: number, y: number) => cyl(r, r, w, m.dark, 0, y, 0).rotateZ(Math.PI / 2), tool = group(0, .3, 0, 0, cyl(.035, .045, .09, m.dark, 0, .04, 0), rbox(.1, .03, .05, m.alu, 0, .1, 0), ...[-1, 1].map(s => rbox(.014, .09, .03, m.steel, s * .035, .155, 0, .004))); tool.rotation.x = 1.5;
  const fore = group(0, .46, 0, 0, joint(.06, .15, 0), turned([[.055, 0], [.05, .1], [.036, .3], [0, .3]], m.white, 0, 0, 0), joint(.045, .11, .3), tool); fore.rotation.x = -b;
  const up = group(0, .23, 0, 0, joint(.075, .19, 0), rbox(.09, .46, .1, m.white, .0, .23, 0, .04), fore); up.rotation.x = -a; return group(0, 0, 0, 0, turned([[0, 0], [.13, 0], [.13, .03], [.09, .05], [.085, .16], [0, .16]], m.white, 0, 0, 0), cyl(.075, .085, .09, m.dark, 0, .19, 0), up, bent([[.09, .1, -.05], [.14, .3, -.09], [.09, .5, -.12]], .01, m.rubber));
}
function rover(m: Mats) { const p: THREE.Object3D[] = [rbox(.36, .1, .56, m.alu, 0, .24, 0, .02), rbox(.3, .07, .34, m.black, 0, .32, .05, .015), rbox(.32, .008, .22, m.gloss, 0, .37, -.12, .003)]; for (const s of [-1, 1]) { p.push(bent([[s * .2, .24, .2], [s * .24, .3, 0], [s * .24, .13, -.26]], .012, m.dark)); for (const z of [-.26, 0, .26]) { p.push(cyl(.105, .105, .09, m.rubber, s * .27, .105, z, 20).rotateZ(Math.PI / 2), cyl(.055, .055, .1, m.alu, s * .27, .105, z, 12).rotateZ(Math.PI / 2)); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; const t = rbox(.095, .016, .02, m.rubber, s * .27, .105 + Math.cos(a) * .107, z + Math.sin(a) * .107, .004); t.rotation.x = a; p.push(t); } } } p.push(pipe([.08, .35, .2], [.08, .62, .2], .012, m.alu), rbox(.15, .06, .06, m.white, .08, .65, .2, .015), ...[-.04, .04].map(x => cyl(.018, .018, .02, m.gloss, .08 + x, .65, .235).rotateX(Math.PI / 2))); return group(0, 0, 0, 0, ...p); }
function drone(m: Mats) { const p: THREE.Object3D[] = [rbox(.16, .06, .22, m.black, 0, .12, 0, .028), mesh(new THREE.SphereGeometry(.028, 16, 12), m.gloss, 0, .085, .1)]; for (const x of [-1, 1]) for (const z of [-1, 1]) p.push(pipe([x * .05, .12, z * .06], [x * .21, .14, z * .19], .011, m.dark), cyl(.022, .022, .035, m.alu, x * .21, .155, z * .19), rbox(.24, .003, .02, m.dark, x * .21, .178, z * .19, .001), pipe([x * .21, .14, z * .19], [x * .22, 0, z * .2], .006, m.dark)); return group(0, 0, 0, 0, ...p); }

const clothTable = (m: Mats, w: number, d: number, cloth: THREE.Material, h = .76) => group(0, 0, 0, 0, boxCloth(w, d, h - .01, cloth), rbox(w + .03, .02, d + .03, cloth, 0, h - .005, 0, .009));
const flute = (m: Mats, x: number, y: number, z: number) => [turned([[0, 0], [.03, 0], [.03, .003], [.004, .008], [.004, .085], [.02, .11], [.026, .16], [.022, .2]], m.glassware, x, y, z, 14), turned([[0, .09], [.018, .112], [.023, .155], [0, .155]], m.wine, x, y, z, 12)];
const plate = (m: Mats, x: number, y: number, z: number, r = .11) => turned([[0, 0], [r * .6, 0], [r, .016], [r, .02], [r * .6, .006], [0, .006]], m.china, x, y, z, 26);
function chafing(m: Mats, food: THREE.Material) { const p: THREE.Object3D[] = [rbox(.36, .09, .56, m.steel, 0, .2, 0, .03), rbox(.33, .02, .53, food, 0, .245, 0, .01), ...[-.13, .13].map(z => cyl(.035, .035, .05, m.steel, 0, .035, z))]; for (const x of [-1, 1]) for (const z of [-1, 1]) p.push(pipe([x * .16, 0, z * .25], [x * .16, .2, z * .25], .008, m.steel)); const lid = mesh(new THREE.CylinderGeometry(.18, .18, .54, 28, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), m.steel, 0, 0, 0); const open = group(-.18, .25, 0, 0, group(.18, 0, 0, 0, lid)); open.rotation.z = 1.05; p.push(open, ...Array.from({ length: 15 }, (_, i) => mesh(new THREE.SphereGeometry(.035, 10, 8), food, -.11 + i % 3 * .11, .262, -.2 + Math.floor(i / 3) * .1))); return group(0, 0, 0, 0, ...p); }
function tray(m: Mats, kind: number) { const p: THREE.Object3D[] = [turned([[0, 0], [.2, 0], [.23, .015], [.23, .02], [0, .008]], kind % 2 ? m.wood : m.steel, 0, 0, 0, 36)]; p[0].scale.set(.85, 1, 1.25); for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) { const x = -.13 + i * .065, z = -.2 + j * .066; if ((x / .17) ** 2 + (z / .25) ** 2 > 1) continue; const s = (i + j + kind) % 2; if (kind % 3 === 0) p.push(cyl(.024, .026, .018, m.food, x, .02, z, 14), mesh(new THREE.SphereGeometry(.017, 10, 8), s ? m.red : m.green, x, .037, z)); else if (kind % 3 === 1) { const c = mesh(new THREE.TorusGeometry(.021, .011, 8, 14, 4.4), m.food, x, .022, z); c.rotation.set(Math.PI / 2, 0, i * 1.3 + j); p.push(c); } else p.push(rbox(.045, .02, .04, m.china, x, .02, z, .004), rbox(.043, .01, .038, s ? m.green : m.food2, x, .034, z, .003), rbox(.045, .014, .04, m.china, x, .046, z, .004)); } return group(0, 0, 0, 0, ...p); }
const urn = (m: Mats) => group(0, 0, 0, 0, turned([[0, 0], [.13, 0], [.13, .02], [.1, .05], [.115, .08], [.125, .36], [.1, .42], [.02, .45], [.02, .47], [.03, .49], [0, .5]], m.steel, 0, 0, 0, 32), cyl(.012, .012, .09, m.steel, 0, .13, .15).rotateX(Math.PI / 2), rbox(.02, .04, .02, m.black, 0, .16, .18, .006));
const cup = (m: Mats, x: number, y: number, z: number) => [turned([[0, 0], [.024, 0], [.036, .05], [.034, .05], [.022, .006], [0, .006]], m.china, x, y, z, 16), turned([[0, 0], [.045, .004], [.06, .012], [.045, .008], [0, .004]], m.china, x, y - .004, z, 18)];

/* ── Puestos ── */
function stand(m: Mats, i: number) { // origen: centro del suelo del stand; la pared trasera queda en −z y la parte abierta en +z
  const W = 3.5, D = 4, label = `Partner ${i + 1}`, light1 = i % 2 === 1, face = light1 ? m.white : m.panel, back = -D / 2 + .15, p: THREE.Object3D[] = [];
  p.push(rbox(W, .05, D, m.felt, 0, .025, 0, .01), ...[-1, 1].map(s => slab(.02, .052, D, m.alu, s * W / 2, .027, 0)), slab(W, .052, .02, m.alu, 0, .027, D / 2));
  const art = picture(W - .06, 2.5, wall([label], light1)); art.position.set(0, 1.33, back + .056); p.push(rbox(W, 2.6, .1, face, 0, 1.35, back, .01), art, rbox(W + .02, .06, .16, m.red, 0, 2.66, back, .01), ...armLight(m, -1).concat(armLight(m, 0), armLight(m, 1)).map(o => { o.position.z += back; return o; }));
  const side = i % 2 ? 1 : -1; p.push(rbox(.08, 1.1, 1.3, face, side * (W / 2 - .05), .6, back + .7, .01), rbox(.1, .03, 1.32, m.wood, side * (W / 2 - .05), 1.165, back + .7)); // lateral bajo
  const add = (o: THREE.Object3D, x: number, z: number, ry = 0) => { o.position.x = x; o.position.z = z; o.position.y += .05; o.rotation.y = ry; p.push(o); };
  const desk = counter(m, 1.25, light1 ? m.white : m.black, label, light1 ? '#141414' : '#fff'); const lt = laptop(m); lt.position.set(.25, 1.045, 0); lt.rotation.y = Math.PI; desk.add(lt, group(-.35, 1.045, .05, .3, rbox(.15, .012, .21, m.white, 0, .006, 0, .003), rbox(.15, .012, .21, m.red, .01, .018, .01, .003)));
  add(desk, .9, 1.1); add(stool(m), .9, .5);
  if (i === 0) { add(racingRig(m), -.72, -.35, .12); add(tvStand(m, .95, chart), 1.05, -1.35, -.15); }
  if (i === 1) { add(shelves(m), -1.1, -1.55); add(tvStand(m, 1.2, model), .25, -1.4); add(podium(m, 1, headset(m)), -.95, .7, .5); add(podium(m, .8, drone(m)), -.3, .1); add(plant(m), 1.35, -1.35); }
  if (i === 2) { add(sofa(m), -.75, -1.15); add(sofa(m, .8), -1.25, .35, Math.PI / 2); add(coffeeTable(m), -.45, -.1); add(tvStand(m, 1.1, chart), 1, -1.4, -.2); add(plant(m, 1.7), .28, -1.5); }
  if (i === 3) { const t = group(0, 0, 0, 0, rbox(1.7, .04, .7, m.wood, 0, .92, 0, .012), ...[-1, 1].flatMap(s => [-1, 1].map(z => pipe([s * .78, 0, z * .28], [s * .78, .91, z * .28], .02, m.black)))); [-.55, 0, .55].forEach((x, k) => { const o = k === 1 ? robotArm(m, .4) : laptop(m, k ? model : chart); o.position.set(x, .94, 0); t.add(o); }); add(t, -.65, -.1); for (const x of [-1.2, -.1]) add(stool(m), x, .55); add(tvStand(m, 1.3, model, 1.6), -.6, -1.4); add(brochures(m), 1.2, -1.2, -.3); }
  return group(0, 0, 0, 0, ...p);
}
function clubs(m: Mats) { const p: THREE.Object3D[] = []; [-1.35, 0, 1.35].forEach((x, i) => { const t = clothTable(m, 1.2, .7, i % 2 ? m.whiteCloth : m.blackCloth); t.position.set(x, 0, .45); const on = [[laptop(m, i % 2 ? model : chart), drone(m), laptop(m, model)][i], [brochureStack(m), brochureStack(m), headset(m)][i]]; on.forEach((o, k) => { o.position.set(-.28 + k * .55, .765, 0); t.add(o); }); p.push(t); for (const d of [-.3, .3]) { const c = chair(m); c.position.set(x + d, 0, -.25); c.rotation.y = d * .4; p.push(c); } }); return p; }
const brochureStack = (m: Mats) => group(0, 0, 0, 0, ...[0, 1, 2].map(i => { const b = rbox(.15, .03, .21, i === 1 ? m.red : m.white, -.18 + i * .18, .015, 0, .004); b.rotation.y = i * .12; return b; }));

export function setup(scene: THREE.Scene, signs: Signs, name: [string, string], letters: (withX: boolean) => THREE.Mesh): Rect[] {
  const m = palette(), all = new THREE.Group(), solid: Rect[] = [];
  const put = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; all.add(o); return o; };
  const block = (x: number, z: number, w: number, d: number) => solid.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);

  STANDS.forEach(({ x, side }, i) => {
    put(stand(m, i), x, 0, side * 4.1, side > 0 ? 0 : Math.PI); block(x, side * 2.25, 3.5, .14);
    const s = (lx: number, lz: number, w: number, d: number) => block(x + side * lx, side * (4.1 + lz), w, d); // girado 180° en los que miran al auditorio
    s(.9, 1.1, 1.3, .6); if (i === 0) s(-.72, -.4, 1.5, 1.9); if (i === 1) { s(-.95, .7, .5, .5); s(-.3, .1, .5, .5); s(-1.1, -1.5, 1, .5); } if (i === 2) { s(-.75, -1.15, 1.7, .9); s(-1.25, .35, .9, 1); s(-.45, -.1, .7, .7); } if (i === 3) s(-.65, -.1, 1.8, .8);
  });

  // Franja izquierda: cada zona mira a la sala (+x). Dentro de la zona, x local recorre la pared y z sale hacia la sala.
  ACTIVITIES.forEach(([x0, z0, x1, z1], i) => {
    const w = z1 - z0, zone = group(0, 0, 0, 0), art = picture(w - 1.1, 2.1, wall(signs.activities[i], i === 1)); art.position.set(0, 1.25, -1.5);
    zone.add(rbox(w - .2, .02, 3.4, m.felt, 0, .011, 0, .008), rbox(w - 1, 2.3, .08, i === 1 ? m.white : m.panel, 0, 1.16, -1.55, .01), art, ...[-1, 1].map(s => rbox(.06, 2.36, .12, m.alu, s * (w / 2 - .47), 1.18, -1.55, .01)));
    const add = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; zone.add(o); };
    const ad = (o: number): Draw => (c, W, H) => { fade(c, W, H, o ? '#ecebe8' : '#202227', o ? '#b9b8b4' : '#4a4d54'); waves(c, W, H, o ? 'rgba(0,0,0,.25)' : 'rgba(255,255,255,.25)', 34); text(c, signs.activities[i], W * .1, H * .13, H * .07, W * .8, 'left', o ? '#111' : '#fff'); c.fillStyle = red; c.fillRect(W * .1, H * .27, W * .22, H * .006); };
    if (i === 0) { clubs(m).forEach(o => zone.add(o)); block(-11.4, (z0 + z1) / 2, .9, 4.1); add(rollup(m, ad(1)), 1.75, 0, -1.2, -.2); add(plant(m, 1.6), -1.95, 0, -1.2); }
    if (i === 1) for (const s of [-1, 1]) { add(racingRig(m), s * 1.05, 0, -.1); block(-11.9, (z0 + z1) / 2 + s * 1.05, 1.9, 1.4); }
    if (i === 2) {
      for (const s of [-1, 1]) { const t = clothTable(m, 1.8, .8, m.blackCloth); add(t, s * 1.1, 0, .3); block(-11.55, (z0 + z1) / 2 - s * 1.1, 1, 1.9); const on: [THREE.Object3D, number][] = s < 0 ? [[robotArm(m), -.5], [laptop(m, model), .1], [robotArm(m, .1, -1.6), .6]] : [[drone(m), -.55], [rover(m), .05], [headset(m), .6]]; on.forEach(([o, x]) => { o.position.set(x, .765, 0); if (o.children.length > 20) o.scale.setScalar(.75); t.add(o); }); for (const d of [-.4, .4]) add(chair(m), s * 1.1 + d, 0, -.5, d * .3); }
      add(rover(m), 0, .02, 1.25, .6); add(rollup(m, ad(0)), 2.05, 0, -1.05, -.25);
    }
    put(zone, (x0 + x1) / 2 , 0, (z0 + z1) / 2, Math.PI / 2);
  });

  // Catering: moqueta, tres mesas de bufé contra la pared derecha y seis mesas altas vestidas.
  const [cx0, cz0, cx1, cz1] = CATERING; all.add(slab(cx1 - cx0 - .2, .014, cz1 - cz0 - .2, m.redCarpet, (cx0 + cx1) / 2 - .1, .007, (cz0 + cz1) / 2 - .1));
  BUFFETS.forEach(([x0, z0, x1, z1], b) => {
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, len = z1 - z0, t = clothTable(m, len, .8, m.blackCloth, .9), Y = .905; block(x, z, .85, len);
    const add = (o: THREE.Object3D, lx: number, lz = 0, ry = 0) => { o.position.set(lx, Y, lz); o.rotation.y = ry; t.add(o); };
    if (b === 1) { [-1.15, -.8].forEach(lx => add(urn(m), lx, -.1)); for (let i = 0; i < 12; i++) cup(m, -.35 + i % 6 * .14, Y + .004, -.12 + Math.floor(i / 6) * .16).forEach(o => t.add(o)); for (let i = 0; i < 12; i++) flute(m, .6 + i % 6 * .1, Y, -.15 + Math.floor(i / 6) * .12).forEach(o => t.add(o)); add(tray(m, 1), .85, .22, Math.PI / 2); }
    else { [-1.1, -.6].forEach((lx, i) => add(chafing(m, i ? m.food : m.food2), lx, 0, 0)); [-.05, .45, .95].forEach((lx, i) => add(tray(m, i + b), lx, .12, Math.PI / 2)); for (let i = 0; i < 10; i++) t.add(plate(m, 1.28, Y + i * .008, -.22)); for (let i = 0; i < 3; i++) t.add(turned([[0, 0], [.06, 0], [.02, .03], [.02, .14], [.14, .16], [.14, .165], [0, .165]], m.china, -.05 + i * .5, Y, -.24)), t.add(...[0, 1, 2, 3, 4].map(k => mesh(new THREE.SphereGeometry(.032, 10, 8), k % 2 ? m.food : m.red, -.05 + i * .5 + Math.cos(k * 1.26) * .08, Y + .195, -.24 + Math.sin(k * 1.26) * .08))); }
    put(t, x, 0, z, -Math.PI / 2);
  });
  HIGH_TABLES.forEach(([x, z], i) => {
    const Y = 1.115, cloth = i % 2 ? m.redCloth : m.whiteCloth, t = group(0, 0, 0, 0, roundCloth(.37, Y - .01, cloth), turned([[0, 0], [.38, 0], [.4, -.012], [.4, -.03]], cloth, 0, Y, 0, 40), plate(m, .17, Y, .1), ...cup(m, -.16, Y + .006, .14), ...flute(m, -.02, Y, -.2), ...flute(m, .12, Y, -.16));
    t.add(turned([[0, 0], [.045, 0], [.05, .06], [.03, .12], [.035, .13], [0, .13]], m.china, 0, Y, 0, 20)); for (let k = 0; k < 9; k++) { const a = k * 2.4, r = .02 + k * .006; t.add(pipe([0, Y + .1, 0], [Math.cos(a) * r, Y + .23 + k % 3 * .02, Math.sin(a) * r], .002, m.leaf, 5), mesh(new THREE.IcosahedronGeometry(.02, 1), k % 3 ? m.white : m.red, Math.cos(a) * r, Y + .24 + k % 3 * .02, Math.sin(a) * r)); }
    put(t, x, 0, z, i); block(x, z, .85, .85);
  });
  const hang = picture(3.2, .7, (c, W, H) => { c.fillStyle = '#141414'; c.fillRect(0, 0, W, H); text(c, [signs.catering], W / 2, H / 2, H * .5, W * .8, 'center'); }); put(hang, 13.78, 2.75, -.1, -Math.PI / 2); all.add(rbox(.03, .74, 3.24, m.black, 13.81, 2.75, -.1));

  // Photocall de 6 × 3 m contra el muro de la entrada, sobre estructura de truss y con las letras delante.
  const [px0, , px1, pz1] = PHOTOCALL, px = (px0 + px1) / 2, w = px1 - px0, art = picture(w - .3, 2.8, (c, W, H) => { fade(c, W, H, '#0b0b0d', '#1c1114'); waves(c, W, H, 'rgba(235,0,40,.55)', 34); text(c, name, W * .36, H * .19, H * .1, W * .5); });
  const pc = group(0, 0, 0, 0, rbox(w - .24, 2.86, .04, m.black, 0, 1.5, 0), art); art.position.set(0, 1.5, .024);
  const truss = (a: V3, b: V3, u: V3, v: V3) => { const at = (t: number, s: number, q: number): V3 => [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * t + u[k] * s * .11 + v[k] * q * .11) as V3; for (const s of [-1, 1]) for (const q of [-1, 1]) pc.add(pipe(at(0, s, q), at(1, s, q), .02, m.alu)); const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / .28); for (let i = 0; i < n; i++) for (const s of [-1, 1]) pc.add(pipe(at(i / n, s, i % 2 ? 1 : -1), at((i + 1) / n, s, i % 2 ? -1 : 1), .008, m.alu, 6), pipe(at(i / n, i % 2 ? 1 : -1, s), at((i + 1) / n, i % 2 ? -1 : 1, s), .008, m.alu, 6)); };
  for (const s of [-1, 1]) { truss([s * w / 2, 0, 0], [s * w / 2, 3.15, 0], [1, 0, 0], [0, 0, 1]); pc.add(rbox(.5, .03, .5, m.dark, s * w / 2, .015, 0)); } truss([-w / 2, 3.15, 0], [w / 2, 3.15, 0], [0, 1, 0], [0, 0, 1]);
  for (const x of [-2, 0, 2]) { const f = group(x, 3.02, .42, 0, cyl(.07, .09, .2, m.black, 0, 0, 0), cyl(.075, .075, .006, m.glow, 0, -.102, 0)); f.rotation.x = .55; pc.add(f, pipe([x, 3.12, .1], [x, 3.12, .42], .012, m.black)); }
  const logo = letters(true), ted = letters(false); logo.scale.set(.0052, .0052, .002); logo.position.set(-w * .5 + 1.3, 2.4, .05); ted.scale.setScalar(.0105); ted.position.set(-.2, .575, 1.45); pc.add(logo, ted, plant(m, 1.7)); pc.children[pc.children.length - 1].position.set(2.45, .015, .75);
  put(pc, px, 0, pz1 - .3, Math.PI); block(px, pz1 - .25, w + .3, .5); block(px + .2, pz1 - 1.75, 3.2, .7);

  // Dos lonas colgadas de las columnas del fondo, como en la foto de referencia.
  for (const x of [-9.5, 9.5]) { const b = picture(.8, 3.4, (c, W, H) => { c.fillStyle = '#0d0d0f'; c.fillRect(0, 0, W, H); waves(c, W, H, 'rgba(235,0,40,.35)', 20); c.translate(W / 2, H * .5); c.rotate(-Math.PI / 2); c.textBaseline = 'middle'; c.textAlign = 'left'; const px = W * .42; c.font = `900 ${px}px ${FONT}`; const a = c.measureText('TED').width, k = c.measureText('TED').width / 3; c.fillStyle = red; c.fillText('TED', -H * .43, 0); c.font = `900 ${px * .6}px ${FONT}`; c.fillText('x', -H * .43 + a, -px * .22); text(c, name, -H * .43 + a + k * .8, -px * .24, px * .42, H * .45); }); put(b, x, 3.7, -1.72); all.add(slab(.8, 3.4, .01, m.black, x, 3.7, -1.73), pipe([x - .45, 5.42, -1.72], [x + .45, 5.42, -1.72], .015, m.dark), pipe([x - .42, 1.98, -1.72], [x + .42, 1.98, -1.72], .015, m.dark)); }

  scene.add(bake(all));
  return solid;
}
