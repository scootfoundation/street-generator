// Lit windows in the skyline after dark, for the path tracer. The walls of a landmark carry one window for each whole step of their
// picture across and up (see shape() in real/landmarks.js), so a lit one is a pane laid just in front of its place in that picture.
import { chance } from '../strewn.js';

const LIT = 0.2, // share of windows with a light on
  MOST = 60000, // panes in one group of landmarks; a larger group gets fewer
  OUT = 0.35; // metres in front of the wall
/** colour and strength of the light in a window: offices are close to neutral, homes warmer. 1 is a footpath under a street lamp */
export const TONES = [[0.5, 0.4, 0.27], [0.42, 0.29, 0.14], [0.62, 0.6, 0.54], [0.22, 0.16, 0.09]];

/** p, n, uv: the corners of walls, four to a wall. Returns, for each of TONES, { p, n, i } */
export function litWindows(p, n, uv) {
  const out = TONES.map(() => ({ p: [], n: [], i: [] }));
  const walls = [];
  let all = 0;
  for (let q = 0; q + 3 < p.length / 3; q += 4) {
    const [ub, v0, ua, , , va, , vb] = uv.slice(q * 2, q * 2 + 8);
    const from = Math.ceil(v0 + 1.2), // shops and lobbies at the foot are not part of this
      to = Math.floor(Math.min(va, vb) - 0.3),
      across = Math.round(ub - ua);
    if (across < 1 || to <= from) continue;
    walls.push({ q, from, to, across, v0, va });
    all += across * (to - from);
  }
  const share = Math.min(LIT, MOST / Math.max(1, all));
  for (const { q, from, to, across, v0, va } of walls) {
    const B = [0, 1, 2].map(k => p[q * 3 + k]),
      A = [0, 1, 2].map(k => p[q * 3 + 3 + k]),
      high = p[q * 3 + 7] - A[1],
      N = [0, 1, 2].map(k => n[q * 3 + 3 + k]);
    const id = Math.round(A[0]) * 0.37 + Math.round(A[2]) * 0.71,
      busy = 0.35 + 1.3 * chance(id, 4); // some buildings are nearly dark, others work late
    for (let f = from; f < to; f++) {
      const floor = chance(id, f, 7) < 0.1 ? 3 : 1; // now and then a whole floor is being cleaned
      for (let u = 0; u < across; u++) {
        if (chance(id + u * 1.7, f, 3) > share * busy * floor) continue;
        const o = out[Math.floor(chance(id + u, f, 5) * TONES.length)],
          s = o.p.length / 3;
        for (const [a, b] of [[0.2, 0.25], [0.8, 0.25], [0.8, 0.8], [0.2, 0.8]]) {
          const t = (u + a) / across;
          const y = A[1] + ((f + b - v0) / (va - v0)) * high;
          o.p.push(A[0] + (B[0] - A[0]) * t + N[0] * OUT, y, A[2] + (B[2] - A[2]) * t + N[2] * OUT);
          o.n.push(...N);
        }
        // turned to face outwards
        const face = (B[0] - A[0]) * N[2] - (B[2] - A[2]) * N[0] > 0;
        o.i.push(...(face ? [s, s + 1, s + 2, s, s + 2, s + 3] : [s, s + 2, s + 1, s, s + 3, s + 2]));
      }
    }
  }
  return out;
}
