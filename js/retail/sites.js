// What stands in the open on shopping land: petrol stations under their canopies, other roofs on posts, and where the tall signs by
// the road go. Worked out once from the map data of a place, for everything that draws it. Plain numbers, no renderer.
import { area, box, grow, inside, poly, rings } from '../real/geom.js';
import { corners } from '../carpark/plan.js';
import { plansFor } from '../carpark/places.js';

const made = new WeakMap();
const nearest = (roads, x, z) => {
  let best = { d: 1e9 };
  for (const r of roads)
    for (let i = 1; i < r.p.length; i++) {
      const a = r.p[i - 1],
        dx = r.p[i][0] - a[0],
        dz = r.p[i][1] - a[1],
        l = Math.hypot(dx, dz) || 1,
        k = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (l * l))),
        px = a[0] + dx * k,
        pz = a[1] + dz * k,
        d = Math.hypot(px - x, pz - z) - r.w / 2;
      if (d < best.d) best = { d, r, x: px, z: pz, tx: dx / l, tz: dz / l };
    }
  return best;
};
const ringOf = (q, more = 0) => corners({ x: q.x, z: q.z, c: q.c, s: q.s, l: q.w, w: q.d }, more);

/** { stations: [{ x, z, c, s, w, d, land, shop, n }], roofs: [{ x, z, c, s, w, d }] }: boxes w along c, s. land: the forecourt's outline */
export function sitesFor(geo) {
  if (made.has(geo)) return made.get(geo);
  const out = { stations: [], roofs: [] },
    left = new Set((geo.roofs || []).map(p => ({ ...box(p), p })).filter(q => q.A > 20 && !geo.bld.some(b => b.sells === 'park' && inside(b.p, q.x, q.z)))),
    drives = geo.roads.filter(r => r.k === 'car');
  for (const g of geo.fuel || []) {
    const [x, z] = g.at;
    // one station can be on the map twice, as a point and as a shape
    if (out.stations.some(q => Math.hypot(q.x - x, q.z - z) < 30)) continue;
    const roofs = [...left].filter(q => q.A > 60 && q.A < 900 && Math.hypot(q.x - x, q.z - z) < 38).sort((a, b) => b.A - a.A);
    let q = roofs[0];
    if (q) for (const r of [...left]) if (r.A > 60 && Math.hypot(r.x - q.x, r.z - q.z) < 25) left.delete(r);
    if (!q) {
      const road = nearest(drives, x, z);
      if (road.d > 60) continue;
      q = { x, z, c: road.tx, s: road.tz, w: 19, d: 9 };
      if (road.d < 9) {
        const m = (9.5 - road.d) / Math.hypot(x - road.x, z - road.z || 0.01);
        ((q.x += (x - road.x) * m), (q.z += (z - road.z) * m));
      }
      if (geo.bld.some(b => ringOf(q, 0.5).some(p => inside(b.p, ...p)) || inside(b.p, q.x, q.z))) continue;
    }
    if (q.w < q.d) q = { ...q, c: -q.s, s: q.c, w: q.d, d: q.w };
    const shop = geo.bld
      .filter(b => !b.home)
      .map(b => ({ b, A: Math.abs(area(b.p)), d: Math.min(...b.p.map(p => Math.hypot(p[0] - q.x, p[1] - q.z))) }))
      .filter(e => e.A > 45 && e.A < 450 && e.d < 30)
      .sort((a, b) => a.d - b.d)[0]?.b;
    const land = g.p && Math.abs(area(g.p)) > q.w * q.d * 1.8 ? g.p : rings(grow(poly([ringOf(q)]), 8))[0];
    out.stations.push({ x: q.x, z: q.z, c: q.c, s: q.s, w: q.w, d: q.d, land, shop, n: out.stations.length + Math.floor(Math.abs(geo.lon * 1e4)) }); // neighbours have different names
  }
  for (const q of left) if (q.A < 1500) out.roofs.push({ x: q.x, z: q.z, c: q.c, s: q.s, w: q.w, d: q.d });
  made.set(geo, out);
  return out;
}
/** the forecourts, as an area for geom.js */
export const forecourts = geo => poly(sitesFor(geo).stations.map(q => q.land));

/**
 * A spot for a tall sign beside the busiest road near x, z: { x, z, tx, tz }, with the way the road runs, or nothing if there is no room.
 * taken(x, z, r): what else stands there. within: an outline it has to be in
 */
export function roadside(geo, x, z, { reach = 60, taken = () => false, within } = {}) {
  const drives = geo.roads.filter(r => r.k === 'car' && r.p.some((p, i) => i && Math.hypot(p[0] - x, p[1] - z) < reach + 300)),
    near = nearest(drives.filter(r => r.rank > 2), x, z),
    road = near.d < reach ? near : nearest(drives, x, z);
  if (!(road.d < reach)) return;
  const l = Math.hypot(x - road.x, z - road.z) || 1,
    n = [(x - road.x) / l, (z - road.z) / l],
    st = sitesFor(geo).stations,
    bays = plansFor(geo).flatMap(p => (p ? [...p.bays, ...p.isles] : []));
  for (const off of [4, 5.5, 7.5, 10])
    for (const along of [0, 7, -7, 14, -14, 21, -21, 30, -30]) {
      const m = road.r.w / 2 + off,
        px = road.x + road.tx * along + n[0] * m,
        pz = road.z + road.tz * along + n[1] * m;
      if (within && !inside(within, px, pz)) continue;
      if (taken(px, pz, 1.2) || nearest(geo.roads.filter(r => r.k !== 'path'), px, pz).d < 1.5) continue;
      if (geo.bld.some(b => inside(b.p, px, pz) || b.p.some((p, i) => far(p, b.p[(i + 1) % b.p.length], px, pz) < 1.6))) continue;
      if (geo.trees?.some(t => Math.hypot(t[0] - px, t[1] - pz) < 4.5)) continue;
      if (st.some(q => inside(ringOf(q, 2), px, pz)) || bays.some(q => inside(corners(q, 1.3), px, pz))) continue;
      return { x: px, z: pz, tx: road.tx, tz: road.tz };
    }
}
const far = (a, b, x, z) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    k = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a[0] + dx * k - x, a[1] + dz * k - z);
};
