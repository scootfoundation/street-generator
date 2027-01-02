// Keeps the space right around a low camera free, so that no view opens with somebody's back, a stranger's face or the inside of a bus.
// Nobody is added or removed. Pure numbers, no renderer. Works for any street, pinned places too.
import { clearFor } from './vista.js';
import { BULK } from './truck-sizes.js';

const AHEAD = 4.5, BEHIND = 1.5;
export const ASIDE = 1.5; // people walking by keep at least this far to one side of the camera, metres
const REACH = 3.2; // and start to step aside this far from it
const SKIN = 0.35; // a vehicle this close around the camera is not drawn
const SIZE = { ...BULK, tram: [2.65, 3.5], bus: [2.6, 3.3], truck: [2.4, 3.2], rider: [0.6, 1.9] }; // width and height, metres; others: a van

/** is the camera inside this vehicle? p: camera position; ground: the height of the street there */
export function insideOf(R, q, p, ground = 0) {
  const [w, h] = SIZE[q.k] || [2, 2.2];
  if (p[1] - ground > h + SKIN) return false;
  const [x, z] = R.path.pos(q.s, q.x), a = p[0] - x, b = p[2] - z;
  if (Math.hypot(a, b) > q.len / 2 + 3) return false;
  const f = R.path.at(q.s);
  return Math.abs(a * f.tx + b * f.tz) < q.len / 2 + SKIN && Math.abs(b * f.tx - a * f.tz) < w / 2 + SKIN;
}

/** where somebody walking at x, z passes a camera at cx, cz. fx, fz: the way they walk. They drift to the side they are on and back */
export function stepAside(x, z, fx, fz, cx, cz) {
  const a = x - cx, b = z - cz, on = Math.abs(a * fx + b * fz), off = b * fx - a * fz, e = Math.abs(off);
  if (on >= REACH || e >= REACH) return [x, z];
  const u = 1 - Math.max(0, on - ASIDE) / (REACH - ASIDE), push = ASIDE * u * u * (3 - 2 * u) * (1 - e / REACH) * (off < 0 ? -1 : 1);
  return [x - fz * push, z + fx * push];
}

/** how far across to stand in the road so that traffic passes on either side: the clearest place within 2 m of x. A: the strips there */
export function betweenLanes(A, x) {
  const lanes = A.filter(q => /^(lane|peak|bus|track)$/.test(q.t)).map(q => (q.x0 + q.x1) / 2);
  let best = x, least = Infinity;
  for (let i = 0; i <= 40; i++) {
    const at = x + Math.ceil(i / 2) * 0.1 * (i % 2 ? 1 : -1), room = Math.min(1.9, ...lanes.map(l => Math.abs(l - at)));
    const cost = (1.9 - room) * 2 + Math.abs(at - x) * 0.2;
    if (cost < least - 1e-9) [best, least] = [at, cost];
  }
  return best;
}

/** p, d: camera position and the way it looks, both [x, y, z]; ground(x, z) is the height there. Returns how many people moved */
export function makeRoom(sim, p, d, ground = () => 0) {
  const { R } = sim;
  if (p[1] - ground(p[0], p[2]) > 3) return 0; // looking over their heads
  const at = R.path.nearest(p[0], p[2]), f = R.path.at(at.s), way = d[0] * f.tx + d[2] * f.tz < 0 ? -1 : 1;
  let n = 0;
  for (const w of sim.walk) {
    const [x, z] = R.path.pos(w.s, sim.foot(w)[0]), a = (w.s - at.s) * way;
    if (Math.hypot(x - p[0], z - p[2]) > AHEAD || a < -BEHIND) continue;
    w.s = at.s - way * (AHEAD + 2 - a); // turned about the camera, so people keep their distance from each other
    n++;
  }
  return n;
}
/** the same for a View (see view3d.js), with the camera as it stands */
export function roomFor(v) {
  const c = v.cam;
  c.updateMatrixWorld();
  const e = c.matrixWorld.elements;
  return makeRoom(v.sim, [e[12], e[13], e[14]], [-e[8], -e[9], -e[10]], (x, z) => v.H(x, z));
}
/** a named view has just been chosen: neither traffic nor people may block it */
export function openView(v) {
  clearFor(v);
  roomFor(v);
}
