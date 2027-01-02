// The railway or the stream under a street that is a bridge (on-bridge.js): track on its ballast, and water. Both follow the land, which
// has already made room for them. In metres. No renderer in here.
import { hash } from '../noise.js';
import { objectOf } from '../objects.js';
import { dense, gap, solid, take } from './overbridges.js';

const UP = [0, 1, 0];
const GAUGE = 1.067, // as every railway in New Zealand
  SLEEPER = 2.1,
  BED = 4.6, // ballast
  FULL = 130; // sleepers are drawn this far from the bridge
const STONE = [0.5, 0.48, 0.45],
  WOOD = [0.62, 0.6, 0.57],
  STEEL = [0.45, 0.4, 0.37];

/** list: the lines to draw [{ p, w, k: 'rail' or 'water' }]; at: where the street crosses them */
export function drawBelow(o, list, at) {
  // no trees grow on the line or in the stream
  take(
    o,
    (k, x, z) => objectOf(k).rooted && list.some(r => gap(r.p, x, z) < r.w / 2 + (r.k === 'rail' ? 2 : 0.4)),
  );
  for (const [n, r] of list.entries()) {
    const P = dense(r.p);
    const side = P.map((_, i) => {
      const a = P[Math.max(0, i - 1)],
        c = P[Math.min(P.length - 1, i + 1)],
        l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l];
    });
    const spot = (i, w, up) => {
      const [x, z] = [P[i][0] + side[i][0] * w, P[i][1] + side[i][1] * w];
      return [x, o.G.low(x, z) + up, z];
    };
    const strip = (mat, i, w0, w1, up, col) =>
      solid(
        o,
        mat,
        [spot(i - 1, w0, up), spot(i - 1, w1, up), spot(i, w1, up), spot(i, w0, up)],
        UP,
        [w0, i * 2 - 2, w1, i * 2 - 2, w1, i * 2, w0, i * 2],
        col,
      );
    for (let i = 1; i < P.length; i++) {
      const away = Math.min(...at.map(q => Math.hypot(q.p[0] - P[i][0], q.p[1] - P[i][1])));
      if (away > 600) continue;
      if (r.k === 'water') {
        const [a, b] = [i - 1, i].map(k => (r.w / 2) * (0.85 + 0.3 * hash(k, 7)));
        solid(
          o,
          'water',
          [spot(i - 1, -a, 0.06), spot(i - 1, a, 0.06), spot(i, b, 0.06), spot(i, -b, 0.06)],
          UP,
          [-a, i * 2 - 2, a, i * 2 - 2, b, i * 2, -b, i * 2],
        );
        continue;
      }
      strip('conc', i, -BED / 2, BED / 2, 0.12 + (n % 5) * 0.004, STONE); // tracks side by side share their ballast
      for (const e of [-1, 1])
        strip('metal', i, (e * GAUGE) / 2 - 0.035, (e * GAUGE) / 2 + 0.035, 0.32, STEEL);
      if (away > FULL) continue;
      for (const f of [0.17, 0.5, 0.83]) {
        const A = spot(i - 1, 0, 0.2),
          B = spot(i, 0, 0.2),
          m = A.map((v, j) => v + (B[j] - v) * f),
          l = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1,
          t = [((B[0] - A[0]) / l) * 0.12, ((B[2] - A[2]) / l) * 0.12],
          c = [(side[i][0] * SLEEPER) / 2, (side[i][1] * SLEEPER) / 2],
          v = (e, g) => [m[0] + c[0] * e + t[0] * g, m[1], m[2] + c[1] * e + t[1] * g];
        solid(
          o,
          'precast',
          [v(-1, -1), v(1, -1), v(1, 1), v(-1, 1)],
          UP,
          [0, 0, SLEEPER, 0, SLEEPER, 0.24, 0, 0.24],
          WOOD,
        );
      }
    }
  }
}
