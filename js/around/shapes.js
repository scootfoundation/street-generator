// The shapes surroundings are made of, one unit across and one unit high unless it says otherwise, so that whoever
// places one gives it its size. Trees have five versions, from close by to far off. Everything is drawn with the plain
// 'tint' material: colour comes from the points of the shape times the colour of each copy.
import * as T from 'three';
import { crown } from '../places/auckland-far.js';
import { conifer } from './conifer.js';

const DARK = [0.06, 0.075, 0.09];
class Shape {
  p = [];
  n = [];
  c = [];
  i = [];
  /** a flat face, corners anticlockwise from outside */
  face(pts, col = [1, 1, 1]) {
    const [a, b, d] = pts.map(q => new T.Vector3(...q)),
      n = b.clone().sub(a).cross(d.clone().sub(a)).normalize(),
      k = this.p.length / 3;
    for (const q of pts) {
      this.p.push(...q);
      this.n.push(n.x, n.y, n.z);
      this.c.push(...col);
    }
    for (let j = 2; j < pts.length; j++) this.i.push(k, k + j - 1, k + j);
    return this;
  }
  box(x0, x1, y0, y1, z0, z1, col, under) {
    this.face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], col);
    this.face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], col);
    this.face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], col);
    this.face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], col);
    this.face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], col);
    if (under) this.face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], col);
    return this;
  }
  get geo() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array((this.p.length / 3) * 2), 2));
    g.setIndex(this.i);
    return g;
  }
}

/** four walls a little lower at the foot than the floor, with windows. rows: floors. along, across: windows on the long and short sides */
function walls(rows, along, across, [low, high], wide, bare) {
  const s = new Shape(),
    h = 0.5;
  s.face([[-h, -0.35, h], [h, -0.35, h], [h, 1, h], [-h, 1, h]]);
  s.face([[h, -0.35, -h], [-h, -0.35, -h], [-h, 1, -h], [h, 1, -h]]);
  s.face([[h, -0.35, h], [h, -0.35, -h], [h, 1, -h], [h, 1, h]]);
  s.face([[-h, -0.35, -h], [-h, -0.35, h], [-h, 1, h], [-h, 1, -h]]);
  for (let side = 0; side < 4; side++) {
    const n = side % 2 ? across : along;
    for (let r = 0; r < rows; r++)
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n - 0.5 + ((k * 7 + side * 3 + r) % 3 - 1) * 0.012,
          w = (wide / n) * (0.36 + ((k * 5 + side * 2) % 3) * 0.09),
          y0 = (r + low) / rows,
          y1 = (r + high) / rows;
        for (const [g, e, col] of bare ? [[0, 0.004, DARK]] : [[0.012, 0.004, [1.18, 1.18, 1.16]], [0, 0.007, DARK]]) {
          const a = u - w - g,
            b = u + w + g,
            o = h + e,
            q = [[a, y0 - g * 1.6], [b, y0 - g * 1.6], [b, y1 + g * 1.6], [a, y1 + g * 1.6]];
          s.face(q.map(([x, y]) => (side === 0 ? [x, y, o] : side === 2 ? [-x, y, -o] : side === 1 ? [o, y, -x] : [-o, y, x])), col);
        }
      }
  }
  return s.geo;
}

/** a hipped roof. k: how far in from each end its ridge starts, as a share of its length */
function hip(k) {
  const s = new Shape(),
    h = 0.5,
    a = [-h + k, 1, 0],
    b = [h - k, 1, 0],
    E = 0.0;
  s.face([[-h, E, h], [h, E, h], b, a]);
  s.face([[h, E, -h], [-h, E, -h], a, b], [0.97, 0.97, 0.97]);
  s.face([[h, E, h], [h, E, -h], b]);
  s.face([[-h, E, -h], [-h, E, h], a], [0.97, 0.97, 0.97]);
  s.face([[-h, E, -h], [h, E, -h], [h, E, h], [-h, E, h]], [0.5, 0.5, 0.5]);
  return s.geo;
}
function gable() {
  const s = new Shape(),
    h = 0.5;
  s.face([[-h, 0, h], [h, 0, h], [h, 1, 0], [-h, 1, 0]]);
  s.face([[h, 0, -h], [-h, 0, -h], [-h, 1, 0], [h, 1, 0]], [0.97, 0.97, 0.97]);
  return s.geo;
}
function gableEnds() {
  const s = new Shape(),
    h = 0.5;
  s.face([[h, 0, h], [h, 0, -h], [h, 1, 0]]);
  s.face([[-h, 0, -h], [-h, 0, h], [-h, 1, 0]]);
  return s.geo;
}
/** a flat roof behind a low upstand. Its height is in metres */
function flat() {
  const s = new Shape(),
    h = 0.5;
  s.box(-h, h, 0, 0.42, h - 0.012, h, [0.95, 0.95, 0.95]);
  s.box(-h, h, 0, 0.42, -h, -h + 0.012, [0.95, 0.95, 0.95]);
  s.box(-h, -h + 0.012, 0, 0.42, -h, h, [0.95, 0.95, 0.95]);
  s.box(h - 0.012, h, 0, 0.42, -h, h, [0.95, 0.95, 0.95]);
  s.face([[-h, 0.1, h], [h, 0.1, h], [h, 0.1, -h], [-h, 0.1, -h]], [0.86, 0.86, 0.86]);
  return s.geo;
}
function car() {
  const s = new Shape(),
    G = [0.05, 0.06, 0.07],
    K = [0.03, 0.03, 0.03];
  s.box(-0.48, 0.48, 0.02, 0.22, -0.42, 0.42, K);
  s.box(-0.5, 0.5, 0.18, 0.6, -0.5, 0.5);
  const q = (x0, x1, y, z) => [[x0, y, z], [x1, y, z], [x1, y, -z], [x0, y, -z]],
    lo = q(-0.4, 0.27, 0.6, 0.47),
    hi = q(-0.27, 0.08, 1, 0.37);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    s.face([lo[i], lo[j], hi[j], hi[i]], G);
  }
  s.face(hi);
  return s.geo;
}

function palm(n) {
  const s = new Shape(),
    c = [0.07, 0.11, 0.04];
  s.box(-0.05, 0.05, 0, 1.55, -0.05, 0.05, [0.2, 0.17, 0.13]);
  for (let k = 0; k < n; k++) {
    const a = k * 2.4,
      e = 0.35 + 0.65 * ((k * 0.618) % 1),
      d = [Math.cos(a), Math.sin(a)],
      w = 0.12,
      A = [0, 1.55, 0],
      B = [d[0] * 0.55, 1.62 + 0.3 * e, d[1] * 0.55],
      C = [d[0] * 1.02, 1.2 + 0.5 * e, d[1] * 1.02];
    for (const g of [-1, 1]) {
      const m = [B[0] - d[1] * w * g, B[1] - 0.08, B[2] + d[0] * w * g];
      s.face(g > 0 ? [A, m, B] : [A, B, m], c);
      s.face(g > 0 ? [B, m, C] : [B, C, m], c);
    }
  }
  return s.geo;
}

/** what each broad-leaved kind is made of; see KIND in places/auckland-far.js for how to read it */
const LEAFY = {
  round: {
    parts: [[0, 1.16, 0, 0.7], [0.5, 1.02, 0.22, 0.48], [-0.48, 1.08, -0.18, 0.5], [-0.06, 0.96, 0.52, 0.48], [0.12, 1, -0.52, 0.47], [0.05, 1.56, 0.04, 0.4]],
    flat: 0.96,
    leaf: ['#2f4223', '#384d28', '#293b22', '#43592f'],
  },
  broad: {
    parts: [[0, 1.12, 0, 0.64], [0.6, 1.06, 0.26, 0.45], [-0.58, 1.12, 0.14, 0.47], [0.14, 1.08, -0.58, 0.47], [-0.18, 1.02, 0.6, 0.45], [0.2, 1.48, 0.1, 0.42]],
    flat: 0.9,
    leaf: ['#36422b', '#3f4c31', '#2d3926', '#4c593a'],
  },
  airy: {
    parts: [[0, 1.3, 0, 0.6], [0.44, 1.08, 0.18, 0.44], [-0.42, 1.14, -0.16, 0.46], [0, 1, 0.46, 0.42], [0.06, 1.08, -0.46, 0.44], [0.02, 1.7, 0, 0.34]],
    flat: 1.04,
    leaf: ['#3e5629', '#48612e', '#354a24', '#536c36'],
  },
};

/** every shape by name: [close, near, middle, far, furthest]. A shape given once is used at every distance */
export function shapes() {
  const S = {
    wall: [walls(1, 3, 2, [0.34, 0.8], 0.62), walls(1, 3, 2, [0.34, 0.8], 0.62, true)],
    wall2: [walls(2, 3, 2, [0.3, 0.78], 0.62), walls(2, 3, 2, [0.3, 0.78], 0.62, true)],
    wall3: [walls(3, 5, 3, [0.3, 0.8], 0.55), walls(3, 5, 3, [0.3, 0.8], 0.55, true)],
    wall6: [walls(6, 6, 4, [0.3, 0.8], 0.6), walls(6, 6, 4, [0.3, 0.8], 0.6, true)],
    // tall ones, for a street imagined at a higher density
    tall7: [walls(7, 6, 4, [0.24, 0.8], 0.62), walls(7, 6, 4, [0.24, 0.8], 0.62, true)],
    tall12: [walls(12, 7, 5, [0.24, 0.8], 0.66), walls(12, 7, 5, [0.24, 0.8], 0.66, true)],
    tall20: [walls(20, 7, 6, [0.16, 0.86], 0.78), walls(20, 7, 6, [0.16, 0.86], 0.78, true)],
    bigwall: [walls(1, 5, 3, [0.5, 0.76], 0.45), walls(1, 5, 3, [0.5, 0.76], 0.45, true)],
    hip1: [hip(0.42)],
    hip2: [hip(0.335)],
    hip3: [hip(0.24)],
    gable: [gable()],
    gend: [gableEnds()],
    flat: [flat()],
    block: [new Shape().box(-0.5, 0.5, 0, 1, -0.5, 0.5).geo],
    car: [car()],
    tree_conifer: [conifer(36, 10, 26, 0.06), conifer(32, 9, 17, 0.085), conifer(18, 8, 6, 0.18), conifer(9, 5, 2, 0.34), conifer(6, 4, 1, 0.5)],
    tree_palm: [palm(26), palm(17), palm(11), palm(8), palm(5)],
  };
  for (const k in LEAFY) S['tree_' + k] = [crown(LEAFY[k], 6400, 0.048, true), crown(LEAFY[k], 2600, 0.068, true, 0.25), crown(LEAFY[k], 640, 0.115, false, 0.5), crown(LEAFY[k], 130, 0.22, false, 0.6), crown({ ...LEAFY[k], parts: LEAFY[k].parts.slice(0, 2).map(([x, y, z, r], i) => [x * 0.6, y, z * 0.6, i ? r : r * 1.25]) }, 26, 0.42, false, 0.7)];
  return S;
}
