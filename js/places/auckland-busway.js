// The platforms of a busway station, as on the Northern Busway: a long flat canopy on steel posts along the back, glass behind it, seats, and
// people waiting. js/real/motorway.js says where they are. Shape and sizes are guesses from how they look, not measured. In metres.
import { chance } from '../strewn.js';
import { block } from './auckland-motorway.js';

const BAY = 6, // from post to post
  ROOF = 3.1, // its underside
  DEEP = 3.2;
const STEEL = [0.3, 0.32, 0.33],
  TOP = [0.8, 0.81, 0.8],
  TINT = [1, 1, 1];

export const BUSWAY_STRIPS = {
  bplat({ T, i, o, R, W, r, sa, sb }) {
    const near = e => [1, 2].some(k => T[i + e * k]?.t === 'busway'),
      to = near(1) ? 1 : -1, // where the buses are
      wide = s => r(s).x1 - r(s).x0,
      back = (s, a) => (to > 0 ? r(s).x0 : r(s).x1) + to * a,
      edge = (s, a) => (to > 0 ? r(s).x1 : r(s).x0) - to * a;
    const stop = s => wide(s) > 2.5 && s > 1 && s < R.L - 1;
    for (let n = Math.ceil(sa / BAY); n * BAY < sb; n++) {
      const [s, e] = [n * BAY, (n + 1) * BAY],
        m = (s + e) / 2;
      if (!stop(s)) continue;
      block(o, W, 'metal', s, back(s, 0.7), 0.08, 0.08, 0.15, ROOF, STEEL);
      if (e > sb || !stop(e)) continue;
      const deep = Math.min(DEEP, wide(m) - 0.9);
      block(o, W, 'metal', m, back(m, 0.3 + deep / 2), BAY / 2, deep / 2, ROOF, ROOF + 0.16, TOP);
      block(o, W, 'clear', m, back(m, 0.45), BAY / 2 - 0.15, 0.01, 0.35, 2.3, TINT);
      for (const y of [0.3, 2.3]) block(o, W, 'metal', m, back(m, 0.45), BAY / 2, 0.03, y, y + 0.05, STEEL);
      const [a, b] = R.path.pos(m, back(m, 1.15)),
        [c, d] = R.path.pos(m, back(m, 2.15));
      if (n % 2) o.at('benchnz', a, 0.15, b, c - a, d - b);
      for (let k = 0; k < 2; k++) {
        if (chance(n, k, 811) > 0.45) continue;
        const at = s + 1 + k * 3 + chance(n, k, 812),
          [x, z] = R.path.pos(at, edge(at, 1.1 + chance(n, k, 813) * 0.5)),
          [u, v] = R.path.pos(at, edge(at, 0));
        o.people.push({
          x,
          y: 0.15,
          z,
          a: Math.atan2(u - x, v - z) + (chance(n, k, 814) - 0.5),
          pose: ['look', 'phone', 'idle', 'text'][(chance(n, k, 815) * 4) | 0],
          r: chance(n, k, 816),
        });
      }
    }
  },
};
