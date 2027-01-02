// Motorways: shoulders, the concrete barrier in the middle, guardrails and noise walls along the edges. What the map says about them is
// read in js/real/motorway.js. Heights are usual ones, not checked against a standard. In metres. No renderer in here.
import { slips } from '../street/slip-lanes.js';

const WALL = 3.6, // noise wall
  PANEL = 4,
  RAIL = 0.55, // from the kerb to the guardrail
  POST = 2.5;
const CONC = [0.8, 0.79, 0.76],
  BOARD = [0.62, 0.63, 0.6],
  STEEL = [0.72, 0.74, 0.76];
// half of a barrier seen from its end: out from the middle, and up
const SHAPE = [
  [0.3, 0.15],
  [0.3, 0.23],
  [0.17, 0.41],
  [0.1, 0.97],
  [0, 0.97],
];

/** draws a shape along the street. at(s): where its middle is; shape: [[across, up]] from one side over the top to the other */
function sweep(o, W, mat, S, at, shape, col) {
  let u = 0;
  for (let k = 1; k < S.length; k++) {
    const [s, e] = [S[k - 1], S[k]];
    let v = 0;
    for (let i = 1; i < shape.length; i++) {
      const [a, b] = [shape[i - 1], shape[i]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        P = [W(s, at(s) + a[0], a[1]), W(e, at(e) + a[0], a[1]), W(e, at(e) + b[0], b[1]), W(s, at(s) + b[0], b[1])];
      o.quad(mat, ...P, normal(P), [u, v, u + e - s, v, u + e - s, v + l, u, v + l], col);
      v += l;
    }
    u += e - s;
  }
}
function normal([a, b, , d]) {
  const p = [0, 1, 2].map(j => b[j] - a[j]),
    q = [0, 1, 2].map(j => d[j] - a[j]),
    n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]],
    l = Math.hypot(...n) || 1;
  return n.map(v => v / l);
}
/** the stretches of sa to sb, in steps, where ok(s) */
function stretches(sa, sb, step, ok) {
  const n = Math.max(1, Math.round((sb - sa) / step)),
    out = [];
  let on = null;
  for (let i = 0; i <= n; i++) {
    const s = sa + ((sb - sa) * i) / n;
    if (ok(s)) (on ||= out[out.push([]) - 1]).push(s);
    else on = null;
  }
  return out.filter(q => q.length > 1);
}

export const MWAY_STRIPS = {
  mbar({ o, W, X, sa, sb }) {
    const full = [...SHAPE, ...SHAPE.toReversed().slice(1).map(([x, y]) => [-x, y])];
    for (const S of stretches(sa, sb, 3, () => true)) sweep(o, W, 'conc', S, s => X(s), full, CONC);
  },
  mverge({ R, T, i, o, W, r, sa, sb, side }) {
    const ramp = (s, x) => {
      const [a, , b] = W(s, x, 0);
      return slips(R)?.at(a, b);
    };
    const open = q => q && !/^(mbar|bplat)$/.test(q.t),
      inside = i > 0 && i < T.length - 1;
    const edges = [open(T[i - 1]) && [0, 1], open(T[i + 1]) && [1, -1]].filter(Boolean); // the sides that traffic passes, and which way is away from it
    for (const [k, away] of edges) {
      const x = s => (k ? r(s).x1 : r(s).x0) + away * RAIL;
      for (const S of stretches(sa, sb, 2, s => ![-2, 0, 2].some(e => ramp(s + e, x(s))))) guardrail(o, W, S, x, -away);
    }
    if (inside || T[i + side]?.t === 'bplat' || T[i - side]?.t === 'bplat') return; // grass in the middle, or the way in to a station
    const out = s => (side < 0 ? r(s).x0 + 0.5 : r(s).x1 - 0.5);
    for (const S of stretches(sa, sb, PANEL, s => R.area?.beside(s, side) === 'suburb' && ![-4, 0, 4].some(e => ramp(s + e, out(s)))))
      wall(o, W, S, out);
  },
};

/** a steel rail with two ridges, on posts. to: which side the traffic is */
function guardrail(o, W, S, x, to) {
  const face = [
      [0.02, 0.6],
      [0.09, 0.65],
      [0.02, 0.73],
      [0.09, 0.81],
      [0.02, 0.86],
    ].map(([a, y]) => [a * to, y]),
    there = face,
    back = face.map(([a, y]) => [a - 0.012 * to, y]).reverse();
  const [f, b] = to > 0 ? [there, back] : [back, there];
  sweep(o, W, 'metal', S, x, f.toSorted(up(1)), STEEL);
  sweep(o, W, 'metal', S, x, b.toSorted(up(-1)), STEEL);
  for (let s = S[0] + 0.4; s < S.at(-1); s += POST) block(o, W, 'metal', s, x(s) - 0.08 * to, 0.06, 0.05, 0.1, 0.82, STEEL);
}
const up = e => (a, b) => (a[1] - b[1]) * e;

/** an upright block: half its size along and across the street, from y0 to y1 */
export function block(o, W, mat, s, x, hs, hx, y0, y1, col) {
  const c = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => [s + a * hs, x + b * hx]);
  const P = (q, y) => W(q[0], q[1], y);
  for (let i = 0; i < 4; i++) {
    const [a, b] = [c[i], c[(i + 1) % 4]],
      v = [P(a, y0), P(b, y0), P(b, y1), P(a, y1)],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = normal(v),
      m = W(s, x, y0),
      outward = n[0] * (v[0][0] + v[1][0] - 2 * m[0]) + n[2] * (v[0][2] + v[1][2] - 2 * m[2]) > 0;
    o.quad(mat, ...(outward ? v : v.toReversed()), outward ? n : n.map(q => -q), [0, y0, l, y0, l, y1, 0, y1], col);
  }
  const top = c.map(q => P(q, y1)),
    t = normal(top)[1] > 0 ? top : top.toReversed();
  o.quad(mat, ...t, [0, 1, 0], [0, 0, hx, 0, hx, hs, 0, hs], col);
}

/** a noise wall of concrete panels between posts */
function wall(o, W, S, x) {
  for (let k = 0; k < S.length; k++) {
    block(o, W, 'precast', S[k], x(S[k]), 0.17, 0.17, 0, WALL + 0.12, CONC);
    if (k) block(o, W, 'precast', (S[k] + S[k - 1]) / 2, x((S[k] + S[k - 1]) / 2), (S[k] - S[k - 1]) / 2 - 0.15, 0.08, 0, WALL, BOARD);
  }
}
