// Shapes for Auckland's houses and their front yards: windows, garage doors, fences, hedges and letterboxes.
// Windows and garage doors are 1 wide and 1 high, to be stretched to fit; x along the wall, z out of it. Fences are life size, x along them.
import * as T from 'three';
import { Bld } from '../../geoms.js';

const W = '#ffffff';
const one = B => [{ g: B.geo(), m: 'tint' }];
/** a frame with upright bars at xs and level ones at ys. w, h: about what it will be stretched to, so bars come out even */
function frame(w, h, xs, ys, { edge = 0.055, bar = 0.05, deep = 0.06 } = {}) {
  const B = new Bld(),
    [a, b] = [edge / w, edge / h];
  for (const s of [-1, 1]) B.box(s * (0.5 - a / 2), 0.5, deep / 2, a, 1, deep, W);
  for (const y of [b / 2, 1 - b / 2]) B.box(0, y, deep / 2, 1 - 2 * a, b, deep, W);
  for (const x of xs) B.box(x, 0.5, deep / 2 - 0.004, bar / w, 1 - 2 * b, deep - 0.008, W);
  for (const [y, x = 0, l = 1 - 2 * a, t = bar] of ys) B.box(x, y, deep / 2 - 0.008, l, t / h, deep - 0.016, W);
  return one(B);
}
function garagedoor(far) {
  const B = new Bld();
  B.box(0, 0.5, 0.01, 1, 1, 0.02, W);
  for (const s of [-1, 1]) B.box(s * 0.49, 0.5, 0.05, 0.02, 1, 0.1, '#d8d8d8');
  B.box(0, 0.985, 0.05, 1, 0.03, 0.1, '#d8d8d8');
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < (far ? 1 : 2); i++) B.box(0, (k + (far ? 0.5 : 0.27 + i * 0.46)) * 0.242, 0.03, 0.955, far ? 0.225 : 0.1, 0.025, W);
  return one(B);
}
function balusters() {
  const B = new Bld();
  for (let i = 0; i < 13; i++) B.box((i + 0.5) / 13 - 0.5, 0.5, 0, 0.022, 1, 0.03, W);
  return one(B);
}
/** 2 m of close-boarded fence, 1.7 m high */
function palings(far) {
  const B = new Bld();
  if (far) B.box(0, 0.85, 0, 2, 1.7, 0.03, W);
  else
    for (let i = 0; i < 14; i++) {
      const t = ['#ffffff', '#e4e2de', '#f2f0ec', '#d6d3cd'][(i * 5) % 4];
      B.box(-0.93 + i * 0.143, 0.85 + ((i * 7) % 3) * 0.008, (i % 2) * 0.006, 0.139, 1.7, 0.019, t);
    }
  for (const y of [0.35, 0.95, 1.5]) B.box(0, y, -0.045, 2, 0.05, 0.05, '#cfcbc4');
  return one(B);
}
/** 1.8 m of picket fence, 1 m high */
function pickets(far) {
  const B = new Bld();
  for (const y of [0.25, 0.75]) B.box(0, y, -0.03, 1.8, 0.07, 0.04, W);
  for (let i = 0; i < 12; i++) {
    const x = -0.825 + i * 0.15;
    B.box(x, 0.48, 0, 0.075, 0.9, 0.02, W);
    if (!far) B.box(x, 0.93, 0, 0.053, 0.053, 0.02, W, 0, 0, Math.PI / 4);
  }
  B.box(-0.9, 0.52, -0.03, 0.1, 1.04, 0.1, W);
  return one(B);
}
/** 2 m of flat-topped metal fence, 1.2 m high */
function rails(far) {
  const B = new Bld();
  for (const y of [0.12, 1.16]) B.box(0, y, 0, 2, 0.04, 0.03, W);
  for (let i = 0; i < 18; i++) B.box(-0.95 + i * 0.1118, 0.64, 0, 0.016, 1.02, 0.016, W);
  if (!far) B.box(-1, 0.6, 0, 0.05, 1.22, 0.05, W);
  return one(B);
}
/** 1 m of clipped hedge, 1.2 m high and 0.7 m deep: leaves standing off a dark core */
function hedge(n, size) {
  const B = new Bld(),
    r = k => {
      const s = Math.sin(k * 91.7 + 3.1) * 43758.5;
      return s - Math.floor(s);
    };
  B.box(0, 0.57, 0, 1, 1.14, 0.6, '#1c2a14');
  const p = [],
    nn = [],
    c = [],
    u = [],
    ix = [],
    col = new T.Color();
  for (let k = 0; k < n; k++) {
    const f = r(k * 7), // a third on top, the rest on the two long faces
      side = f < 0.27 ? 0 : f < 0.635 ? 1 : -1,
      x = r(k * 7 + 1) - 0.5,
      t = r(k * 7 + 2),
      bulge = 0.03 * Math.sin(x * 6.283 * 2) + 0.05 * r(k * 7 + 3),
      at = side ? [x, t * 1.17, side * (0.3 + bulge)] : [x, 1.14 + bulge, (t - 0.5) * 0.66],
      a = r(k * 7 + 4) * 6.283,
      tip = (r(k * 7 + 5) - 0.5) * 1.5,
      v1 = new T.Vector3(Math.cos(a), Math.sin(a), 0),
      v2 = new T.Vector3(-Math.sin(a) * Math.cos(tip), Math.cos(a) * Math.cos(tip), Math.sin(tip));
    if (!side) for (const v of [v1, v2]) v.set(v.x, v.z, v.y);
    const s = size * (0.7 + r(k * 7 + 6) * 0.6),
      N = new T.Vector3(x * 0.3, side ? 0.35 + (t - 0.5) * 0.3 : 1, side || (t - 0.5) * 0.5).normalize(),
      b = p.length / 3;
    col.set(['#4f6b32', '#5b7a3a', '#456030', '#68863f'][k % 4]).multiplyScalar(0.65 + 0.45 * (side ? t : 1));
    for (const [i, j] of [[-0.5, 0], [0, -0.24], [0.5, 0], [0, 0.24]]) {
      p.push(at[0] + (v1.x * i + v2.x * j) * s, at[1] + (v1.y * i + v2.y * j) * s, at[2] + (v1.z * i + v2.z * j) * s);
      nn.push(N.x, N.y, N.z);
      c.push(col.r, col.g, col.b);
      u.push(0, 0);
    }
    ix.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2);
  }
  const g = new T.BufferGeometry();
  for (const [name, a, w] of [['position', p, 3], ['normal', nn, 3], ['uv', u, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(a, w));
  g.setIndex(ix);
  const at = B.p.length / 3;
  B.add(g, W);
  for (let i = 0; i < c.length; i++) B.c[at * 3 + i] = c[i];
  return one(B);
}
function letterbox() {
  const B = new Bld();
  B.box(0, 0.5, 0, 0.09, 1, 0.09, '#8b8579');
  B.box(0, 1.1, 0, 0.3, 0.24, 0.38, W);
  B.box(0, 1.235, 0, 0.36, 0.03, 0.44, '#9a9a98');
  B.box(0, 1.15, 0.193, 0.23, 0.03, 0.01, '#1a1a1a');
  B.box(0, 1.05, 0.193, 0.09, 0.08, 0.01, '#333333');
  return one(B);
}

export function homeProps(P) {
  const far = { edge: 0.06, bar: 0.05 };
  const bars = [[-0.34, 0.33], [0, 0.35], [0.34, 0.33]];
  P.barswin = frame(1.75, 1.2, [-0.18, 0.18], bars.flatMap(([x, l]) => [0.34, 0.66].map(y => [y, x, l - 0.02, 0.024])), { deep: 0.07 });
  P.barswin_lo = frame(1.75, 1.2, [-0.18, 0.18], [[0.5]], far);
  P.aluwin = frame(1.9, 1.3, [-0.17, 0.17], [], { edge: 0.05, bar: 0.045, deep: 0.05 });
  P.aluwin1 = frame(0.9, 1.1, [], [[0.3]], { edge: 0.045, bar: 0.04, deep: 0.05 });
  P.garagedoor = garagedoor();
  P.garagedoor_lo = garagedoor(true);
  P.balusters = balusters();
  P.palings = palings();
  P.palings_lo = palings(true);
  P.pickets = pickets();
  P.pickets_lo = pickets(true);
  P.rails = rails();
  P.rails_lo = rails(true);
  P.hedge = hedge(900, 0.1);
  P.hedge_lo = hedge(230, 0.2);
  P.letterbox = letterbox();
}
