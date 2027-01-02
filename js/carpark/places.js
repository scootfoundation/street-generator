// The car parks of a real place: which there are on the map, laid out once for the ground picture, the parked cars and the
// street alike, and drawn in full where they can be seen from the street. No renderer.
import { area, grow, inside, minus, plus, poly, rings } from '../real/geom.js';
import { bedsOf, border, toLine } from './border.js';
import { carpark, covers } from './build.js';
import { layOut } from './plan.js';

const FULL = 170; // metres from the street inside which they have lines, kerbs and lights. Further off they are part of the picture of the ground
const made = new WeakMap();

/** the plans of every car park in a place's map data, in the order of geo.lots. Worked out once */
export function plansFor(geo) {
  if (made.has(geo)) return made.get(geo);
  const blocks = geo.bld.map(b => (b.shop && Math.abs(area(b.p)) > 240 ? apron(b.p) : b.p)),
    shops = geo.bld.filter(b => b.shop && Math.abs(area(b.p)) > 1200).map(b => b.p),
    lanes = geo.roads.filter(r => r.aisle),
    roads = geo.roads.filter(r => !r.aisle && (r.k === 'car' || r.k === 'svc')).map(r => ({ p: r.p, w: Math.max(r.w, 5.4) }));
  const plans = (geo.lots || []).map(l =>
    l.k === 'parking' ? layOut({ ring: l.p, lanes, roads, blocks, street: !!l.side, shop: shops.some(b => touches(b, l.p, 40)) }) : null,
  );
  // where cars are sold beside a small car park, that is where they stand: it is full, with flags along the road
  for (const [x, z] of geo.yards || []) {
    const near = plans.filter(p => p && !p.street && p.bays.length > 5 && p.bays.length < 90 && p.ring.some((a, i) => toLine(a, p.ring[(i + 1) % p.ring.length], x, z) < 12)).sort((a, b) => a.bays.length - b.bays.length)[0];
    if (near) near.sale = true;
  }
  made.set(geo, plans);
  return plans;
}
/** a shop with the footpath along its front, which nobody parks on */
const apron = p => rings(grow(poly([p]), 2.6))[0] || p;
const touches = (a, b, m) => a.some(p => b.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < m)) || inside(b, ...a[0]);

/** where the surfaces of service lanes must leave room, as an area for geom.js */
export const carparkLand = (geo, R) => covers(near(geo, R));
const near = (geo, R) =>
  plansFor(geo).filter(
    p =>
      p?.bays.length &&
      p.ring.some(([x, z]) => {
        const q = R.path.nearest(x, z);
        return q.d < FULL && q.s > -FULL && q.s < R.L + FULL;
      }),
  );

/** draws those near the street. own, wide, walks: areas that are already paved, from geom.js */
export function carparks(o, R, own, wide, walks = []) {
  const { geo, path, bl, L, ext } = R,
    plans = near(geo, R),
    roads = geo.roads.filter(r => (r.k === 'car' || r.k === 'svc') && r.p.length > 1);
  const taken = (x, z, r) => {
    const q = path.nearest(x, z);
    return q.s > -ext[0] && q.s < L + ext[1] && Math.abs(q.x) < bl + 0.2 + r * 0.6;
  };
  const onRoad = (x, z) =>
    roads.some(r =>
      r.p.some((b, i) => {
        if (!i) return false;
        const a = r.p[i - 1],
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          f = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(a[0] + dx * f - x, a[1] + dz * f - z) < r.w / 2 + 0.9;
      }),
    );
  const built = plus(own, wide, walks, grow(poly(geo.bld.map(b => b.p)), 0.4)),
    trees = geo.trees || [];
  for (const p of plans) {
    const beds = bedsOf(p, { roads, full: plus(built, covers(plans.filter(q => q !== p))) }),
      planted = rings(beds);
    border(o, p, beds, { nz: R.where.nz, trees });
    const others = plans.filter(q => q !== p);
    carpark(o, p, {
      nz: R.where.nz,
      taken,
      land: minus(poly([p.ring]), own, wide),
      mouth: (x, z) => planted.some(q => inside(q, x, z)) || onRoad(x, z) || others.some(q => inside(q.ring, x, z)) || geo.bld.some(b => inside(b.p, x, z)),
      tone: 0.9 + (Math.abs(p.ring[0][0] * 7.3) % 1) * 0.25,
    });
  }
}
