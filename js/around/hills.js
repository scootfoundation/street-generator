// What stands on hills round a street. Past the edge of the map data the surroundings carry on as a mirror image of the
// flat part, which suits a plain but would march office blocks up a hillside. Steep ground is mostly bush, with houses
// lower down and in patches, and parks on a slope are wooded. Changes the record before anything is drawn. No renderer.
import { look } from './regions.js';
import { drift } from './plant.js';
import { REACH } from './record.js';

const SLOPE = 0.1, // rise for each metre along from which ground counts as a hillside
  STEEP = 0.36; // and from which nothing is built that the map doesn't show
const CELL = 4,
  STEP = 11; // metres between trees in bush
const hash = (x, z, k = 0) => {
  const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

/** level: height of the ground, with level.slope. sea(x, z): under water */
export function hills(rec, level, sea = () => false) {
  if (!rec.core || rec.base) return rec;
  const L = look(rec.reg),
    past = (x, z) => Math.hypot(x, z) > rec.core,
    bush = (x, z) => {
      const s = level.slope(x, z);
      return s > SLOPE && past(x, z) && (s > STEEP || drift(x, z, 210) < 0.2 + s * 1.7);
    };
  let steep = 0;
  for (let x = -REACH; x < REACH; x += 80) for (let z = -REACH; z < REACH; z += 80) steep += level.slope(x, z) > SLOPE;
  if (steep < 12) return rec; // flat enough to leave alone

  const bld = [];
  for (const b of rec.bld) {
    if (!b.echo || level.slope(b.x, b.z) < SLOPE) bld.push(b);
    else if (bush(b.x, b.z)) continue;
    else if (!b.big) bld.push(b);
    else bld.push(...houses(b, L));
  }
  const roads = rec.roads.flatMap(r => (r.echo ? pieces(r, bush) : [r]));

  const taken = new Set(),
    key = (x, z) => Math.floor(x / CELL) * 8192 + Math.floor(z / CELL),
    fill = (x, z, r) => {
      for (let a = -r; a <= r; a += CELL) for (let b = -r; b <= r; b += CELL) if (a * a + b * b <= r * r + CELL) taken.add(key(x + a, z + b));
    };
  for (const b of bld) for (const [u, v, w, d] of b.parts) fill(b.x + b.c * u - b.s * v, b.z + b.s * u + b.c * v, Math.hypot(w, d) / 2);
  for (const r of roads)
    for (let i = 1; i < r.p.length; i++) {
      const [a, b] = [r.p[i - 1], r.p[i]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let u = 0; u <= l; u += CELL) fill(a[0] + ((b[0] - a[0]) * u) / (l || 1), a[1] + ((b[1] - a[1]) * u) / (l || 1), r.w / 2 + 1);
    }
  for (const t of rec.trees) fill(t.x, t.z, t.r * 0.8);

  // parks on a slope, as squares of one step
  const parks = new Set(),
    square = (x, z) => Math.round(x / STEP) * 8192 + Math.round(z / STEP);
  for (const l of rec.land) if (l.k === 'park' && !l.echo) for (const [x, z] of within(l.p, STEP)) if (level.slope(x, z) > SLOPE) parks.add(square(x, z));

  const trees = [...rec.trees],
    land = rec.land.filter(l => !l.echo || !bush(...l.p[0]));
  for (let i = -REACH + STEP; i < REACH; i += STEP)
    for (let k = -REACH + STEP; k < REACH; k += STEP) {
      const X = Math.round(i / STEP) * STEP,
        Z = Math.round(k / STEP) * STEP;
      if (!parks.has(square(X, Z)) && !bush(X, Z)) continue;
      const x = X + (hash(X, Z, 1) - 0.5) * STEP * 0.9,
        z = Z + (hash(X, Z, 2) - 0.5) * STEP * 0.9;
      if (hash(X, Z, 3) < 0.08 || taken.has(key(x, z)) || sea(x, z)) continue;
      const r = 4.6 + hash(X, Z, 4) * 3.2;
      trees.push({ x, z, r, h: L.tall * (0.8 + hash(X, Z, 5) * 0.6) + 1, tone: 0.72 + hash(X, Z, 6) * 0.36, warm: 0.92 + hash(X, Z, 7) * 0.16 });
    }
  // the ground under bush is leaf litter and shade, not lawn
  for (let x = -REACH; x < REACH; x += 40)
    for (let z = -REACH; z < REACH; z += 40)
      if (bush(x, z)) land.push({ k: 'wood', echo: 1, p: Array.from({ length: 9 }, (_, a) => [x + Math.cos(a * 0.698) * 31, z + Math.sin(a * 0.698) * 31]) });
  return { ...rec, bld, roads, trees, land };
}

/** up to four houses on the ground one large building took */
function houses(b, L) {
  const [u, v, w, d] = b.parts[0],
    out = [];
  for (let i = -w / 2 + 8; i < w / 2 && out.length < 4; i += 17)
    for (let k = -d / 2 + 8; k < d / 2 && out.length < 4; k += 19) {
      const x = b.x + b.c * (u + i) - b.s * (v + k),
        z = b.z + b.s * (u + i) + b.c * (v + k),
        t = hash(x, z, 1),
        W = 8.5 + t * 3,
        D = 10 + hash(x, z, 2) * 5,
        lv = t < 0.5 ? 2 : 1;
      out.push({ ...b, x, z, big: false, near: false, lv, eave: lv * 2.8, rise: (W / 2) * L.pitch, roof: L.roof(hash(x, z, 3)), parts: [[0, 0, W, D]] });
    }
  return out;
}

/** the lengths of a road that lie outside bush */
export function pieces(r, bush) {
  const out = [];
  let run = null;
  for (let i = 1; i < r.p.length; i++) {
    const [a, b] = [r.p[i - 1], r.p[i]],
      n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 30) || 1;
    for (let k = 0; k < n; k++) {
      const at = t => [a[0] + ((b[0] - a[0]) * t) / n, a[1] + ((b[1] - a[1]) * t) / n],
        p = at(k),
        q = at(k + 1);
      if (bush((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) run = null;
      else if (run) run.p.push(q);
      else out.push((run = { ...r, p: [p, q] }));
    }
  }
  return out;
}

/** points of a grid inside an outline */
function within(P, step) {
  const out = [],
    zs = P.map(p => p[1]);
  for (let z = Math.ceil(Math.min(...zs) / step) * step; z <= Math.max(...zs); z += step) {
    const cuts = [];
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > z !== P[j][1] > z) cuts.push(P[i][0] + ((z - P[i][1]) / (P[j][1] - P[i][1])) * (P[j][0] - P[i][0]));
    cuts.sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i += 2) for (let x = Math.ceil(cuts[i - 1] / step) * step; x <= cuts[i]; x += step) out.push([x, z]);
  }
  return out;
}
