// Which sides of a big shop are its front. Shops turn to where people park, so that is looked for first, and then to the road.
// Plain numbers: no renderer.
import { inside } from '../real/geom.js';
import { corners } from '../carpark/plan.js';
import { plansFor } from '../carpark/places.js';
import { sitesFor } from './sites.js';

/** face f at u metres along and n metres out */
const spot = (f, u, n) => [f.ox + f.ux * u + f.nx * n, f.oz + f.uz * u + f.nz * n];

function nearRoad(roads, x, z, more) {
  return roads.some(r =>
    r.p.some((b, i) => {
      if (!i) return false;
      const a = r.p[i - 1],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        k = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(a[0] + dx * k - x, a[1] + dz * k - z) < r.w / 2 + more;
    }),
  );
}

/**
 * Looks at every face of a building and says what it is: f.sees is 'cars', 'road', 'lane', 'wall' or '', f.front is true for a front,
 * f.clear how far out the ground is free of parked cars (4 m at most). Returns the main front.
 * all: a mall, with a front wherever there is parking. open: glass on every side that looks onto parking or a road
 */
export function fronts(faces, { geo, me, all, open }) {
  const lots = [...geo.lots.filter(l => l.k === 'parking'), ...sitesFor(geo).stations.map(q => ({ p: q.land }))],
    roads = geo.roads.filter(r => r.k === 'car'),
    lanes = geo.roads.filter(r => r.k === 'svc');
  const near = geo.bld.filter(b => b !== me && Math.hypot(b.p[0][0] - faces[0].ox, b.p[0][1] - faces[0].oz) < 200);
  for (const f of faces) {
    const count = { cars: 0, road: 0, lane: 0, wall: 0 };
    for (const k of [0.15, 0.38, 0.62, 0.85]) {
      if (near.some(b => inside(b.p, ...spot(f, f.W * k, 1.5)) || inside(b.p, ...spot(f, f.W * k, 5)))) {
        count.wall++;
        continue;
      }
      const at = [6, 11, 17].map(n => spot(f, f.W * k, n));
      if (at.some(p => lots.some(l => inside(l.p, ...p)))) count.cars++;
      else if (at.some(p => nearRoad(roads, ...p, 3))) count.road++;
      else if (at.some(p => nearRoad(lanes, ...p, 2))) count.lane++;
    }
    f.sees = ['cars', 'road', 'lane', 'wall'].find(k => count[k] >= 2) || '';
    f.score = f.W * { cars: 1, road: 0.55, lane: 0.2, wall: 0, '': 0.1 }[f.sees];
  }
  const main = faces.reduce((a, b) => (b.score > a.score ? b : a));
  for (const f of faces) {
    const same = f.nx * main.nx + f.nz * main.nz > 0.8;
    f.front = f === main || (f.W > (all ? 16 : 7) && (all ? f.sees === 'cars' : open ? /cars|road/.test(f.sees) : same && f.sees === main.sees));
    if (f.front || f.W > 14) f.clear = room(f, geo);
  }
  return main;
}

function room(f, geo) {
  let least = 4;
  for (const p of plansFor(geo))
    for (const q of p?.bays || []) {
      if (Math.hypot(q.x - f.ox, q.z - f.oz) > f.W + 8) continue;
      for (const [x, z] of corners(q)) {
        const u = (x - f.ox) * f.ux + (z - f.oz) * f.uz,
          n = (x - f.ox) * f.nx + (z - f.oz) * f.nz;
        if (u > -0.5 && u < f.W + 0.5 && n > -1) least = Math.min(least, Math.max(0, n));
      }
    }
  // and lanes that hug the wall
  for (const n of [1, 2, 3])
    if ([0.2, 0.5, 0.8].some(k => nearRoad(geo.roads, ...spot(f, f.W * k, n), 0))) least = Math.min(least, n - 0.4);
  return least;
}
