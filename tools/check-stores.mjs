// Big stores, malls and rows of shops on made-up land: each turns its front to the car park, every board is in the open in front of
// its wall, no name is used twice while others are free, and nothing is drawn far outside the outline.
import { rampPlace } from '../js/carpark/floor-ramps.js';
import { inside } from '../js/real/geom.js';
import { yardsFor } from '../js/retail/yards.js';
import { plansFor } from '../js/carpark/places.js';
import { serving } from '../js/retail/fast.js';
import { Out } from '../js/street/out.js';
import { parkingBuilding } from '../js/carpark/tower.js';
import { store, storeKind } from '../js/retail/store.js';
import { RETAIL, SELLS, designs } from '../js/retail/signs.js';
import { roadside, sitesFor } from '../js/retail/sites.js';
import { TRADES } from '../js/shops.js';
import { box } from '../js/real/geom.js';

const bad = [];
const rect = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
// outlines run so that their faces look outwards, as city.js has them
const facesOf = ring =>
  ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length],
      W = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / W,
      uz = (b[1] - a[1]) / W;
    return { ox: a[0], oz: a[1], ux, uz, nx: -uz, nz: ux, W };
  });
const STEPPED = [[0, 0], [70, 0], [70, 50], [40, 50], [40, 44], [0, 44]];
const CASES = [
  ['row', rect(0, 0, 54, 15), 7],
  ['big', rect(0, 0, 50, 40), 1],
  ['food', STEPPED, 1],
  ['mall', rect(0, 0, 150, 110), 2],
];
const o = new Out();
CASES.forEach(([kind, shape, least], n) => {
  const east = n * 300,
    ring = shape.map(([x, z]) => [x + east, z]).reverse(),
    deep = Math.max(...shape.map(p => p[1])),
    b = { p: ring, lv: 2, shop: 1, c: box(ring), ...(kind === 'mall' ? { use: 'mall' } : {}), ...(kind === 'food' ? { sells: 'food' } : {}) },
    geo = { bld: [b], roads: [], lots: [{ k: 'parking', p: rect(east - 5, deep + 0.5, 160, 45) }] };
  const R = { where: { nzKit: true }, area: { at: () => 'mall' } };
  const is = storeKind(b, R);
  if (is !== kind) bad.push(`the ${kind} is taken for a ${is}`);
  const from = o.boards?.length || 0,
    faces = facesOf(ring),
    made = store(o, { b, kind, ring, faces, geo });
  const boards = o.boards.slice(from);
  if (boards.length < least) bad.push(`${kind}: ${boards.length} names on it, and not ${least}`);
  for (const q of boards) {
    if (q.nz < 0.9) bad.push(`${kind}: a name looks away from the car park`);
    if (q.z < deep - 7 || q.z > deep + 4) bad.push(`${kind}: a name hangs at ${q.z.toFixed(1)}, and the front is at ${deep}`);
    if (q.y > made.h + 2.5 || q.y < 2.4) bad.push(`${kind}: a name hangs ${q.y.toFixed(1)} m up`);
  }
  for (const k in o.mesh)
    for (let i = 0; i < o.mesh[k].p.length; i += 3) {
      const [x, y, z] = o.mesh[k].p.slice(i, i + 3);
      if (![x, y, z].every(Number.isFinite)) {
        bad.push(`${kind}: ${k} has a corner that is not a number`);
        break;
      }
      if (x > east - 50 && (x < east - 5 || z < -5 || z > deep + 5)) {
        bad.push(`${kind}: ${k} reaches ${x.toFixed(1)}, ${z.toFixed(1)}, outside the building`);
        break;
      }
    }
});
const small = o.boards.filter(q => designs('small').includes(q.i)).map(q => q.i);
if (new Set(small).size < small.length) bad.push('two small shops share a name while others are free');
if (storeKind({ p: rect(0, 0, 50, 40), lv: 2, c: box(rect(0, 0, 50, 40)) }, { where: { nzKit: true }, area: { at: () => 'suburb' } })) bad.push('a big store stands among houses');
for (const s of SELLS) if (!TRADES.some(t => t[0] === s.trade)) bad.push(`no room is drawn for a shop that sells ${s.trade}`);
// petrol stations: one under a roof from the map and one that is only a point, each with its sign beside the road and not on it
{
  const road = { k: 'car', rank: 4, w: 14, p: [[-200, 0], [200, 0]] },
    lane = { k: 'svc', w: 4, p: [[-80, 10], [-80, 40]] },
    shop = rect(-50, 44, 12, 9),
    geo = { lat: -36.9, lon: 174.8, roads: [road, lane], lots: [], trees: [], bld: [{ p: shop, lv: 1 }], roofs: [rect(-58, 20, 24, 12), rect(60, 60, 20, 3)], fuel: [{ at: [-45, 27] }, { at: [-44, 25] }, { at: [80, 14] }] },
    { stations, roofs } = sitesFor(geo);
  if (stations.length !== 2 || roofs.length !== 1) bad.push(`${stations.length} petrol stations and ${roofs.length} other roofs, and not 2 and 1`);
  if (stations[0]?.shop !== geo.bld[0]) bad.push('the shop of the petrol station is not found');
  for (const q of stations) {
    if (Math.abs(q.z) - q.d / 2 < 7) bad.push('a petrol station stands on the road');
    const at = roadside(geo, q.x, q.z);
    if (!at) bad.push('there is no room for a price sign');
    else if (Math.abs(at.z) < 9 || Math.abs(at.z) > 20 || Math.abs(at.x + 80) < 3) bad.push(`a price sign stands at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}`);
  }
}
// a parking building on a slope: cars on every floor, none of them in the ground or outside the walls
{
  const q = new Out(),
    ring = rect(0, 0, 60, 34).reverse(),
    slope = (x, z) => (34 - z) * -0.2; // it falls away from the road, which is at z = 40
  q.G = { H: slope };
  const b = { p: ring, lv: 4, k: 1, sells: 'park', c: box(ring) },
    geo = { lat: -36.9, lon: 174.8, bld: [b], roads: [{ k: 'car', rank: 3, w: 9, p: [[-50, 42], [110, 42]] }], lots: [] };
  const made = parkingBuilding(q, { b, ring, faces: facesOf(ring), geo });
  if (made.h < 12 || made.h > 15) bad.push(`a parking building of four floors is ${made.h} m high`);
  const floors = new Set();
  for (const k of ['hybrid', 'suv', 'sedan', 'pickup'])
    for (let i = 0; i < (q.inst[k]?.cell.length || 0); i++) {
      const [x, , z] = q.inst[k].m.slice(i * 16 + 12, i * 16 + 15),
        y = q.inst[k].fix.get(i) + q.inst[k].m[i * 16 + 13];
      floors.add(Math.round(y / 3));
      if (x < 2 || x > 58 || z < 2 || z > 32) bad.push('a car sticks out of a parking building');
      if (y < slope(x, z) - 0.7) bad.push('a car on a floor of a parking building is in the ground');
    }
  if (floors.size < 6) bad.push(`there are cars on ${floors.size} floors of a parking building, and it has 4, a roof and one or two below the road`);
}
// the food is handed out of the wall beside the lane, whichever side of the building that is
{
  const ring = rect(0, 0, 20, 12).reverse(),
    all = facesOf(ring);
  for (const [side, p] of [['south', [[-10, 15], [30, 15]]], ['west', [[-3, -10], [-3, 22]]], ['east', [[23, -10], [23, 22]]]]) {
    const f = serving(all, { roads: [{ thru: 1, p }] }),
      on = f.nz > 0.9 ? 'south' : f.nx < -0.9 ? 'west' : f.nx > 0.9 ? 'east' : 'north';
    if (on !== side) bad.push(`the lane is on the ${side} side of a drive-through and its window on the ${on} side`);
  }
}
// the ramps between its floors: from one floor to the next, inside the walls, with no car on them
{
  const q = new Out(),
    ring = rect(0, 0, 60, 34).reverse(),
    b = { p: ring, lv: 3, k: 1, sells: 'park', c: box(ring) },
    F = facesOf(ring),
    at = rampPlace(ring, F, F[0]);
  parkingBuilding(q, { b, ring, faces: facesOf(ring), geo: { lat: -36.9, lon: 174.8, bld: [b], roads: [{ k: 'car', rank: 3, w: 9, p: [[-50, 42], [110, 42]] }], lots: [] } });
  if (!at) bad.push('a parking building of 60 by 34 m has no ramps');
  else {
    if (at.keep.some(p => !inside(ring, ...p))) bad.push('a ramp sticks out of its parking building');
    for (const k of ['hybrid', 'suv', 'sedan', 'pickup'])
      for (let i = 0; i < (q.inst[k]?.cell.length || 0); i++) if (inside(at.keep, q.inst[k].m[i * 16 + 12], q.inst[k].m[i * 16 + 14])) bad.push('a car stands on a ramp');
  }
  if (rampPlace(rect(0, 0, 20, 15), facesOf(rect(0, 0, 20, 15).reverse()), facesOf(rect(0, 0, 20, 15))[0])) bad.push('a ramp is squeezed into a small building');
}
// car yards: on free ground beside the road, behind the footpath and off the lanes, or in the small car park they have
{
  const road = { k: 'car', rank: 4, w: 12, p: [[-200, 0], [200, 0]] },
    shop = { p: rect(-20, 24, 40, 20), lv: 1 },
    lot = { k: 'parking', p: rect(100, 14, 36, 17) },
    geo = { lat: -36.9, lon: 174.8, roads: [road, { k: 'svc', w: 4, p: [[22, 6], [22, 60]] }], lots: [lot], bld: [shop], yards: [[0, 30], [118, 34]] },
    q = yardsFor(geo)[0];
  if (!q) bad.push('no room is found for a car yard');
  else if (q.z - q.d / 2 < 9.5 || q.z + q.d / 2 > 24 || q.x + q.w / 2 > 20) bad.push(`a car yard lies at ${q.x.toFixed(1)}, ${q.z.toFixed(1)}, on the footpath, the lane or the building`);
  if (!plansFor(geo)[0].sale) bad.push('the cars for sale are not in the car park beside the shop');
}
// letters the cut-down fonts do not have
for (const [, t, [font]] of RETAIL.long) if (/[^A-Z&7 ]|[JX]/.test(t.join(' ')) || (font === 'soft' && /Q/.test(t[0])) ) bad.push(`"${t.join(', ')}" has letters that are not in assets/fonts: see tools/sign-fonts.py`);
console.log(bad.length ? [...new Set(bad)].join('\n') : `${CASES.length} stores, ${o.boards.length} names`);
if (bad.length) process.exit(1);
