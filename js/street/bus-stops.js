// Bus stops where the map has them, in New Zealand: the yellow box on the road with nobody parked in it, the sign at its head, a shelter
// where there is one and room for it, or else a seat, and people waiting. No renderer in here.
import { chance } from '../strewn.js';
import { lay } from '../places/auckland-marks.js';
import { kerbAt, stand, stopSign, taken } from '../places/auckland-signage.js';
import { clear } from './slip-lanes.js';
import { onDrive } from './yard-drives.js';

const LONG = 15;
const WIDE = 2.5; // no wider than the parking it is in
const LEAST = 9; // a shorter box is no use to a bus
const CORNER = 4; // kept clear of side streets
const BACK = [1.5, 2.7]; // from the kerb to the middle of a shelter; the second is behind a row of trees
const HALF = 2.3; // half a shelter

/** the map's stops along this street, each with the box its buses stand in. way: 1 when they go up the street */
export function planStops(R) {
  const out = [];
  if (!R.where.nz) return out;
  for (const q of R.geo?.stops || []) {
    const { s, x } = R.path.nearest(...q.at);
    const side = Math.sign(x);
    const e = side && s > 4 - R.ext[0] && s < R.L + R.ext[1] - 4 && kerbAt(R, s, side);
    if (!e || Math.abs(x) > Math.abs(e.x) + e.w + 1.5 || Math.abs(x) < Math.abs(e.x) - 3.5) continue; // on another street
    if (!/^(lane|bus|peak|park)/.test(e.next.t) || R.layout(s).some(l => l.t === 'stop' && l.x0 * side > 0))
      continue;
    const way = lane(R, s, side)?.d || -side;
    let [a, b] = way > 0 ? [s - LONG + 1, s + 1] : [s - 1, s + LONG - 1];
    for (const c of R.cross) {
      const [u, v] = [c.s - c.hw - CORNER, c.s + c.hw + CORNER];
      if (v <= a || u >= b) continue;
      if (c.s > (a + b) / 2) b = u;
      else a = v;
    }
    a = Math.max(a, -R.ext[0]);
    b = Math.min(b, R.L + R.ext[1]);
    if (b - a < LEAST || out.some(o => o.side === side && o.a < b + 1 && o.b > a - 1)) continue;
    const bay = [a + 1, (a + b) / 2, b - 1]
      .map(at => kerbAt(R, at, side)?.next)
      .filter(l => /^park/.test(l?.t));
    const wide = Math.max(1.9, Math.min(WIDE, ...bay.map(l => l.w - 0.12)));
    out.push({ ...q, side, way, a, b, wide, head: way > 0 ? b - 0.6 : a + 0.6 });
  }
  return out;
}
/** the lane for cars or buses closest to the kerb */
function lane(R, s, side) {
  const l = R.layout(s).filter(q => /^(lane|bus|peak)$/.test(q.t) && q.w > 1);
  return side < 0 ? l[0] : l.at(-1);
}

/** the yellow box and its words. line is the one in tools.js */
export function markStops(o, R, W, line) {
  for (const q of R.stops) {
    const mid = (q.wide + 0.34) / 2;
    const off = d => s => (kerbAt(R, s, q.side)?.x ?? 0) - q.side * d;
    for (let s = q.a; s + 1 <= q.b + 0.01; s += 2)
      for (const d of [0.34, q.wide]) line('yellow', s, s + 1, off(d), 0.1);
    for (const s of [q.a, q.b]) line('yellow', s - 0.05, s + 0.05, off(mid), q.wide - 0.34);
    const s = (q.a + q.b) / 2;
    const f = R.path.at(s);
    lay(o, 'stop', W(s, off(mid)(s), 0.014), [f.tx * q.way, f.tz * q.way], Math.min(1.9, q.wide - 0.5), 4.2);
  }
}

/** is there nothing along the whole length of a shelter at s? */
const free = (o, R, s, side, back) =>
  [-HALF, -HALF / 2, 0, HALF / 2, HALF].every(d => {
    const e = kerbAt(R, s + d, side);
    if (!e || e.w < back + 1.9 || onDrive(R, s + d, e.x + side * back)) return false;
    return !taken(o, ...R.path.pos(s + d, e.x + side * back), 1);
  }) && !R.cross.some(c => Math.abs(s - c.s) < c.hw + CORNER + HALF);

function waiting(o, R, s, side, n) {
  for (let j = 0; j < n; j++) {
    const r = k => chance(s + j, side, 700 + k);
    const at = s + (j - (n - 1) / 2) * 1.5 + (r(1) - 0.5) * 0.5;
    const e = kerbAt(R, at, side);
    if (!e) continue;
    const p = R.path.pos(at, e.x + side * (0.75 + r(2) * 0.3));
    const q = R.path.pos(at, e.x);
    if (taken(o, p[0], p[1], 0.5)) continue;
    o.people.push({
      x: p[0],
      y: 0.15,
      z: p[1],
      a: Math.atan2(q[0] - p[0], q[1] - p[1]) + (r(3) - 0.5) * 1.6,
      pose: ['look', 'phone', 'idle', 'text'][j % 4],
      r: r(4),
    });
  }
}

/** what stands at the stops. Called before signs, seats and bins are given out, so that those keep clear */
export function busStops(o, R) {
  for (const q of R.stops) {
    const { side, way } = q;
    clear(o, {
      all: 1,
      at: (x, z) => {
        const p = R.path.nearest(x, z);
        const k = p.s > q.a - 1.5 && p.s < q.b + 1.5 && p.x * side > 0 && kerbAt(R, p.s, side);
        return k && (k.x - p.x) * side > 0.05 && (k.x - p.x) * side < WIDE + 0.2;
      },
    });
    stopSign(o, R, q.head, side, way);
    const from = q.head - way * 4;
    let at = null;
    if (q.shelter)
      for (const back of BACK)
        for (let d = -1; d < 9 && at === null; d += 0.5) {
          const s = from - way * d;
          if (
            free(o, R, s, side, back) &&
            stand(o, R, 'shelternz', s, side, { back, tries: [0], clear: 0, room: 0 })
          )
            at = s;
        }
    if (at === null && q.bench)
      stand(o, R, 'benchnz', from, side, {
        back: 1.3,
        tries: [0, 1.5, -1.5, -3, -4.5, -6],
        clear: CORNER,
        room: 1.5,
      });
    if (q.bin) stand(o, R, 'binnz', (at ?? from) - way * 3.3, side, { back: 0.7, clear: CORNER, room: 0.9 });
    waiting(
      o,
      R,
      at ?? from,
      side,
      R.area.beside(from, side) === 'suburb' ? 1 : 2 + Math.floor(chance(q.a, side, 699) * 3),
    );
  }
}
