// Seats by the kerb on Auckland's shopping streets, and the mix of tubs that shopkeepers plant up. No renderer in here.
// Seats follow the Auckland Transport code of practice, 6.4.1.15: 450 mm high, armrests, timber to sit on, at least 600 mm from the kerb.
import { chance } from '../strewn.js';
import { outside } from '../street-life.js';
import { kerbAt, taken } from './auckland-signage.js';

const EVERY = 27; // metres between seats on one side
const BACK = 0.95; // from the kerb to the middle of the seat
const KEEP = 2.6; // footway left to walk on, with half the seat

function seats(o, R) {
  for (const side of [-1, 1])
    for (let s = -R.ext[0] + 10; s < R.L + R.ext[1] - 10; s += EVERY) {
      if (chance(s, side, 311) < 0.25) continue;
      for (const more of [0, 2, -2, 4, -4, 6]) {
        const at = s + more + chance(s, side, 312) * 3;
        if (R.cross.some(c => Math.abs(at - c.s) < c.hw + 6) || R.area.beside(at, side) === 'suburb') continue;
        const e = kerbAt(R, at, side);
        if (!e || e.w < BACK + KEEP - 0.3) continue;
        const p = R.path.pos(at, e.x + side * BACK);
        if (taken(o, p[0], p[1], 1.7)) continue;
        const q = R.path.pos(at, e.x + side * (BACK + 1));
        const n = [q[0] - p[0], q[1] - p[1]]; // towards the shops
        o.at('benchnz', p[0], 0.15, p[1], n[0], n[1]);
        for (const [k, a] of [
          [313, 0.42],
          [314, -0.42],
        ])
          if (chance(at, side, k) < 0.4)
            o.people.push({
              x: p[0] + n[1] * a,
              y: 0.15,
              z: p[1] - n[0] * a,
              a: Math.atan2(n[0], n[1]),
              pose: 'sit',
              seat: 1,
              r: chance(at, side, k + 10),
            });
        break;
      }
    }
}

const TUBS = ['pot', 'pottub', 'potbox', 'potclay'];
/** every tub was the same white bowl; each keeps its plant and its place */
function tubs(o) {
  const q = o.inst.pot;
  if (!q) return;
  delete o.inst.pot;
  for (let i = 0; i < q.cell.length; i++) {
    const m = q.m.slice(i * 16, i * 16 + 16);
    o.put(TUBS[(chance(m[12], m[14], 315) * TUBS.length) | 0], m);
  }
}

export function furnish(o, R) {
  if (o.inst.bench) {
    o.inst.benchnz = o.inst.bench; // New York's, on platforms and in the middle of the road
    delete o.inst.bench;
  }
  if (o.inst.bin) {
    for (let i = 0, m = o.inst.bin.m; i < m.length; i += 16) o.put('binnz', m.slice(i, i + 16)); // and its bins
    delete o.inst.bin;
  }
  if (outside(R)) seats(o, R);
  tubs(o);
}
