// Where to stand for a picture from the footpath: near the spot asked for, but not under a market tent or right behind an umbrella.

/** how far the tall things on a footpath reach from their middle, metres */
const REACH = { canopy: 2.3, brolly: 1.7, kiosk: 1.2, shelter: 2.2, shelternz: 2.3, stall: 1.2, board: 0.4, pot: 0.4, pottub: 0.4, potbox: 0.4, potclay: 0.4, oakA: 0.5, locustA: 0.5, locustB: 0.5, young: 0.3 };
const AHEAD = 8; // further off than this, things are part of the view
const SPREAD = 0.65; // half the width of what matters, per metre ahead
export const GAZE = 30; // how far on the camera looks at the middle of the street

/** how much stands in the way of someone at s, x looking along the street. way: 1 or -1 */
function inTheWay(things, s, x, way) {
  let sum = 0;
  for (const [a, b, r] of things) {
    const on = (a - s) * way;
    const off = Math.abs(b - x * (1 - Math.max(0, on) / GAZE)); // the view turns gently towards the middle of the street
    if (on < -r - 0.3 || on > AHEAD) continue;
    const free = off - r - Math.max(0, on) * SPREAD;
    if (free < 0) sum += (AHEAD + 1 - Math.max(0, on)) * r;
  }
  return sum;
}

/** the clearest [s, x] within 9 m along the street, the nearest one if several are as clear. o: what generate() made; xs: how far across one may stand */
export function clearSpot(o, path, s, xs, way, more = []) {
  const things = [];
  for (const k in REACH) {
    const M = o.inst[k]?.m || [];
    for (let i = 0; i < M.length; i += 16) {
      const q = path.nearest(M[i + 12], M[i + 14]);
      if (Math.abs(q.s - s) < 20) things.push([q.s, q.x, REACH[k]]);
    }
  }
  const still = [...(o.people || []).map(p => path.nearest(p.x, p.z)), ...more].filter(q => Math.abs(q.s - s) < 20); // people standing or sitting there, and more: { s, x } of those waiting to cross
  for (const q of still) things.push([q.s, q.x, 0.6]);
  let best = [s, xs[0]];
  let least = Infinity;
  for (let j = 0; j <= 18; j++) {
    const at = s + Math.ceil(j / 2) * (j % 2 ? 1 : -1);
    for (const x of xs) {
      const w = inTheWay(things, at, x, way) + Math.abs(at - s) * 0.3 + 6 * still.filter(q => Math.hypot(q.s - at, q.x - x) < ((q.s - at) * way > 0 ? 3 : 1.8)).length;
      if (w < least) {
        least = w;
        best = [at, x];
      }
    }
  }
  return best;
}
