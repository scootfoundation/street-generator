// A side road with two carriageways where it meets the street: its median, lane lines, arrows, stop line, signals and the cars waiting there.
// The parts are worked out in js/real/side-roads.js. In metres. No renderer in here.
import { hash } from '../noise.js';
import { poleColour } from '../places/auckland-signage.js';

const LANE = 3.1;
const STOP = 6.4; // the stop line, out from the kerb of the main street
const REACH = 38; // how far up the side road any of this goes
const SOLID = 24; // lane lines are solid this far back from the stop line
const DARK = [0.3, 0.31, 0.32];
const UP = [0, 1, 0];

/** A: the arm. P: metres along, across and up, to the scene. k: where the main street's kerb is. side: which side of it */
export function sideLanes(o, R, A, { P, flat, k, side }) {
  if (!A.parts) return;
  const at = u => k + side * u, // u: metres up the side road
    box = (mat, s0, s1, u0, u1, y = 0.007) =>
      flat(mat, s0, s1, [Math.min(at(u0), at(u1)), Math.max(at(u0), at(u1))], y),
    parts = A.parts.map(q => ({ ...q, s: q.o / A.m, h: (q.n * LANE) / 2 })).sort((a, b) => a.s - b.s),
    far = P(0, at(REACH), 0),
    near = P(0, at(STOP), 0),
    l = Math.hypot(far[0] - near[0], far[2] - near[2]),
    D = [(far[0] - near[0]) / l, (far[2] - near[2]) / l]; // away from the main street
  for (const q of parts) {
    for (let i = 1; i < q.n; i++) {
      const s = q.s - q.h + i * LANE;
      if (q.to) box('white', s - 0.06, s + 0.06, STOP + 0.3, SOLID);
      for (let u = q.to ? SOLID + 7 : STOP + 4; u < REACH - 3; u += 10)
        box('white', s - 0.06, s + 0.06, u, u + 3);
    }
    if (!q.to) continue;
    box('white', q.s - q.h + 0.1, q.s + q.h - 0.1, STOP, STOP + 0.35);
    const said = q.turns.split('|');
    // the left lane, as its drivers see it, is on the side that is to their left as they face the main street
    const first = P(q.s - q.h, at(STOP), 0),
      last = P(q.s + q.h, at(STOP), 0),
      leftIsLow = (last[0] - first[0]) * D[1] - (last[2] - first[2]) * D[0] > 0;
    for (let i = 0; i < q.n; i++) {
      const s = q.s - q.h + (i + 0.5) * LANE,
        j = leftIsLow ? i : q.n - 1 - i;
      if (said.length === q.n) arrow(o, P(s, at(STOP + 7), 0.012), D, said[j]);
      const cars = (hash(s + k, i + q.o) * 3.4) | 0;
      for (let c = 0; c < cars; c++) {
        const p = P(s, at(STOP + 3.4 + c * 6.7), 0),
          r = hash(p[0], p[2]);
        o.at(
          r < 0.45 ? 'hybrid' : r < 0.7 ? 'suv' : r < 0.9 ? 'sedan' : 'van',
          p[0],
          0,
          p[2],
          -D[0],
          -D[1],
          1,
          [0.7, 0.72, 0.74],
        );
      }
    }
  }
  const [a, b] = parts,
    s0 = a.s + a.h,
    s1 = b.s - b.h;
  if (s1 - s0 < 0.7) return;
  isle(o, (s, u, y) => P(s, at(u), y), s0, s1, STOP + 0.8, REACH);
  const p = P((s0 + s1) / 2, at(STOP + 2), 0.15);
  o.at('signalmidside', p[0], 0.15, p[2], -D[1], D[0], 1, poleColour(p[0], p[2], R.where.nz));
}

/** straight on, or turning. The sheet of road paint has an arrow for straight on and one that bends right, turned over for left */
function arrow(o, p, D, said = '') {
  const way =
    /right/.test(said) && !/through/.test(said) ? 1 : /left/.test(said) && !/through/.test(said) ? -1 : 0;
  if (!said || said === 'none') return;
  const F = [-D[0], -D[1]],
    S = [-F[1], F[0]], // the driver's right
    w = way ? 0.85 : 0.5,
    h = way ? 2.9 : 1.7,
    v = (x, y) => [p[0] + S[0] * x * w + F[0] * y * h, p[1], p[2] + S[1] * x * w + F[1] * y * h],
    [l, r] = way ? (way > 0 ? [0.75, 1] : [1, 0.75]) : [0.5, 0.75],
    [b, t] = way ? [0, 0.5] : [0.5, 1];
  o.quad('decal', v(-1, -1), v(1, -1), v(1, 1), v(-1, 1), UP, [l, b, r, b, r, t, l, t]);
}

/** a raised median from u0 to u1 with a round end at u0: grass if it is wide enough, with paving at its end */
function isle(o, at, s0, s1, u0, u1) {
  const h = (s1 - s0) / 2,
    m = (s0 + s1) / 2,
    r = Math.min(h, 1.8),
    rows = [];
  for (let i = 0; i <= 6; i++) {
    const t = (i / 6) * (Math.PI / 2);
    rows.push([u0 + r * (1 - Math.cos(t)), h - r + r * Math.sin(t)]);
  }
  for (let u = u0 + r + 2; u < u1; u += 4) rows.push([u, h]);
  rows.push([u1, h]);
  const grass = h > 1.2;
  for (let i = 1; i < rows.length; i++) {
    const [u, w] = rows[i - 1],
      [v, x] = rows[i],
      mat = grass && u > u0 + r + 1 ? 'lawn' : 'conc';
    quad(o, mat, [at(m - w, u, 0.15), at(m + w, u, 0.15), at(m + x, v, 0.15), at(m - x, v, 0.15)], UP, [
      m - w,
      u,
      m + w,
      u,
      m + x,
      v,
      m - x,
      v,
    ]);
    for (const e of [-1, 1]) {
      const A = at(m + e * w, u, 0),
        B = at(m + e * x, v, 0),
        C = at(m, v + 2, 0),
        n = [B[2] - A[2], 0, A[0] - B[0]],
        l = Math.hypot(n[0], n[2]) || 1,
        k = n[0] * (A[0] - C[0]) + n[2] * (A[2] - C[2]) < 0 ? -1 : 1;
      const up = (p, y) => [p[0], y, p[2]],
        q = Math.max(0, w - 0.17),
        z = Math.max(0, x - 0.17);
      quad(
        o,
        'kerb',
        [up(A, -0.02), up(B, -0.02), up(B, 0.155), up(A, 0.155)],
        [(n[0] * k) / l, 0, (n[2] * k) / l],
        [0, u, 0, v, 0.17, v, 0.17, u],
        DARK,
      );
      quad(
        o,
        'kerb',
        [up(A, 0.155), up(B, 0.155), at(m + e * z, v, 0.155), at(m + e * q, u, 0.155)],
        UP,
        [0, u, 0, v, 0.17, v, 0.17, u],
        DARK,
      );
    }
  }
}
/** a four-sided face, wound so that it is seen from the side n points to */
function quad(o, mat, v, n, uv, c) {
  const e = (p, q) => [0, 1, 2].map(j => q[j] - p[j]),
    A = e(v[0], v[2]),
    B = e(v[1], v[3]),
    up =
      (A[1] * B[2] - A[2] * B[1]) * n[0] +
      (A[2] * B[0] - A[0] * B[2]) * n[1] +
      (A[0] * B[1] - A[1] * B[0]) * n[2];
  if (up < 0) {
    v = v.toReversed();
    uv = [3, 2, 1, 0].flatMap(j => [uv[j * 2], uv[j * 2 + 1]]);
  }
  o.quad(mat, ...v, n, uv, c);
}
