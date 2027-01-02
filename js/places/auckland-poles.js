// New Zealand's street poles, as on Dominion Road: yellow signal poles with black boards edged in white, mast arms, tall galvanised
// lighting columns with flat LED heads, white sign posts, and timber power poles for the side streets. Models only; auckland-signage.js
// puts the signs on them. Sizes follow Auckland Transport's signal and lighting guides: 10 m columns, 5 m mast arms, 200 mm lenses.
import * as T from 'three';
import { Bld } from '../geoms.js';
import { bar } from '../ironwork.js';
import { lit, DIM, RED } from '../signals.js';
import { hash } from '../noise.js';
import { WIRES } from './auckland-signage.js';

const STEEL = '#a7acad';
const DARK = '#6d7376';
const BLACK = '#141617';
const DULL = ['#161111', '#15130e', '#0e1412']; // an arrow lens that is off shows next to nothing
const M = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);
const turned = h => new T.Matrix4().makeRotationY(h.turn).setPosition(h.x, h.y, h.z);

/** where the top of each pole is, for the signs fixed there */
export const TOP = { signal: 4.05, names: 5.2, lamp: 10, post: 3.1 };

/** a flat board with round corners, its face towards +z */
function board(w, h, r) {
  const s = new T.Shape();
  const a = w / 2;
  const b = h / 2;
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b);
  s.quadraticCurveTo(a, -b, a, -b + r);
  s.lineTo(a, b - r);
  s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b);
  s.quadraticCurveTo(-a, b, -a, b - r);
  s.lineTo(-a, -b + r);
  s.quadraticCurveTo(-a, -b, -a + r, -b);
  return s;
}
const face = (w, h, r) => new T.ShapeGeometry(board(w, h, r), 5);
const slab = (w, h, r, depth) => new T.ExtrudeGeometry(board(w, h, r), { depth, bevelEnabled: false, curveSegments: 5 });

/** a hood over a lens, open at the bottom: seen from inside and out */
function hood(B, m, x, y) {
  const v = new T.CylinderGeometry(0.117, 0.122, 0.2, 18, 1, true, Math.PI * 0.2, Math.PI * 1.6).rotateX(Math.PI / 2);
  const inside = v.clone();
  inside.index.array.reverse();
  const n = inside.attributes.normal.array;
  for (let i = 0; i < n.length; i++) n[i] *= -1;
  B.add(v, '#1b1d1e', m.clone().multiply(M(x, y, 0.27)));
  B.add(inside, '#0c0d0e', m.clone().multiply(M(x, y, 0.27)));
}

const PITCH = 0.3;
const row = k => PITCH - k * PITCH;
const column = h => (h.arrow ? -0.15 : 0);

/** three lenses, or six with the right-turn arrows beside them, on a black board with a white edge. k makes the one on a mast arm bigger */
function head(B, h) {
  const k = h.k || 1;
  const m = turned(h).scale(new T.Vector3(k, k, k));
  const w = h.arrow ? 0.76 : 0.46;
  const H = 1.1;
  const put = (g, c, x, y, z) => B.add(g, c, m.clone().multiply(M(x, y, z)));
  put(slab(w, H, 0.07, 0.008), '#1a1c1d', 0, 0, -0.01);
  put(face(w, H, 0.07), '#f0f1ee', 0, 0, 0.001);
  put(face(w - 0.05, H - 0.05, 0.05), BLACK, 0, 0, 0.004);
  for (const x of h.arrow ? [-0.15, 0.15] : [0]) {
    for (let i = 0; i < 3; i++) {
      const y = row(i);
      put(slab(0.27, 0.288, 0.03, 0.16), '#1b1d1e', x, y, 0.004);
      put(new T.CylinderGeometry(0.1, 0.1, 0.012, 22).rotateX(Math.PI / 2), x > 0 ? DULL[i] : DIM[i], x, y, 0.168);
      hood(B, m, x, y);
    }
  }
}

/** the clamp and two short arms that hold a head off its pole */
function bracket(B, h) {
  const r = Math.hypot(h.x, h.z);
  for (const y of [h.y - 0.4, h.y + 0.4]) {
    B.tube([0, y, 0], [h.x * (1 - 0.01 / r), y, h.z * (1 - 0.01 / r)], 0.018, BLACK, 6);
    B.add(new T.CylinderGeometry(0.098, 0.098, 0.045, 12), DARK, M(0, y, 0));
  }
}

/** an arrow to the reader's right, lit in every phase: turning right waits for a gap it never gets while the picture is taken */
function rightArrow(k = 1) {
  const B = new Bld();
  B.box(-0.01, 0, 0, 0.12 * k, 0.024 * k, 0.01, RED);
  for (const s of [-1, 1]) B.box(0.035 * k, s * 0.026 * k, 0, 0.08 * k, 0.024 * k, 0.01, RED, 0, 0, -s * 0.785);
  return B.geo();
}

const Q = Math.PI / 2;
// facing: -x is towards traffic on this side of the road, +x towards traffic from the other way, +z across the road, -z up the side street
const ARM = [
  { x: -0.25, y: 3.25, z: 0, turn: -Q },
  { x: 0.25, y: 3.25, z: 0, turn: Q },
  { x: 0, y: 3.25, z: 0.42, turn: 0, side: 1 },
  { x: -0.13, y: 5.98, z: 4.9, turn: -Q, arrow: 1, k: 1.15 },
  { x: 0.13, y: 5.98, z: 4.9, turn: Q, arrow: 1, k: 1.15 },
];
const PLAIN = [
  { x: -0.25, y: 3.25, z: 0, turn: -Q, arrow: 1 },
  { x: 0.25, y: 3.25, z: 0, turn: Q },
  { x: 0, y: 3.25, z: 0.42, turn: 0, side: 1 },
  { x: 0, y: 3.25, z: -0.42, turn: Math.PI, side: 1 },
];
/** on the end of a median: seen only by traffic along its own road, so the one on a side road goes by that road's lights */
const MEDIAN = [
  { x: -0.25, y: 3.25, z: 0, turn: -Q, arrow: 1 },
  { x: 0.25, y: 3.25, z: 0, turn: Q, arrow: 1 },
];
const PED = { x: 0, y: 2.33, z: 0.3 };

/** the two lamps for people crossing, and the push button under them */
function walk(B, button) {
  B.add(slab(0.3, 0.58, 0.03, 0.14), '#1a1c1d', M(0, PED.y, PED.z - 0.15));
  for (const y of [0.13, -0.13]) {
    B.box(0, PED.y + y, PED.z - 0.008, 0.23, 0.22, 0.004, '#0b0c0d');
    B.box(0, PED.y + y + 0.12, PED.z + 0.06, 0.27, 0.012, 0.15, '#1a1c1d');
    for (const s of [-1, 1]) B.box(s * 0.13, PED.y + y + 0.02, PED.z + 0.05, 0.01, 0.2, 0.12, '#1a1c1d');
  }
  for (const y of [-0.2, 0.2]) B.tube([0, PED.y + y, 0], [0, PED.y + y, PED.z - 0.14], 0.016, BLACK, 6);
  if (!button) return;
  B.add(slab(0.12, 0.25, 0.045, 0.07), '#1b1d1f', M(0, 1.06, 0.085));
  const disc = (r, c, y, z) => B.add(new T.CylinderGeometry(r, r, 0.012, 18).rotateX(Q), c, M(0, y, z));
  disc(0.042, '#e9ebea', 1.115, 0.158);
  B.box(0, 1.108, 0.166, 0.012, 0.045, 0.004, '#15181a');
  for (const s of [-1, 1]) B.box(s * 0.01, 1.13, 0.166, 0.011, 0.032, 0.004, '#15181a', 0, 0, s * 0.75);
  disc(0.03, '#b9bec0', 1.005, 0.16);
}

/** the yellow part of a signal pole: paint that has worn and rusted near the ground. Its own colour is laid over this */
function paintedPole(h) {
  const g = new T.CylinderGeometry(0.083, 0.086, h, 14, 40).translate(0, h / 2, 0);
  const B = new Bld().add(g, '#fff');
  B.add(new T.CylinderGeometry(0.09, 0.09, 0.07, 14), '#fff', M(0, h - 0.035, 0));
  const c = new T.Color();
  for (let i = 0; i < B.p.length; i += 3) {
    const [x, y, z] = [B.p[i], B.p[i + 1], B.p[i + 2]];
    const low = Math.max(0, 1 - y / 1.5);
    const spot = hash(Math.round(Math.atan2(z, x) * 4) + 3, Math.round(y * 9));
    c.setRGB(1, 1, 1).multiplyScalar(0.9 + 0.1 * spot);
    if (spot > 0.93 - low * 0.35) c.multiply(new T.Color(0.62, 0.5, 0.5));
    if (y < 0.06) c.multiplyScalar(0.5);
    B.c.splice(i, 3, c.r, c.g, c.b);
  }
  return B.geo();
}

function signal(heads, arm, people = true) {
  const B = new Bld();
  B.add(new T.CylinderGeometry(0.15, 0.17, 0.03, 14), '#77777a', M(0, 0.01, 0));
  for (const h of heads) {
    head(B, h);
    if (h.y < 4) bracket(B, h);
  }
  if (arm) {
    bar(B, [[0, 4.95, 0], [0, 5.4, 0.55], [0, 5.72, 1.6], [0, 5.92, 3.1], [0, 5.98, 4.95]], 0.07, 0.042, STEEL, 12, 26);
    B.add(new T.CylinderGeometry(0.11, 0.11, 0.34, 14), DARK, M(0, 5, 0));
    B.add(new T.CylinderGeometry(0.06, 0.06, 1.42, 12), '#d7a236', M(0, 6.02, 4.9)); // the heads hang on a short yellow stub
  } else {
    B.tube([0, 3.9, 0], [0, TOP.names, 0], 0.03, STEEL, 10);
  }
  if (people) walk(B, true);
  return [
    { g: B.geo(), m: 'plain' },
    { g: paintedPole(TOP.signal), m: 'tint' },
  ];
}

/** a flat LED street light at the end of an arm that points along +z. Its glass is the colour glow.js knows as a lamp */
export function led(B, y, z, k = 1, c = '#9ea4a6') {
  const g = new T.BoxGeometry(0.3 * k, 0.08, 0.66 * k, 4, 1, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getZ(i) / (0.66 * k) + 0.5; // 0 where it joins the arm
    const wide = 0.36 + 0.64 * Math.min(1, t * 2.4) - 0.22 * Math.max(0, t - 0.8) * 5 * Math.abs(p.getX(i) / (0.15 * k));
    p.setX(i, p.getX(i) * wide);
    if (p.getY(i) > 0) p.setY(i, 0.05 - 0.05 * t * t);
  }
  g.computeVertexNormals();
  B.add(g, c, M(0, y, z + 0.3 * k));
  B.box(0, y - 0.043, z + 0.38 * k, 0.2 * k, 0.012, 0.36 * k, '#f5f2df');
  B.add(new T.CylinderGeometry(0.036, 0.04, 0.075, 10), '#4b5154', M(0, y + 0.07, z + 0.14 * k)); // the cell that turns it on at dusk
}

/** a 10 m column that bends out over the road. from = where it starts: on the ground, or on top of a signal pole */
function column10(from) {
  const B = new Bld();
  const r = from ? 0.084 : 0.088;
  if (!from) {
    B.tube([0, 0, 0], [0, 2.3, 0], 0.108, STEEL, 14);
    B.add(new T.CylinderGeometry(0.088, 0.108, 0.14, 14), STEEL, M(0, 2.37, 0));
    B.add(new T.CylinderGeometry(0.2, 0.22, 0.03, 16), '#77777a', M(0, 0.01, 0));
    B.box(-0.1, 0.75, 0, 0.022, 0.42, 0.1, '#989da0');
    for (const y of [0.57, 0.93]) B.box(-0.113, y, 0, 0.006, 0.02, 0.02, DARK);
  }
  const y0 = from || 2.4;
  bar(B, [[0, y0, 0], [0, 5.4, 0], [0, 7.7, 0], [0, 8.75, 0.3], [0, 9.45, 0.98], [0, 9.83, 1.85], [0, 9.98, 2.6]], r, 0.034, STEEL, 12, 44);
  led(B, 9.99, 2.58);
  if (from) B.add(new T.CylinderGeometry(0.098, 0.098, 0.12, 14), DARK, M(0, from, 0));
  return [{ g: B.geo(), m: 'metal2' }];
}

function signpost() {
  const B = new Bld();
  B.tube([0, 0, 0], [0, TOP.post, 0], 0.03, '#eceeec', 10);
  B.add(new T.SphereGeometry(0.031, 10, 5, 0, 6.3, 0, Q), '#d5d8d6', M(0, TOP.post, 0));
  B.add(new T.CylinderGeometry(0.075, 0.09, 0.02, 12), '#7c7b77', M(0, 0.008, 0));
  return [{ g: B.geo(), m: 'plain' }];
}

/** timber pole with a cross arm and a street light: wires run along z, the road is on the +x side */
function powerpole() {
  const B = new Bld();
  const wood = '#82786b';
  B.tube([0, 0, 0], [0, 9.2, 0], 0.16, wood, 12, 0.115);
  for (const z of [-0.13, 0.13]) {
    B.box(0, 8.6, z, 2.2, 0.11, 0.08, '#5f574d');
    for (const s of [-1, 1]) B.tube([s * 0.62, 8.56, z], [0, 7.95, z * 0.9], 0.014, '#7d8385', 5);
  }
  for (const [x, y] of WIRES) {
    B.add(new T.CylinderGeometry(0.016, 0.016, 0.1, 6), DARK, M(x, 8.69, 0));
    for (const [r, d] of [[0.05, 0.03], [0.04, 0.07], [0.028, 0.1]]) B.add(new T.CylinderGeometry(r, r * 1.15, 0.035, 10), '#d9d6cc', M(x, y - 0.1 + d, 0));
  }
  B.box(-0.15, 7.5, 0, 0.12, 0.3, 0.2, '#9aa0a2');
  B.tube([-0.14, 0.1, 0.05], [-0.13, 7.4, 0.05], 0.022, '#8d9294', 6);
  B.box(0.155, 1.9, 0, 0.006, 0.16, 0.1, '#d8d9d4');
  const L = new Bld();
  bar(L, [[0, 7.3, 0.1], [0, 7.62, 0.7], [0, 7.78, 1.5], [0, 7.82, 2]], 0.026, 0.022, STEEL, 8, 14);
  L.tube([0, 7.75, 0.1], [0, 7.7, 0.95], 0.01, STEEL, 5);
  led(L, 7.83, 1.98, 0.8);
  return [
    { g: B.geo(), m: 'plain' },
    { g: L.geo().rotateY(Q), m: 'metal2' },
  ];
}

export function poleProps(P) {
  P.signalnz = signal(ARM, true);
  P.signalnz0 = signal(PLAIN, false);
  P.signalmid = signal(MEDIAN, false, false);
  P.signalmidside = signal(MEDIAN, false, false);
  P.siglampnz = column10(3.98);
  P.lampnz = column10(0);
  P.signpost = signpost();
  P.powerpole = powerpole();
  const B = new Bld();
  walk(B, false);
  P.signalpednz = [{ g: B.geo(), m: 'plain' }];
  const lens = (k, h) => {
    const s = h.k || 1;
    return [new T.CylinderGeometry(0.1, 0.1, 0.014, 22).rotateX(Q).scale(s, s, 1), column(h) * s, row(k) * s, 0.172 * s];
  };
  const ped = side => [{ ...PED, turn: 0, side }];
  const arrows = heads =>
    heads
      .filter(h => h.arrow)
      .map(h => ({ ...h, g: rightArrow(h.k), c: RED, at: [0.15 * (h.k || 1), row(0) * (h.k || 1), 0.182 * (h.k || 1)] }));
  P.signalnz.lit = lit(ARM, lens, ped(1), arrows(ARM));
  P.signalnz0.lit = lit(PLAIN, lens, ped(1), arrows(PLAIN));
  P.signalmid.lit = lit(MEDIAN, lens, [], arrows(MEDIAN));
  const side = MEDIAN.map(h => ({ ...h, side: 1 }));
  P.signalmidside.lit = lit(side, lens, [], arrows(side));
  P.signalpednz.lit = lit([], null, ped(0));
}
