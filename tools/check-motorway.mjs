// Motorways: a pin on one opens it, with shoulders and a barrier, its ramp joins through the verge, and nobody walks, sits or shops there.
import { generate } from '../js/generate.js';
import { Sim } from '../js/sim.js';
import { addPlace } from '../js/real/store.js';
import { readPlace } from '../js/real/osm.js';
import { PACKS, apply, fit } from '../js/real/packages.js';
import { resolve } from '../js/model.js';
import { objectOf } from '../js/objects.js';
import { underneath } from '../js/street/on-bridge.js';
import { overbridges } from '../js/street/overbridges.js';
import { slips } from '../js/street/slip-lanes.js';

let bad = 0;
const ok = (v, m) => {
  if (!v) {
    bad++;
    console.log('FAIL', m);
  }
};
const lat = -36.95,
  lon = 174.9,
  kx = 111320 * Math.cos((lat * Math.PI) / 180),
  g = ([x, z]) => ({ lat: lat - z / 110540, lon: lon + x / kx });
const els = [],
  ids = new Map();
let n = 1;
const nid = p => ids.get(p.join()) || ids.set(p.join(), n++).get(p.join());
const way = (tags, ...p) => els.push({ type: 'way', id: n++, tags, nodes: p.map(nid), geometry: p.map(g) });
const M = { highway: 'motorway', name: 'Test Motorway', oneway: 'yes' };
way({ ...M, lanes: '4' }, [-9, 400], [-9, 100], [-9, -400]);
way({ ...M, lanes: '3' }, [8, -400], [8, 400]);
way({ highway: 'motorway_link', oneway: 'yes', lanes: '1', destination: 'Zoo;Mount Albert' }, [-9, 100], [-18, 40], [-32, -20], [-60, -80], [-60, -300]);
way({ highway: 'residential', name: 'Nearby Street' }, [90, -300], [90, 300]);

const near = readPlace(els, { lat, lon: lon + 88 / kx, cc: 'nz' });
ok(near.st?.name === 'Nearby Street', `a pin on the street beside it opens ${near.st?.name}`);
const { st, geo, error } = readPlace(els, { lat, lon: lon - 6 / kx, cc: 'nz' });
ok(!error, error);
const T = st.ver.before[0].strips.map(q => q.t + (q.t === 'lane' && q.d < 0 ? '<' : '')).join(' ');
ok(T === 'mverge shoul lane lane lane lane shoul mbar shoul lane< lane< lane< shoul mverge', `its cross section is ${T}`);
st.real = addPlace('check-motorway', geo);
const R = resolve(st),
  o = generate(R);
const across = R.layout(R.L / 2).find(q => q.t === 'lane');
ok(Math.abs(R.path.pos(R.L / 2, across.x0)[0] + 10) < 0.3, `the first lane starts at ${R.path.pos(R.L / 2, across.x0)[0].toFixed(1)}, not -10 (the pin is at -6)`);
const S = slips(R);
ok(S?.lanes.length === 1, 'the ramp does not join');
let left = 0;
for (const k of ['lawn', 'metal', 'precast', 'kerb'])
  for (let i = 0, m = o.mesh[k] || { i: [] }; i < m.i.length; i += 3) {
    const [x, y, z] = [0, 1, 2].map(d => (m.p[m.i[i] * 3 + d] + m.p[m.i[i + 1] * 3 + d] + m.p[m.i[i + 2] * 3 + d]) / 3);
    if (y > 0.1 && y < 4 && S.at(x, z)) left++;
  }
ok(left < 4, `${left} pieces of verge or rail stand in the ramp`);
ok(o.mesh.metal?.i.length, 'no guardrail');
ok(!o.people.length, `${o.people.length} people stand beside a motorway`);
for (const k of ['benchnz', 'pot', 'board', 'bin']) ok(!o.inst[k], `a ${k} stands beside a motorway`);
// the signs before the exit: what the map says, clear of the traffic, and facing it
ok(o.roadNames?.some(k => k.includes('"Zoo","Mount Albert"')), `no sign says where the ramp goes: ${o.roadNames}`);
const sign = o.mesh.roadsign || { p: [], n: [] };
let over = 0;
for (let i = 0; i < sign.p.length; i += 3) {
  const q = R.path.nearest(sign.p[i], sign.p[i + 2]);
  if (!R.layout(q.s).some(l => l.t === 'lane' && q.x > l.x0 && q.x < l.x1)) continue;
  over++;
  ok(sign.p[i + 1] > 5.4, `a sign hangs ${sign.p[i + 1].toFixed(1)} m over a lane`);
}
ok(over, 'no sign hangs over the lanes');
const post = o.mesh.metal || { p: [] };
let legs = 0;
for (let i = 0; i < post.p.length; i += 3) {
  const q = R.path.nearest(post.p[i], post.p[i + 2]);
  if (post.p[i + 1] < 5 && R.layout(q.s).some(l => l.t === 'lane' && q.x > l.x0 && q.x < l.x1)) legs++;
}
ok(!legs, `${legs} corners of metal stand in the lanes`);
const sim = new Sim(R, 0);
ok(!sim.walk.length, 'people walk along a motorway');
ok(sim.veh.length > 30, 'there is next to no traffic');
// the same with a road over it: the deck clears the traffic, its ends meet the land, and the street itself stays where it was
way({ highway: 'secondary', name: 'Over Road', lanes: '2' }, [-300, -60], [-75, -60]);
way({ highway: 'secondary', name: 'Over Road', lanes: '2', bridge: 'yes', layer: '1' }, [-75, -60], [45, -60]);
way({ highway: 'secondary', name: 'Over Road', lanes: '2' }, [45, -60], [300, -60]);
const two = readPlace(els, { lat, lon: lon - 6 / kx, cc: 'nz' });
two.st.real = addPlace('check-motorway-bridge', two.geo);
const R2 = resolve(two.st),
  o2 = generate(R2),
  [b] = overbridges(R2);
ok(overbridges(R2).length === 1, `${overbridges(R2).length} bridges, not one`);
ok(b.y > 5.5 && b.y < 9, `the bridge is ${b.y} m up`);
for (const p of [b.p[0], b.p.at(-1)]) ok(Math.abs(o2.G.H(...p) - b.y) < 0.4, `the land at its end is at ${o2.G.H(...p).toFixed(1)} m, and the deck at ${b.y.toFixed(1)}`);
for (let s = 0; s < R2.L; s += 20) for (const x of [-R2.bl + 2, 0, R2.bl - 2]) ok(Math.abs(o2.G.H(...R2.path.pos(s, x))) < 0.6, `the motorway is lifted at ${s} m`);
// the ramp beside it: level from side to side, no cliff along it, and no column in it
const ramp = two.geo.roads.find(r => r.slip === 2).p;
let prev = null;
for (let i = 1; i < ramp.length; i++)
  for (let k = 0; k <= 10; k++) {
    const [a, b] = [ramp[i - 1], ramp[i]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      v = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
      p = [a[0] + v[0] * l * (k / 10), a[1] + v[1] * l * (k / 10)],
      [h, m, q] = [-1.7, 0, 1.7].map(w => o2.G.H(p[0] - v[1] * w, p[1] + v[0] * w));
    ok(Math.abs(h - q) < 0.35, `the ramp leans by ${Math.abs(h - q).toFixed(1)} m at ${p.map(Math.round)}`);
    if (prev) ok(Math.abs(m - prev.m) < 0.13 * Math.hypot(p[0] - prev.p[0], p[1] - prev.p[1]) + 0.1, `the ramp jumps ${(m - prev.m).toFixed(1)} m at ${p.map(Math.round)}`);
    prev = { m, p };
    for (let j = 0, c = o2.mesh.precast; j < c.p.length; j += 3)
      if (c.p[j + 1] - m < 3 && Math.hypot(c.p[j] - p[0], c.p[j + 2] - p[1]) < 1.7) {
        ok(false, `something stands in the ramp at ${p.map(Math.round)}`);
        break;
      }
  }
let low = 9;
for (const k of ['precast', 'asphalt'])
  for (let i = 0, m = o2.mesh[k]; i < m.p.length; i += 3) {
    const q = R2.path.nearest(m.p[i], m.p[i + 2]);
    // between the rows of columns, over the lanes
    const lane = R2.layout(q.s).find(l => l.t === 'lane' && q.x > l.x0 && q.x < l.x1);
    if (lane && Math.abs(q.s - b.s) < 9 && m.p[i + 1] > 0.5) low = Math.min(low, m.p[i + 1]);
  }
ok(low > 4.3 && low < 9, `something hangs ${low.toFixed(1)} m over the lanes`);
// a street that is the bridge: a pin on it opens it, the motorway passes well below, and nothing grows or hangs on the way
const hung = [];
els.splice(0);
way({ ...M, lanes: '3' }, [-9, 400], [-9, -400]);
way({ ...M, lanes: '3' }, [8, -400], [8, 400]);
const H3 = { highway: 'secondary', name: 'High Road', lanes: '4' };
way(H3, [-300, 0], [-32, 0]);
way({ ...H3, bridge: 'yes', layer: '1' }, [-32, 0], [32, 0]);
way(H3, [32, 0], [300, 0]);
const three = readPlace(els, { lat, lon, cc: 'nz' });
ok(three.st?.name === 'High Road', `a pin on the bridge opens ${three.st?.name}`);
three.st.real = addPlace('check-motorway-high', three.geo);
const R3 = resolve(three.st),
  o3 = generate(R3),
  U3 = underneath(R3);
ok(U3?.at.length === 2, `${U3?.at.length} carriageways pass under it, not 2`);
for (const q of U3?.at || []) {
  ok(Math.abs(o3.G.H(...q.p)) < 0.3, 'the street drops where it is a bridge');
  for (const z of [0, 20, -50]) ok(o3.G.low(q.p[0], z) < -6, `the motorway is only ${o3.G.low(q.p[0], z).toFixed(1)} m down at ${z}`);
}
for (const k in o3.mesh)
  for (let i = 0, m = o3.mesh[k]; i < m.p.length; i += 3) {
    const [x, y, z] = m.p.slice(i, i + 3);
    if (Math.abs(x) < 120 && Math.abs(z) < 80 && y > -5.7 && y < -1.2 && Math.min(Math.abs(x + 9), Math.abs(x - 8)) < 4.5) hung.push(k);
  }
// nothing that lies on the ground stretches from the street down to the motorway
for (const k of ['asphalt', 'flags', 'kerb', 'lawn', 'turf'])
  for (let i = 0, m = o3.mesh[k] || { i: [] }; i < m.i.length; i += 3) {
    const t = m.i.slice(i, i + 3),
      y = t.map(v => m.p[v * 3 + 1]);
    if (Math.max(...y) - Math.min(...y) > 3 && t.some(v => Math.abs(R3.path.nearest(m.p[v * 3], m.p[v * 3 + 2]).x) < R3.bl)) hung.push(k);
  }
ok(!hung.length, `${hung.length} corners hang over the motorway: ${[...new Set(hung)]}`);
for (const k in o3.inst)
  if (objectOf(k).rooted) for (let i = 0, m = o3.inst[k].m; i < m.length; i += 16) ok(Math.abs(m[i + 12]) > 15 || Math.abs(m[i + 14]) > R3.bl, `a ${k} grows on the bridge`);
// proposals: a motorway keeps its lanes and gets no footpaths, and a wide road keeps two lanes each way beside a busway
for (const k in PACKS) {
  const t = structuredClone(st);
  apply(t, geo, PACKS[k].o);
  const was = st.ver.before[0].strips,
    now = t.ver.after[0].strips,
    buses = now.filter(q => q.t === 'bus').length;
  ok(now.length === was.length && now.every((q, i) => q.t === was[i].t || q.t === 'bus'), `${k} changes a motorway to ${now.map(q => q.t).join(' ')}`);
  ok(buses === (/^bus/.test(PACKS[k].o.transit) ? 2 : 0), `${k} puts ${buses} bus lanes on a motorway`);
}
for (const stop of [false, true]) {
  const { strips, missing } = fit(36, PACKS.busway.o, { left: true, ways: 2, stop }),
    t = strips.map(q => q.t).join(' ');
  ok(strips.filter(q => q.t === 'lane').length === 4 && !missing.length, `a busway on a 36 m road: ${t}, without ${missing}`);
  ok(t.includes(stop ? 'lane stop bus bus stop lane' : 'lane green bus bus green lane'), `a busway is laid out as ${t}`);
}
console.log(bad ? `motorways: ${bad} problems` : 'motorways ok');
process.exit(bad ? 1 : 0);
