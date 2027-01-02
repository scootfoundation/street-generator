// The few shops on a corner of an Auckland suburb: a low row of five metre fronts under one verandah, set back behind a strip of
// parking. The shops themselves are in local-shops.js. No renderer in here.
import { isMotorway } from '../auckland-motorway-types.js';
import { sitesFor } from '../../retail/sites.js';
import { shopRow } from './local-shops.js';

const BAY = 2.6;
const DEEP = 14; // of the shops: whatever the map has behind that is drawn as plain walls
const hash = (x, z, k = 0) => {
  const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};
const CARS = ['hybrid', 'suv', 'sedan'];
const TONES = [0.72, 0.5, 0.2, 0.06, 0.03];

/** is this one of a suburb's own shops, and not part of a mall or a big store? A: m² */
export const isLocal = (R, b, A) => !!R.geo && R.where.nz && !!b.shop && A < 1500 && b.lv < 3 && !/mall|industrial/.test(b.use || '') && !/fast|park/.test(b.sells || '') && R.area.kind === 'suburb' && !sitesFor(R.geo).stations.some(q => q.shop === b);

/** how far back from the building line the front of one may stand and still be drawn in full */
export const SET_BACK = 26;

/** a: the plot, its front facing the street. clear: metres of open ground before it. Returns how much of its depth was used, and the storeys */
export function localShops(o, a, known, clear = 3) {
  const d = Math.min(a.d, DEEP),
    fl = known > 1 ? 2 : known || hash(...a.O, 1) > 0.2 ? 1 : 2;
  o.seat({ ...a, d }, () => shopRow(o, { ...a, d, fl, clear }));
  return { d, fl };
}

/** the fronts of local shops that stand back from the street, as stretches of it: [{ s0, s1, side, near }] */
export function forecourts(R) {
  if (!R.geo || !R.where.nz || isMotorway(R)) return [];
  const out = [];
  for (const b of R.geo.bld) {
    if (!b.shop || R.path.nearest(...b.p[0]).d > R.bl + 70) continue;
    const q = b.p.map(p => R.path.nearest(...p)),
      side = Math.sign(q[0].x),
      near = Math.min(...q.map(v => v.x * side)),
      s0 = Math.min(...q.map(v => v.s)),
      s1 = Math.max(...q.map(v => v.s)),
      back = near - R.bl;
    if (back < 5 || back > SET_BACK || s1 - s0 < 6 || s0 < 2 - R.ext[0] || s1 > R.L + R.ext[1] - 2 || !isLocal(R, b, (s1 - s0) * 12)) continue;
    // a car park or a lane the map knows about is drawn from the map
    const mid = R.path.pos((s0 + s1) / 2, side * (R.bl + back / 2));
    if ((R.geo.lots || []).some(l => l.k === 'parking' && l.p.some(p => Math.hypot(p[0] - mid[0], p[1] - mid[1]) < 14))) continue;
    out.push({ s0, s1, side, near });
  }
  return out;
}

/** the way in, for js/street/driveways.js */
export const localDrives = R => forecourts(R).map(f => ({ s: f.s0 + 3, side: f.side, w: 5.5, m: 'asphalt' }));

/** asphalt between the footpath and the shops, with bays against the shops and some cars in them */
export function layForecourts(o, R) {
  for (const { s0, s1, side, near } of forecourts(R)) {
    const at = (s, x, y) => {
      const p = R.path.pos(s, x * side);
      return [p[0], y, p[1]];
    };
    const flat = (m, a, b, x0, x1, y) => {
      const q = [at(a, x0, y), at(b, x0, y), at(b, x1, y), at(a, x1, y)];
      if (side > 0) q.reverse();
      o.quad(m, ...q, [0, 1, 0], [0, 0, b - a, 0, b - a, x1 - x0, 0, x1 - x0]);
    };
    const walk = near - 2.4; // the footway under the verandah
    for (let s = s0; s < s1 - 0.01; s += 2) {
      const e = Math.min(s1, s + 2);
      for (let x = R.bl; x < walk - 0.01; x += 3) flat('asphalt', s, e, x, Math.min(walk, x + 3), 0.1);
      flat('flags', s, e, walk, near + 0.3, 0.2);
    }
    if (walk - R.bl < 5) continue;
    const n = Math.floor((s1 - s0 - 6) / BAY);
    for (let i = 0; i <= n; i++) {
      const s = s0 + 6 + i * BAY;
      flat('white', s - 0.05, s + 0.05, walk - 4.9, walk - 0.2, 0.108);
      const p = at(s + BAY / 2, walk - 2.7, 0.1);
      if (i === n || hash(p[0], p[2], 4) > 0.62) continue;
      const f = R.path.at(s),
        c = TONES[(hash(p[0], p[2], 5) * TONES.length) | 0];
      o.at(CARS[(hash(p[0], p[2], 6) * 3) | 0], p[0], p[1], p[2], -f.tz * side, f.tx * side, 1, [c, c, c * 1.03]);
    }
  }
}
