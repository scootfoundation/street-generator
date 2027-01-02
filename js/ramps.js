// Dropped kerbs. At every crossing with somewhere to go the footpath ramps down to the road, so wheels can get across. Streets are generated
// with a footpath of one height; afterwards everything standing or lying on it near a crossing is lowered by what this says. No renderer in here.
import { armOf } from './model.js';
/** how far the kerb drops (level with the road to within 6 mm, so wheels don't catch), how deep the ramp is, and half the width of its full part and of each flared side: metres. It starts where the rounded corner ends. 1 in 10, as in the New Zealand and New York rules */
export const DROP = .148, RUN = 1.5, HALF = 1.1, FLARE = .6;
/** where a grid must have points for the ramp's folds to fall on them: metres from the corner, for a crossing in its usual place */
export const FOLDS = [0, .25, .5, .75, 1].map(f => 3.5 - HALF - FLARE * (1 - f)).concat([0, .25, .5, .75, 1].map(f => 3.5 + HALF + FLARE * f));
/** how much of the drop is left at q along and v away from the kerb. Flat planes only (the ramp and a triangle at each side), so a surface cut along the folds follows it exactly. half: of the full part, wider for a driveway */
const fall = (q, v, half = HALF) => 1 - v / RUN - Math.max(0, q - half) / FLARE;
/** the folds: each is 0 along one line */
const LINES = [(q, v) => v - RUN, (q, v, h) => q - h, (q, v, h) => q + h, (q, v, h) => fall(q, v, h), (q, v, h) => fall(-q, v, h)];
const wide = r => Math.hypot((r.half || HALF) + FLARE, RUN) + .1; // how far a ramp reaches from its middle
/**
 * Returns dip(x, z, over): metres to go down at a place in the scene. over: also count the strip of road just outside the kerb, for
 * people stepping off it. Each ramp is measured from its own kerb: along (q) and away from the road (v).
 */
export function dropped(R) {
  const { path, bl, layout } = R, all = [], kerbs = l => { let a = -bl, b = bl, i = 0; while (i < l.length && l[i].h) a = l[i++].x1; i = l.length - 1; while (i >= 0 && l[i].h) b = l[i--].x0; return [a, b] };
  const add = (s, x, at, half) => { const p = path.pos(s, x); all.push({ x: p[0], z: p[1], at, half }) };
  for (const { s: m, side, w } of R.drives || []) { const e = kerbs(layout(m))[side < 0 ? 0 : 1]; if (bl - Math.abs(e) > RUN + .1) add(m, e, (s, x) => [s - m, (x - e) * side], w / 2) } // driveways: js/street/driveways.js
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
    for (const r of list) { if ((r.x - x) ** 2 + (r.z - z) ** 2 > (r.half ? wide(r) ** 2 : 9)) continue; p ||= exact(x, z); const [q, v] = r.at(p.s, p.x); if (v < (over ? -.4 : -.012) || v > RUN) continue; most = Math.max(most, DROP * fall(Math.abs(q), Math.max(0, v), r.half)) }
    return most;
  };
  /** where a place is on each ramp: along and away from its kerb */
  const on = (r, x, z) => { const p = exact(x, z); return r.at(p.s, p.x) };
  return Object.assign(dip, { kerb, all, on });
}
const LOW = .1, HIGH = .24; // what lies on a footpath is between these heights
/**
 * Cut the triangles of a surface along the folds of every ramp, then lower it. Each layer is made of different triangles, so without the
 * cuts one would come up through another by a centimetre where the ground bends.
 */
function lower(dip, m) {
  const { p, n, uv, c } = m;
  const count = p.length / 3;
  const w = Array.from({ length: count }, (_, i) => +(p[i * 3 + 1] > LOW && p[i * 3 + 1] < HIGH)); // how much of the drop each corner takes: the foot of a kerb stays where it is
  const made = new Map();
  /** a new corner part of the way from one to another */
  const between = (a, b, t) => {
    const id = a + ',' + b;
    if (made.has(id)) return made.get(id);
    const k = w.length;
    for (const [v, size] of [[p, 3], [n, 3], [uv, 2], [c, 3]]) for (let j = 0; j < size; j++) v.push(v[a * size + j] + (v[b * size + j] - v[a * size + j]) * t);
    w.push(w[a] + (w[b] - w[a]) * t);
    made.set(id, k);
    made.set(b + ',' + a, k);
    return k;
  };
  let tris = [];
  for (let i = 0; i < m.i.length; i += 3) tris.push(m.i.slice(i, i + 3));
  for (const r of dip.all) {
    const reach = wide(r);
    const place = new Map(), at = i => place.get(i) || place.set(i, dip.on(r, p[i * 3], p[i * 3 + 2])).get(i);
    const near = t => {
      if (!w[t[0]] && !w[t[1]] && !w[t[2]]) return false;
      for (const [d, mid] of [[0, r.x], [2, r.z]]) {
        const a = p[t[0] * 3 + d], b = p[t[1] * 3 + d], e = p[t[2] * 3 + d];
        if (Math.min(a, b, e) > mid + reach || Math.max(a, b, e) < mid - reach) return false;
      }
      return true;
    };
    const keep = [];
    let mine = [];
    for (const t of tris) (near(t) ? mine : keep).push(t);
    for (const line of LINES) {
      const next = [];
      for (const t of mine) {
        const g = t.map(i => { const e = line(...at(i), r.half || HALF); return Math.abs(e) < 2e-3 ? 0 : e });
        if (Math.min(...g) >= 0 || Math.max(...g) <= 0) { next.push(t); continue }
        const sides = [[], []];
        for (let j = 0; j < 3; j++) {
          const k = (j + 1) % 3;
          if (g[j] >= 0) sides[0].push(t[j]);
          if (g[j] <= 0) sides[1].push(t[j]);
          if (g[j] * g[k] < 0) { const q = between(t[j], t[k], g[j] / (g[j] - g[k])); sides[0].push(q); sides[1].push(q) }
        }
        for (const q of sides) for (let j = 2; j < q.length; j++) next.push([q[0], q[j - 1], q[j]]);
      }
      mine = next;
    }
    tris = keep;
    for (const t of mine) tris.push(t);
  }
  m.i = tris.flat();
  for (let i = 0; i < w.length; i++) if (w[i]) p[i * 3 + 1] -= dip(p[i * 3], p[i * 3 + 2]) * w[i];
}
/**
 * The ground under something at height y beside a ramp. The road meets the ramp at the kerb, and what belongs to the road there is not
 * lowered: taking it for footpath leaves it a few millimetres too low, and the surface under it shows through.
 */
export const onRamp = (ground, dip, y) => (dip && y - ground < .0075 ? ground : ground - dip);
/** lower what lies on the footpath, after everything is in place and before it is laid over the hills */
export function dropKerbs(dip, o) {
  if (!dip.all.length) return;
  for (const k in o.mesh) if (/^(flags|lawn|footseal|bluestone|granite|slab|pavers|plaza|kerb|edge|tactileY?|service|repair|soil|turf|drive|decal|aklpaint)$/.test(k)) lower(dip, o.mesh[k]);
  for (const k in o.inst) { const q = o.inst[k]; for (let i = 0; i < q.cell.length; i++) { const y = q.m[i * 16 + 13]; if (y > .1 && y < .24 && !q.fix?.has(i)) q.m[i * 16 + 13] -= dip(q.m[i * 16 + 12], q.m[i * 16 + 14]) } }
  for (const p of o.people) if (p.y > .1 && p.y < .24) p.y -= dip(p.x, p.z);
}
