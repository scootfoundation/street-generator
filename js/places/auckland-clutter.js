// Small things on the footpaths of Dominion Road: litter bins, telecom cabinets, seats at the Valley Road corner as in the photo of it, and
// wheelie bins out for collection in the side streets. Seen on the real street; where each one stands is assumed. No renderer in here.
import { hash } from '../noise.js';
import { stand } from './auckland-signage.js';

const WHOLE = { tries: [0, 1.6, -1.6, 3.2, -3.2, 4.8], clear: 6.6 };
/** cabinets are painted plain grey-green, or by a local artist in one of three designs (see auckland-clutter-props.js) */
const ART = ['cabinetnz', 'cabinetnz1', 'cabinetnz', 'cabinetnz2', 'cabinetnz3'];

/** puts them out once the signs and poles are there. Each finds a free spot near its place, or is left out */
export function clutter(o, R) {
  if (R.geo) return;
  for (const side of [-1, 1]) {
    for (let k = 0, s = -R.ext[0] + 30; s < R.L + R.ext[1] - 10; s += 44, k++)
      stand(o, R, 'binnz', s + hash(k, side + 3) * 14, side, { ...WHOLE, back: 0.72, room: 1.1 });
    for (let k = 0, s = -R.ext[0] + 52; s < R.L + R.ext[1] - 10; s += 83, k++)
      stand(o, R, ART[(k * 2 + (side > 0 ? 1 : 0)) % ART.length], s + hash(k, side + 8) * 20, side, { ...WHOLE, back: 0.66, room: 1.4 });
  }
  if (R.st.lots !== 'valley' || R.ver !== 'before') return;
  const J = R.cross.find(c => !c.minor && !c.ghost).s;
  for (const d of [-16.5, -20.5]) stand(o, R, 'bench', J + d, 1, { tries: [0, 0.8, -0.8, 1.6, -1.6], back: 1.75, room: 0.95 });
}
/** pairs of wheelie bins at the kerb of a side street, rubbish and recycling. P(s, x, y): see sidePoles in auckland-signage.js */
export function kerbBins(o, P, C, side, bl, seed) {
  for (const e of [-1, 1])
    for (let u = 27; u < 90; u += 15.5) {
      const h = k => hash(seed * 7.1 + u + k * 3.7, side * 2 + e);
      if (h(1) > 0.5) continue;
      const a = P(0, side * (bl + u), 0);
      for (const [j, lid] of [
        [0, [0.55, 0.03, 0.03]],
        [1, [0.85, 0.6, 0.02]],
      ]) {
        if (j && h(2) > 0.75) continue;
        const p = P(e * (C.hw + 0.5), side * (bl + u + j * 0.78 + h(3)), 0.15);
        const road = [a[0] - P(e, side * (bl + u), 0)[0], a[2] - P(e, side * (bl + u), 0)[2]];
        const l = Math.hypot(...road),
          t = (h(4 + j) - 0.5) * 0.35,
          x = road[0] / l + (road[1] / l) * t,
          z = road[1] / l - (road[0] / l) * t;
        o.at('wheelie', p[0], 0.15, p[2], x, z, 1, lid);
      }
    }
}
