// Car parks fit the land they are given: every bay is inside it, clear of buildings, roads and each other, and about as many
// fit as on real ones. On made-up shapes, with and without lanes that are known.
import { corners, layOut } from '../js/carpark/plan.js';
import { bedsOf } from '../js/carpark/border.js';
import { inside, poly, rings } from '../js/real/geom.js';

const bad = [];
const turn = (P, a, x = 0, z = 0) => P.map(([p, q]) => [x + p * Math.cos(a) - q * Math.sin(a), z + p * Math.sin(a) + q * Math.cos(a)]);
const rect = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]];
const L = [[0, 0], [60, 0], [60, 20], [22, 20], [22, 55], [0, 55]];
const WEDGE = [[0, 0], [70, 8], [58, 40], [12, 31]];
// name, what it is given, and the fewest and most bays that would look right
const CASES = [
  ['behind a shop', { ring: rect(18, 24), roads: [{ p: [[9, -20], [9, 0]], w: 5 }] }, 10, 18],
  ['one row', { ring: rect(30, 5.5) }, 9, 12],
  ['along a kerb', { ring: rect(40, 2.3), street: true }, 5, 7],
  ['across a kerb', { ring: rect(25, 5), street: true }, 8, 10],
  ['a large field', { ring: rect(120, 80), shop: true }, 250, 350],
  ['an L', { ring: L }, 40, 80],
  ['a wedge', { ring: WEDGE }, 45, 90],
  ['round a building', { ring: rect(60, 60), blocks: [rect(26, 26).map(p => [p[0] + 17, p[1] + 17])] }, 50, 110],
  ['lanes known', { ring: rect(70, 50), lanes: [9, 25, 41].map(z => ({ p: [[3, z], [67, z]] })), roads: [{ p: [[-20, 25], [1, 25]], w: 6 }] }, 105, 150],
  ['a drive through it', { ring: rect(80, 40), roads: [{ p: [[40, -10], [40, 50]], w: 6 }] }, 60, 120],
  ['on a roof', { ring: rect(60, 40), plain: true }, 60, 100],
  ['too small', { ring: rect(3, 3) }, 0, 1],
  ['a sliver', { ring: [[0, 0], [50, 0], [50, 1]] }, 0, 8],
];
const overlap = (a, b) => {
  for (const k of [a, b])
    for (const [c, s] of [[k.c, k.s], [-k.s, k.c]]) {
      const A = corners(a).map(p => p[0] * c + p[1] * s),
        B = corners(b).map(p => p[0] * c + p[1] * s);
      if (Math.min(Math.max(...A), Math.max(...B)) - Math.max(Math.min(...A), Math.min(...B)) < 0.3) return false;
    }
  return true;
};
for (const [name, given, few, most] of CASES)
  for (const a of [0, 0.4, 2.1]) {
    const move = P => turn(P, a, 130, -45),
      g = { ...given, ring: move(given.ring), blocks: (given.blocks || []).map(move), roads: (given.roads || []).map(r => ({ ...r, p: move(r.p) })), lanes: (given.lanes || []).map(r => ({ p: move(r.p) })) },
      q = layOut(g),
      all = [...q.bays, ...q.isles, ...q.trolleys],
      at = `${name}, turned ${a}`;
    if (q.bays.length < few || q.bays.length > most) bad.push(`${at}: ${q.bays.length} bays, should be ${few} to ${most}`);
    if (all.some(b => corners(b, -0.15).some(p => !inside(g.ring, ...p)))) bad.push(`${at}: something lies outside it`);
    if (all.some(b => corners(b, -0.15).some(p => g.blocks.some(k => inside(k, ...p))))) bad.push(`${at}: something is inside a building`);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (overlap(all[i], all[j])) bad.push(`${at}: two things overlap at ${all[i].x.toFixed(0)}, ${all[i].z.toFixed(0)}`);
    if (name === 'a large field' && (!q.isles.length || !q.lamps.length || q.trolleys.length < 3 || !q.bays.some(b => b.kind === 'mobility'))) bad.push(`${at}: lacks islands, lights, trolley bays or mobility bays`);
    if (given.plain && (q.isles.length || q.lamps.length)) bad.push(`${at}: trees or lights on a plain one`);
  }
// the planting along the road leaves the way in, the bays and the footpath alone
for (const drive of [true, false]) {
  const ring = rect(70, 40),
    roads = [{ k: 'car', w: 10, p: [[-60, -9], [130, -9]] }, ...(drive ? [{ k: 'svc', w: 5, p: [[20, -9], [20, 20]] }] : [])],
    plan = layOut({ ring, roads: roads.slice(1) }),
    path = poly([[[-60, -4], [130, -4], [130, -1.2], [-60, -1.2]]]),
    beds = rings(bedsOf(plan, { roads, full: path })),
    planted = (x, z) => beds.some(r => inside(r, x, z));
  let long = 0;
  for (let x = 0.5; x < 70; x++) long += [-1, -0.5, 0, 0.5, 1].some(z => planted(x, z)) ? 1 : 0;
  if (long < 35 || long > 66) bad.push(`planting along ${long} m of a car park 70 m long beside a road`);
  if (drive && [17.5, 20, 22.5].some(x => planted(x, -0.6) || planted(x, 0.5))) bad.push('planting stands in the way in');
  if (beds.some(r => r.some(p => p[1] < -1.25 || p[1] > 41.9))) bad.push('planting stands on the footpath');
  if (plan.bays.some(q => corners(q, -0.1).some(p => planted(...p)))) bad.push('planting stands in a bay');
  if (planted(35, 40) || planted(35, 41)) bad.push('planting on the side away from the road');
}
console.log(bad.slice(0, 20).join('\n') || `car parks fit ${CASES.length} shapes of land`);
if (bad.length) process.exit(1);
