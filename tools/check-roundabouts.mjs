// Roundabouts: the street runs through one, the round road is clear, the island is in the middle, and traffic and people go round it.
import { generate } from '../js/generate.js';
import { addPlace } from '../js/real/store.js';
import { readPlace } from '../js/real/osm.js';
import { resolve } from '../js/model.js';
import { roundX, rounds } from '../js/street/roundabouts.js';

let bad = 0;
const ok = (v, m) => {
  if (!v) {
    bad++;
    console.log('FAIL', m);
  }
};
// a made-up main road and side road, each split in two where it meets a ring of 9 m, as the map draws them
const lat = -36.95,
  lon = 174.9,
  kx = 111320 * Math.cos((lat * Math.PI) / 180),
  g = ([x, z]) => ({ lat: lat - z / 110540, lon: lon + x / kx });
const els = [],
  ids = new Map();
let n = 1;
const nid = p => ids.get(p.join()) || ids.set(p.join(), n++).get(p.join());
const way = (tags, ...p) => els.push({ type: 'way', id: n++, tags, nodes: p.map(nid), geometry: p.map(g) });
const on = a => [9 * Math.cos((a * Math.PI) / 180), 9 * Math.sin((a * Math.PI) / 180)].map(v => +v.toFixed(3));
way({ highway: 'secondary', junction: 'roundabout' }, ...Array.from({ length: 25 }, (_, i) => on(i * 15)));
for (const [name, a, far] of [
  ['Main Road', 90, [0, 300]],
  ['Main Road', 270, [0, -300]],
  ['Side Road', 0, [200, 0]],
]) {
  const t = { highway: 'secondary', name },
    X = far.map(v => Math.sign(v) * 28);
  way(t, far, X);
  way({ ...t, oneway: 'yes' }, X, on(a - 15));
  way({ ...t, oneway: 'yes' }, on(a + 15), X);
}
const { st, geo, error } = readPlace(els, { lat: lat - 80 / 110540, lon, cc: 'nz' });
ok(!error, error);
ok(st.cross.length === 1 && st.cross[0].round, 'the ring is not read as one roundabout');
st.real = addPlace('check-roundabouts', geo);
const R = resolve(st),
  o = generate(R),
  [q] = rounds(R);
ok(R.L > 300, `the street stops at the roundabout: ${R.L.toFixed(0)} m`);
ok(Math.hypot(q.x, q.z + 80) < 1, `the roundabout is at ${q.x.toFixed(1)},${q.z.toFixed(1)}`);
const from = (x, z) => Math.hypot(x - q.x, z - q.z),
  left = {};
let grass = 0;
for (const k of ['flags', 'lawn', 'kerb', 'conc', 'edge', 'white', 'yellow'])
  for (let i = 0, m = o.mesh[k] || { i: [] }; i < m.i.length; i += 3) {
    const [x, , z] = [0, 1, 2].map(d => (m.p[m.i[i] * 3 + d] + m.p[m.i[i + 1] * 3 + d] + m.p[m.i[i + 2] * 3 + d]) / 3),
      r = from(x, z);
    if (r > q.r + 0.1 && r < q.R - 0.6) left[k] = (left[k] || 0) + 1;
    if (k === 'lawn' && r < q.r) grass++;
  }
ok(!Object.keys(left).length, `left in the round road: ${JSON.stringify(left)}`);
ok(grass, 'no grass on the island');
for (const k in o.inst)
  for (let i = 0, m = o.inst[k].m; i < m.length; i += 16) {
    const r = from(m[i + 12], m[i + 14]);
    ok(r > q.R || r < 1, `a ${k} stands ${r.toFixed(1)} m from the middle`);
  }
// an island with a keep left sign on each of its three roads, which the traffic passes without touching
ok(o.inst.keepleft?.m.length === 48, `${(o.inst.keepleft?.m.length || 0) / 16} keep left signs, not 3`);
const top = o.mesh.conc;
for (let i = 0; i < top.p.length; i += 3) {
  const [x, , z] = top.p.slice(i, i + 3),
    w = R.path.nearest(x, z);
  if (from(x, z) < q.R || from(x, z) > q.R + 8 || Math.abs(w.x) > 1.2) continue;
  for (const d of [1, -1]) ok(Math.abs(roundX(R, w.s, -d * 1.55, d).x - w.x) > 0.95, `traffic going ${d} runs over the island at ${(w.s - q.s).toFixed(1)} m`);
}
for (let s = q.s - 30; s < q.s + 30; s += 0.5)
  for (const d of [1, -1]) {
    const v = roundX(R, s, -d * 1.55, d),
      r = Math.hypot(v.x, s - q.s),
      w = roundX(R, s, d * 6, 0);
    ok(r > q.r + 0.8 && (Math.abs(v.x) < 2 || v.x * d < 0), `traffic going ${d} is ${r.toFixed(1)} m from the middle at ${(s - q.s).toFixed(0)} m`);
    ok(Math.hypot(w.x, s - q.s) > q.R + 1, 'people walk on the round road');
  }
console.log(bad ? `roundabouts: ${bad} problems` : 'roundabouts ok');
process.exit(bad ? 1 : 0);
