// The shapes surroundings are made of, one unit across and one unit high unless it says otherwise, so that whoever
// places one gives it its size. Trees have five versions, from close by to far off. Everything is drawn with the plain
// 'tint' material: colour comes from the points of the shape times the colour of each copy.
import * as T from 'three';
import { crown } from '../places/auckland-far.js';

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

/** conifers: whorls of boughs, each a line of small tufts, lighter towards the tips. tufts: along one bough. slim: width of each against its length */
function conifer(tiers, boughs, tufts, size, slim = 0.42) {
  const s = new Shape(),
    at = [],
    r = k => {
      const v = Math.sin(k * 91.7) * 43758.5;
      return v - Math.floor(v);
    };
  s.box(-0.035, 0.035, 0, 1.7, -0.035, 0.035, [0.1, 0.08, 0.06]);
  // boughs close to the trunk are too dense to see through, and dark
  const ring = (y, R) => Array.from({ length: 7 }, (_, i) => [Math.cos(i * 0.8976) * R, y, Math.sin(i * 0.8976) * R]),
    low = ring(0.3, 0.34),
    high = ring(1.1, 0.22);
  for (let i = 0; i < 7; i++) {
    const j = (i + 1) % 7;
    s.face([low[j], low[i], high[i], high[j]], [0.008, 0.013, 0.007]);
    s.face([high[j], high[i], [0, 1.85, 0]], [0.01, 0.016, 0.009]);
  }
  for (let i = 0; i < s.p.length / 3; i++) at.push(null);
  for (let t = 0, q = 0; t < tiers; t++) {
    const f = (t + 0.5) / tiers,
      y0 = 0.2 + 1.75 * f,
      R = (1 - f) ** 0.75 * (0.86 + 0.28 * r(t + 3)) + 0.05;
    for (let k = 0; k < boughs; k++) {
      const a = (k / boughs) * 6.283 + t * 1.9 + r(t * 31 + k) * 0.5,
        l = R * (0.8 + r(t * 17 + k * 3) * 0.32);
      for (let j = 0; j < tufts; j++, q++) {
        const e = (j + 0.6) / tufts,
          d = l * e,
          w = size * (0.7 + 0.6 * r(q)) * (1.15 - 0.45 * e) * (0.55 + 0.45 * R),
          b = a + (r(q + 7) - 0.5) * 0.7,
          y = y0 - 0.1 * e * (1 - f) + 0.07 * e * e + (r(q + 11) - 0.5) * 0.04,
          m = [Math.cos(b) * d, y, Math.sin(b) * d],
          u = [Math.cos(b), 0.1, Math.sin(b)],
          v = [-Math.sin(b), 0, Math.cos(b)],
          g = 0.8 * (0.22 + 0.78 * e ** 1.3) * (0.7 + 0.5 * r(q + 5)) * (0.65 + 0.45 * f);
        // two narrow sprays, one either side of the bough, like the teeth of a feather
        for (const h of [-1, 1]) {
          const out = [u[0] * 0.75 + v[0] * 0.66 * h, 0.12, u[2] * 0.75 + v[2] * 0.66 * h],
            side = [u[0] * -0.66 * h + v[0] * 0.75, 0, u[2] * -0.66 * h + v[2] * 0.75],
            P = [
              [m[0] - side[0] * w * slim, m[1] - w * 0.1, m[2] - side[2] * w * slim],
              [m[0] + side[0] * w * slim, m[1] + w * 0.1, m[2] + side[2] * w * slim],
              [m[0] + out[0] * w * 1.7, m[1] + out[1] * w * 1.7, m[2] + out[2] * w * 1.7],
            ];
          // facing up, whichever side it is on
          const up = (P[1][2] - P[0][2]) * (P[2][0] - P[0][0]) - (P[1][0] - P[0][0]) * (P[2][2] - P[0][2]) > 0;
          s.face(up ? P : [P[0], P[2], P[1]], [0.045 * g, 0.072 * g, 0.038 * g]);
          for (let n = 0; n < 3; n++) at.push([u[0], 0.55, u[2]]);
        }
      }
    }
  }
  const o = s.geo,
    N = o.attributes.normal;
  at.forEach((n, i) => {
    if (!n) return;
    const l = Math.hypot(...n);
    N.setXYZ(i, n[0] / l, n[1] / l, n[2] / l);
  });
  return o;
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
    bigwall: [walls(1, 5, 3, [0.5, 0.76], 0.45), walls(1, 5, 3, [0.5, 0.76], 0.45, true)],
    hip1: [hip(0.42)],
    hip2: [hip(0.335)],
    hip3: [hip(0.24)],
    gable: [gable()],
    gend: [gableEnds()],
    flat: [flat()],
    block: [new Shape().box(-0.5, 0.5, 0, 1, -0.5, 0.5).geo],
    car: [car()],
    tree_conifer: [conifer(44, 15, 24, 0.07), conifer(34, 11, 12, 0.11), conifer(16, 8, 4, 0.24, 0.45), conifer(8, 4, 2, 0.46, 0.7), conifer(6, 3, 1, 0.8, 0.7)],
    tree_palm: [palm(26), palm(17), palm(11), palm(8), palm(5)],
  };
  for (const k in LEAFY) S['tree_' + k] = [crown(LEAFY[k], 6400, 0.048, true), crown(LEAFY[k], 1900, 0.08, true), crown(LEAFY[k], 300, 0.17), crown(LEAFY[k], 64, 0.34), crown({ ...LEAFY[k], parts: LEAFY[k].parts.slice(0, 2).map(([x, y, z, r], i) => [x * 0.6, y, z * 0.6, i ? r : r * 1.25]) }, 22, 0.5)];
  return S;
}
