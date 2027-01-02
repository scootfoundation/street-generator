// Dropped kerbs. At every crossing with somewhere to go the footpath ramps down to the road, so wheels can get across. Streets are generated
// with a footpath of one height; afterwards everything standing or lying on it near a crossing is lowered by what this says. No renderer in here.
import { armOf } from './model.js';
/** how far the kerb drops, how deep the ramp is, and half the width of its full part and of each flared side: metres. It starts where the rounded corner ends. 1 in 10, as in the New Zealand and New York rules */
export const DROP = .13, RUN = 1.3, HALF = 1.1, FLARE = .6;
/** where a grid must have points for the ramp's folds to fall on them: metres from the corner, for a crossing in its usual place */
export const FOLDS = [0, .25, .5, .75, 1].map(f => 3.5 - HALF - FLARE * (1 - f)).concat([0, .25, .5, .75, 1].map(f => 3.5 + HALF + FLARE * f));
/**
 * Returns dip(x, z, over): metres to go down at a place in the scene. over: also count the strip of road just outside the kerb, for
 * people stepping off it. Each ramp is measured from its own kerb: along (q) and away from the road (v).
 */
export function dropped(R) {
  const { path, bl, layout } = R, all = [], kerbs = l => { let a = -bl, b = bl, i = 0; while (i < l.length && l[i].h) a = l[i++].x1; i = l.length - 1; while (i >= 0 && l[i].h) b = l[i--].x0; return [a, b] };
  const add = (s, x, at) => { const p = path.pos(s, x); all.push({ x: p[0], z: p[1], at }) };
  /** where the road ends on one side of a junction: crossings of the side street are set out from it */
  const kerb = (c, side) => { const i = side < 0 ? 0 : 1; return Math[side < 0 ? 'max' : 'min'](kerbs(layout(c.s - c.hw - .05))[i], kerbs(layout(c.s + c.hw + .05))[i]) };
  for (const c of R.cross) {
    const ends = [[-1, kerbs(layout(c.s - c.hw - .05))], [1, kerbs(layout(c.s + c.hw + .05))]];
    if (!c.minor) for (const [d, k] of ends) for (const side of [-1, 1]) { const e = k[side < 0 ? 0 : 1], m = c.s + d * (c.hw + 3.5); if (bl - Math.abs(e) < RUN + .3) continue; add(m, e, (s, x) => [s - m, (x - e) * side]) } // over the street itself
    for (const side of [-1, 1]) { const A = armOf(c, side); if (!A) continue; const k = kerb(c, side), m = k + side * 3.5; if (R.geo && Math.abs(m) + HALF + FLARE > bl) continue; // beyond the building line a real place has its own footpaths
      for (const e of [-1, 1]) { const on = x => c.s + A.o + e * A.hw + A.k * Math.max(0, Math.abs(x) - bl); add(on(m), m, (s, x) => [x - m, (s - on(x)) * e]) } } // and over the side street
  }
  const exact = (x, z) => { let { s } = path.nearest(x, z), f; for (let i = 0; i < 2; i++) { f = path.at(s); s += (x - f.x) * f.tx + (z - f.z) * f.tz } f = path.at(s); return { s, x: -(x - f.x) * f.tz + (z - f.z) * f.tx } }; // nearest() is only good to the spacing of its points
  const cell = 8, near = new Map(); for (const r of all) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = Math.floor(r.x / cell) + i + ',' + (Math.floor(r.z / cell) + j); (near.get(k) || near.set(k, []).get(k)).push(r) }
  let ci = NaN, cj, list; // neighbouring places are asked for one after another
  const dip = (x, z, over) => {
    const i = Math.floor(x / cell), j = Math.floor(z / cell); if (i !== ci || j !== cj) { ci = i; cj = j; list = near.get(i + ',' + j) } if (!list) return 0; let most = 0, p;
    for (const r of list) { if ((r.x - x) ** 2 + (r.z - z) ** 2 > 9) continue; p ||= exact(x, z); const [q, v] = r.at(p.s, p.x); if (v < (over ? -.4 : -.012) || v > RUN) continue; const f = Math.min(1, (HALF + FLARE - Math.abs(q)) / FLARE); if (f > 0) most = Math.max(most, DROP * f * (1 - Math.max(0, v) / RUN)) }
    return most;
  };
  return Object.assign(dip, { kerb });
}
/** lower what lies on the footpath, after everything is in place and before it is laid over the hills */
export function dropKerbs(dip, o) {
  for (const k in o.mesh) if (/^(flags|slab|pavers|plaza|kerb|edge|tactileY?|service|repair|soil|decal)$/.test(k)) { const p = o.mesh[k].p; for (let i = 0; i < p.length; i += 3) if (p[i + 1] > .1 && p[i + 1] < .24) p[i + 1] -= dip(p[i], p[i + 2]) }
  for (const k in o.inst) { const q = o.inst[k]; for (let i = 0; i < q.cell.length; i++) { const y = q.m[i * 16 + 13]; if (y > .1 && y < .24 && !q.fix?.has(i)) q.m[i * 16 + 13] -= dip(q.m[i * 16 + 12], q.m[i * 16 + 14]) } }
  for (const p of o.people) if (p.y > .1 && p.y < .24) p.y -= dip(p.x, p.z);
}
