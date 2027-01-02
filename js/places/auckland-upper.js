// What collects above the verandahs of an old shopping street: heat pumps and their trunking, dishes, aerials, chimneys,
// kitchen flues and the odd storey added behind the parapet. Decided by position alone. No renderer in here.
import { hash as hash2 } from '../noise.js';
import { rod } from '../lightrail.js';
const PALE = [0.66, 0.66, 0.63], DARK = [0.03, 0.03, 0.033], STEEL = [0.42, 0.43, 0.43], ALLOY = [0.55, 0.56, 0.56];
const CLAD = [[0.05, 0.055, 0.06], [0.2, 0.21, 0.2], [0.42, 0.4, 0.36], [0.16, 0.2, 0.21]];
const NORTH = [0, -1]; // which way a dish looks: streets are laid out with north up the map
const POT = [0.42, 0.17, 0.09];

/** how much taller than the plain pattern a building is: its walls, a storey at a time, and its parapet */
export const grown = (O, k) => ({ storey: (hash2(O[0] * 0.37, O[1] * 0.53) - 0.35) * 0.55, parapet: hash2(O[1] * 0.41, O[0] * 0.29 + k) * 0.55 });

/**
 * K: the building's kit (see auckland.js). b: { w, dr: depth of the main roof, H0, top, par: heights of the first floor,
 * the roof edge and the top of the parapet, sides: [face, width, bays, cut corner],
 * taken: signs already on the wall, brick, flat, corner, floors, pumps: may heat pumps hang here, stacks: may it have chimneys, tone: chimney colour }
 */
export function upperLife(o, K, b) {
  const { F, P, box, inst } = K, { w, dr, H0, top, par } = b, z = k => hash2(F.ox * 1.3 + F.oz * 0.7, k + 200);
  // heat pumps hang on brackets under the windows, clear of the signs along the verandah, with white trunking up to the room
  if (b.floors > 1 && b.pumps)
    b.sides.forEach(([f, W, n, cut], j) => {
      if (cut) return;
      const uw = W / n;
      for (let i = 0; i < n; i++) {
        const h = k => hash2(f.ox * 1.7 + i * 3.1, f.oz * 1.1 + k + j), left = h(1) < 0.5, u = i * uw + (left ? 0.95 : uw - 0.95);
        if (h(2) > 0.36 || uw < 3.4 || b.taken.some(p => near(p, P(f, u, 0), 2.7))) continue;
        const v = H0 + 0.02;
        for (const g of [-0.25, 0.25]) box(f, u + g, v - 0.03, 0, 0.05, 0.05, 0.46, STEEL);
        inst('heatpump', f, u, v, 0.28, 0.95, 0.95, 1, h(3) < 0.75 ? PALE : [0.5, 0.49, 0.44]);
        const e = u + (left ? -0.36 : 0.36) * 0.9;
        box(f, e, v + 0.5, 0, 0.075, 1.4, 0.055, PALE);
        box(f, e, H0 + 1.9, 0, 0.14, 0.1, 0.07, PALE);
      }
    });
  // chimneys close enough to the front to clear the parapet
  const roof = top + 0.2;
  let tv = null;
  if (!b.flat && b.stacks)
    for (const [k, u] of [[1, w * 0.18], [2, w * 0.82], [3, w * 0.5]]) {
      if (z(k) > (w > 11 ? 0.36 : 0.26) || (b.corner && k < 3)) continue;
      const n = -2.6 - z(k + 5) * 1.6, v = par + 1 + z(k + 9) * 0.8, W = 0.75 + z(k + 12) * 0.5;
      box(F, u, roof, n, W, v - roof, 0.56, b.tone);
      box(F, u, v - 0.22, n - 0.05, W + 0.1, 0.09, 0.66, b.tone.map(t => t * 0.9));
      box(F, u, v, n - 0.07, W + 0.16, 0.1, 0.7, b.tone.map(t => t * 0.8));
      for (let i = 0, m = W > 0.85 ? 3 : 2; i < m; i++) {
        const x = u + (i - (m - 1) / 2) * 0.3;
        rod(o, P(F, x, v + 0.1, n + 0.28), P(F, x, v + 0.44, n + 0.28), 0.1, POT);
      }
      tv ||= [u + W / 2 - 0.1, v, n + 0.6];
    }
  // the television aerial, strapped to a chimney when there is one, and a dish facing the satellites in the north
  if (z(20) < 0.55) {
    const [u, v, n] = tv || [w * (0.25 + z(21) * 0.5), roof, -2.2], h = (tv ? 1.3 : par - roof + 1.5) + z(22) * 0.5;
    rod(o, P(F, u, v - (tv ? 0.8 : 0), n), P(F, u, v + h, n), 0.02, ALLOY);
    yagi(o, P(F, u, v + h - 0.08, n));
    if (z(23) < 0.5) yagi(o, P(F, u, v + h - 0.55, n), 0.7);
  }
  if (z(24) < 0.5) {
    const p = P(F, w * (z(25) < 0.5 ? 0.12 : 0.88), par - 0.2, -0.75);
    rod(o, p, [p[0], p[1] + 0.75, p[2]], 0.024, STEEL);
    o.at('skydish', p[0], p[1] + 0.75, p[2], ...NORTH, 1, PALE);
  }
  // a kitchen flue, up past the roof where the smell can go
  if (z(26) < (b.flat ? 0.6 : 0.34)) {
    const u = w * (0.3 + z(27) * 0.4), n = -3.4 - z(28) * 2, v = par + 0.9 + z(29) * 0.8;
    if (!tv || Math.abs(tv[0] - u) > 1.2) {
      rod(o, P(F, u, roof, n), P(F, u, v, n), 0.19, STEEL);
      for (let y = roof + 0.9; y < v; y += 0.9) rod(o, P(F, u, y, n), P(F, u, y + 0.05, n), 0.205, STEEL.map(t => t * 1.15));
      rod(o, P(F, u, v + 0.16, n), P(F, u, v + 0.2, n), 0.3, STEEL);
      for (const a of [-0.15, 0.15]) rod(o, P(F, u + a, v, n), P(F, u + a, v + 0.17, n), 0.015, STEEL);
    }
  }
  // some have had a flat built on top, set back so that the old front still reads
  const skewed = Math.abs(K.D[0] * F.ux + K.D[1] * F.uz) > 0.12; // the side walls slant, and a square box would hang over one
  if (!skewed && !b.corner && b.floors > 1 && w > 8 && !tv && z(30) < 0.45) {
    const c = CLAD[(z(31) * CLAD.length) | 0], W = w - 1.6, n1 = -4, n0 = -Math.min(dr - 1, 10), v = top + 3.5;
    box(F, w / 2, roof, n0, W, v - roof, n1 - n0, c);
    box(F, w / 2, v, n0 - 0.2, W + 0.5, 0.16, n1 - n0 + 0.9, [0.1, 0.1, 0.1]);
    for (let i = 0, m = Math.max(2, Math.round(W / 3)); i < m; i++) {
      const u = w / 2 + (i + 0.5 - m / 2) * (W / m), g = W / m - 0.5;
      inst('win2', F, u, top + 1.1, n1 + 0.01, g, 2, 1, DARK);
      inst('glass', F, u, top + 1.1, n1 + 0.04, g - 0.06, 1.94, 1, [1, 1, 1], (z(33 + i) * 16) | 0);
    }
  }
}
const near = (p, q, r) => Math.hypot(p[0] - q[0], p[2] - q[2]) < r;
/** a comb of short rods on a boom, pointing at the transmitter in the ranges to the west */
function yagi(o, p, k = 1) {
  const [ex, ez] = [-NORTH[1], NORTH[0]], at = (a, c) => [p[0] - ex * a + ez * c, p[1], p[2] - ez * a - ex * c];
  rod(o, at(-0.35 * k, 0), at(0.95 * k, 0), 0.013, ALLOY);
  for (let i = 0; i < 9; i++) rod(o, at((-0.3 + i * 0.15) * k, -(0.3 - i * 0.014) * k), at((-0.3 + i * 0.15) * k, (0.3 - i * 0.014) * k), 0.007, ALLOY);
}
