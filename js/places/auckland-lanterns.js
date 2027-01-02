// Red lanterns under the verandah of a Chinese restaurant. What the shop's own sign says decides who has them. No renderer in here.
import { EATS } from '../eats.js';
import { SETS } from '../signs.js';
import { TRADES, tradeOf } from '../shops.js';

const PLACES = EATS.map(t => t[0]);
/** is the shop behind sign i a Chinese place to eat? */
export const hasLanterns = i => /[\u4e00-\u9fff]/.test(SETS.akl.long[i][1].join('')) && PLACES.includes(TRADES[tradeOf('akl', 'long', i)]?.[0]);

/** the long sign that belongs to a shop whose middle is at p, or undefined */
export function signOf(o, p) {
  let best;
  let near = 4;
  for (const b of o.boards || []) {
    const d = Math.hypot(b.x - p[0], b.z - p[2]);
    if (b.kind === 'long' && b.place === 'akl' && d < near) {
      near = d;
      best = b;
    }
  }
  return best;
}

const CLEAR = 1; // metres between a lantern and a sign hung across the footpath, at least
/** five in a row about the middle of a shop, without any that would cover a hanging sign. at(u): a point u metres along from the middle; front: the middle of the shop's own sign */
export function lanterns(o, front, at) {
  const sign = signOf(o, front);
  if (!sign || !hasLanterns(sign.i)) return;
  for (let j = -2; j <= 2; j++) {
    const [x, y, z] = at(j * 0.62);
    if (o.boards.some(b => b.hung && Math.hypot(b.x - x, b.z - z) < CLEAR)) continue;
    o.at('lantern', x, y, z, 1, 0, 1, [1, 1, 1]);
  }
}
