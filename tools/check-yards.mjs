// A street of factories made from a small invented map: yards are laid, trucks can cross the footpath, nothing stands on the
// street, in a wall or inside something else, and few people are about.
import { fromMap } from '../js/around/record.js';
import { generate } from '../js/generate.js';
import { resolve } from '../js/model.js';
import { shedAt } from '../js/places/auckland-sheds.js';
import { inside } from '../js/real/geom.js';
import { readPlace } from '../js/real/osm.js';
import { addPlace } from '../js/real/store.js';
import { Sim } from '../js/sim.js';
import { PARKED, TRUCKS } from '../js/truck-sizes.js';

const bad = new Set(),
  ok = (v, m) => v || bad.add(m),
  LAT = -36.94,
  LON = 174.87;
let id = 1;
const els = [],
  kx = 111320 * Math.cos((LAT * Math.PI) / 180),
  way = (tags, ...p) => els.push({ type: 'way', id: id++, tags, nodes: p.map(() => id++), geometry: p.map(([x, z]) => ({ lat: LAT - z / 110540, lon: LON + x / kx })) }),
  rect = (tags, x, z, w, d) => way(tags, [x, z], [x + w, z], [x + w, z + d], [x, z + d], [x, z]);
/** the street. homes: with houses along its right side, each with a drive, in place of factories */
function street(name, homes) {
  els.length = 0;
  way({ highway: 'residential', name: 'Factory Road' }, [0, 450], [0, 0], [0, -450]);
  for (const side of homes ? [-1] : [-1, 1]) {
    rect({ landuse: 'industrial' }, side > 0 ? 9 : -169, -440, 160, 880);
    for (let z = -430, k = 0; z < 400; z += 78, k++) {
      const d = [60, 30, 90][k % 3],
        back = [14, 30, 22][k % 3];
      rect({ building: 'yes' }, side > 0 ? back : -back - d, z, d, 50);
      way({ highway: 'service' }, [0, z + 64], [side * 120, z + 64]);
    }
  }
  if (homes)
    for (let z = -430; z < 420; z += 20) {
      rect({ building: 'house' }, 16, z, 13, 12);
      way({ highway: 'service', service: 'driveway' }, [0, z + 15], [30, z + 15]);
    }
  const r = readPlace(els, { lat: LAT, lon: LON, cc: 'nz' });
  if (r.error) throw Error(r.error);
  r.st.real = addPlace(name, r.geo);
  const R = resolve(r.st);
  return { r, R, o: generate(R) };
}
const { r, R, o } = street('check-yards');

ok(R.area.kind === 'industrial', 'the street is not industrial');
ok(R.drives.length > 5, `only ${R.drives.length} crossings for 10 lanes`);
for (const d of R.drives) {
  const p = R.path.pos(d.s, d.side * R.bl * 0.5),
    k = R.layout(d.s),
    e = d.side < 0 ? k.find(q => !q.h).x0 : k.findLast(q => !q.h).x1,
    at = R.path.pos(d.s, e + d.side * 0.1);
  ok(R.dip(...at) > 0.12, 'the kerb is not dropped at a crossing');
  for (const q of ['titoki', 'pohutukawa', 'planetree', 'nikau', 'hybrid', 'suv', 'sedan'])
    for (let i = 0, m = o.inst[q]?.m || []; i < m.length; i += 16) {
      const w = R.path.nearest(m[i + 12], m[i + 14]);
      ok(!(Math.sign(w.x) === d.side && Math.abs(w.x) < R.bl + 1.5 && Math.abs(w.x) > 3 && Math.abs(w.s - d.s) < d.w / 2), `${q} stands in a crossing`);
    }
}
ok(o.mesh.turf?.p.length, 'no grass between the kerb and the footpath');
ok(o.mesh.signs_ind?.p.length, 'no names');

// boxes on the ground: in no wall, off the street, not inside each other
const SIZE = { ...TRUCKS, ...PARKED, pallets: [1, 2.6], goods: [1.1, 3.9], skip: [1.8, 3.7], lengths: [1.7, 6], cagetank: [1, 1.2], drums: [1, 1.2], forklift: [3.3, 1.2] },
  all = [];
for (const [k, [l, w]] of Object.entries(SIZE))
  for (let i = 0, m = o.inst[k]?.m || []; i < m.length; i += 16) {
    if (m[i + 13] > 1) continue; // stacked
    const [x, z, fx, fz] = [m[i + 12], m[i + 14], m[i + 8], m[i + 10]],
      pts = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([a, b]) => [x + ((fx * a * l) / 2 - (fz * b * w) / 2) * 0.97, z + ((fz * a * l) / 2 + (fx * b * w) / 2) * 0.97]);
    for (const p of pts) {
      ok(!r.geo.bld.some(b => inside(b.p, ...p)), `${k} stands in a wall`);
      ok(Math.abs(R.path.nearest(...p).x) > R.bl, `${k} stands on the footpath`);
    }
    for (const q of all) ok(!pts.some(p => inside(q.ring, ...p)) && !q.ring.some(p => inside(pts.slice(0, 4), ...p)), `${k} stands in ${q.k}`);
    all.push({ k, ring: pts.slice(0, 4) });
  }
ok(all.length > 60, `only ${all.length} things in ten yards`);
const fences = (o.inst.barfence?.cell.length || 0) + (o.inst.wirefence?.cell.length || 0);
ok(fences > 30, `only ${fences} lengths of fence`);

const sim = new Sim(R);
ok(sim.walk.length < 45, `${sim.walk.length} people on foot`);
ok(sim.veh.some(v => TRUCKS[v.k]), 'no trucks in the traffic');
for (const k of ['benchnz', 'pot', 'pottub', 'potbox', 'potclay', 'board']) ok(!o.inst[k], `${k} stands outside a factory`);
const cars = sim.veh.filter(v => v.t === 'lane').length;
ok(cars < (R.L + 200) / 15, `${cars} vehicles moving on ${Math.round(R.L)} m of street`);

// past where buildings are drawn in full, a shed has no rows of windows
const far = fromMap(r.geo, 'nz', () => 0.5, undefined, (x, z, b) => shedAt(R, x, z, b)).bld.filter(b => b.big);
ok(far.length && far.every(b => b.shed), 'a shed far off is drawn as offices');

// houses across the road from factories get no yard signs or security fences
{
  const { R, o } = street('check-yards-homes', true),
    right = (x, z) => R.path.nearest(x, z).x > 0,
    p = o.mesh.signs_ind?.p || [];
  ok(p.length, 'no names across the road from houses');
  for (let i = 0; i < p.length; i += 3) ok(!right(p[i], p[i + 2]), 'a yard sign in front of a house');
  for (const k of ['barfence', 'wirefence', 'yardgate'])
    for (let i = 0, m = o.inst[k]?.m || []; i < m.length; i += 16) ok(!right(m[i + 12], m[i + 14]), `${k} in front of a house`);
}

for (const m of bad) console.log('FAIL', m);
console.log(bad.size ? `yards: ${bad.size} problems` : `yards ok: ${all.length} things, ${fences} lengths of fence, ${R.drives.length} crossings, ${sim.walk.length} people`);
if (bad.size) process.exit(1);
