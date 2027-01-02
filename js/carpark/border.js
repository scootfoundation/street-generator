// The planted strip between a car park and the road: a kerbed bed with a clipped hedge, flax or low planting in it and a tree
// every so often, wherever there is room beside the footpath and nobody drives in. No renderer.
import { hash } from '../noise.js';
import { area, grow, inside, minus, poly, ribbons, rings } from '../real/geom.js';
import { hex } from '../street/out.js';
import { corners, flat, stone } from './build.js';

const OUT = 1.9, // how far a bed reaches beyond the edge of the car park, and into it, where nothing else is there
  IN = 1.5,
  LEAST = 0.9, // narrower than this and nothing would grow
  REACH = 11; // metres from the edge of the road
/** what a bed is filled with: [share of car parks, plants, metres between them, size] */
const FILL = {
  nz: [[0.4, 'hedge'], [0.62, ['plant_flaxlow', 'plant_flaxlow', 'plant_oioi'], 0.75, 1], [0.84, ['plant_rengarenga', 'plant_oioi'], 0.6, 1], [1, ['plant_shrub', 'plant_flaxlow'], 0.7, 1]],
  other: [[0.55, 'hedge'], [1, ['plant_shrub', 'plant_mound', 'plant_grass'], 0.65, 1]],
};
const TREES = { nz: [['titoki', 0.66], ['planetree', 0.66], ['pohutukawa', 0.55]], other: [['oakA', 0.5], ['locustA', 0.55]] };

const SALE = [hex('#2b4f63'), hex('#a8483a')]; // flags along a car yard

/** the outline of every bed of one car park, as an area for geom.js. roads: all of them. full: what is already paved, built on or parked on */
export function bedsOf(plan, { roads, full }) {
  const { ring } = plan,
    streets = roads.filter(r => r.k === 'car' && r.p.length > 1 && close(r, ring, 30));
  if (plan.street || !plan.bays.length || !streets.length) return [];
  const land = poly([ring]),
    drives = roads.filter(r => r.k === 'svc' && r.p.length > 1 && close(r, ring, 6)),
    used = poly([...plan.bays, ...plan.isles, ...plan.trolleys].map(q => corners(q, 0.1))),
    lanes = ribbons(plan.lanes.filter(p => p.length > 1).map(p => ({ p, w: 5.6 }))),
    ways = ribbons(drives.map(r => ({ ...r, w: Math.max(r.w, 5) + 2 }))); // with room to see past the corner
  const strip = minus(grow(land, OUT), grow(land, -IN)),
    beside = grow(ribbons(streets), REACH);
  let bed = minus(minus(strip, minus(strip, beside)), full, used, lanes, ways);
  if (!drives.length) bed = minus(bed, gate(ring, streets));
  const firm = grow(grow(bed, -LEAST / 2), LEAST / 2 - 0.02),
    size = rings(firm).map(area);
  return firm.filter((_, i) => size[i] < 0 || size[i] > 3.5);
}
const close = (r, ring, m) =>
  r.p.some((b, i) => {
    const a = r.p[i - 1] || b,
      n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12));
    for (let k = 0; k <= n; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / n,
        z = a[1] + ((b[1] - a[1]) * k) / n;
      if (inside(ring, x, z) || ring.some((p, j) => toLine(p, ring[(j + 1) % ring.length], x, z) < m)) return true;
    }
    return false;
  });
export const toLine = (a, b, x, z) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    f = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a[0] + dx * f - x, a[1] + dz * f - z);
};
/** the way in, where the map shows none: a gap on the side nearest to a road */
function gate(ring, streets) {
  let best = null,
    least = Infinity;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length],
      m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < 5) return;
    const d = Math.min(...streets.flatMap(r => r.p.slice(1).map((q, k) => toLine(r.p[k], q, ...m))));
    if (d - long * 0.05 < least) ((least = d - long * 0.05), (best = m));
  });
  const [x, z] = best || ring[0];
  return poly([[[x - 4, z - 4], [x + 4, z - 4], [x + 4, z + 4], [x - 4, z + 4]]]);
}

/** draws the beds of one car park and what grows in them. trees: where the map has some already */
export function border(o, plan, beds, { nz, trees = [] }) {
  if (!beds.length) return;
  const id = hash(plan.ring[0][1], plan.ring[0][0]),
    outline = rings(beds),
    within = (x, z) => outline.reduce((n, r) => n + (inside(r, x, z) ? 1 : 0), 0) % 2 === 1;
  flat(o, 'soil', beds, 0.1);
  for (const r of outline) {
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.02) return;
      const n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l],
        m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
        k = within(m[0] + n[0] * 0.05, m[1] + n[1] * 0.05) ? -1 : 1;
      stone(o, a, b, [n[0] * k, n[1] * k], 0.13, -0.1, l > 0.3 ? 0.02 : 0);
    });
  }
  const fill = plan.sale ? [1, 'sale'] : FILL[nz ? 'nz' : 'other'].find(q => id < q[0]),
    kinds = TREES[nz ? 'nz' : 'other'],
    [tree, size] = kinds[Math.floor(id * 97) % kinds.length],
    high = 0.6 + (id * 13 % 1) * 0.25; // a hedge people can see over
  let since = 4;
  plan.ring.forEach((a, i) => {
    const b = plan.ring[(i + 1) % plan.ring.length],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1) return;
    const c = (b[0] - a[0]) / l,
      s = (b[1] - a[1]) / l,
      step = { hedge: 0.96, sale: 2.4 }[fill[1]] || fill[2],
      n = Math.floor(l / step);
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) * (l / n),
        at = v => [a[0] + c * u - s * v, a[1] + s * u + c * v];
      // across the bed at this point
      let lo = null,
        hi = null;
      for (let v = -OUT; v <= OUT; v += 0.1) if (within(...at(v))) ((lo ??= v), (hi = v));
      if (lo === null || hi - lo < 0.6) continue;
      const mid = at((lo + hi) / 2),
        h = hash(mid[0], mid[1]);
      since += l / n;
      if (fill[1] === 'sale') {
        o.at('yardrail', mid[0], 0.08, mid[1], -s, c, [l / n / 2.4, 1, 1]);
        if (k % 3 === 1) o.at('yardflag', mid[0], 0.1, mid[1], -s, c, 1, SALE[(k >> 1) % 2]);
        continue;
      }
      if (since > 9 + h * 4 && hi - lo > 0.8 && !trees.some(t => Math.hypot(t[0] - mid[0], t[1] - mid[1]) < 5)) {
        since = 0;
        o.at(tree, mid[0], 0.08, mid[1], Math.sin(h * 50), Math.cos(h * 50), size * (0.8 + h * 0.4));
      }
      if (fill[1] === 'hedge') {
        o.at('hedge', mid[0], 0.08, mid[1], -s, c, [l / n + 0.06, high, Math.min(1, (hi - lo) / 0.85)], [0.9 + id * 0.2, 1, 0.85]);
        continue;
      }
      const across = hi - lo > 1.3 ? 2 : 1;
      for (let j = 0; j < across; j++) {
        const g = hash(mid[0] + j * 7, mid[1]),
          v = lo + (hi - lo) * (across > 1 ? 0.28 + j * 0.44 : 0.5) + (g - 0.5) * 0.15,
          p = at(v);
        o.at(fill[1][Math.floor(hash(k >> 2, id + j) * fill[1].length)], p[0], 0.1, p[1], Math.sin(g * 40), Math.cos(g * 40), 0.75 + g * 0.35);
      }
    }
  });
}
