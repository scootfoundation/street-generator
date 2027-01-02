// Motorways: a pin on one opens it, with shoulders and a barrier, its ramp joins through the verge, and nobody walks, sits or shops there.
import { generate } from '../js/generate.js';
import { Sim } from '../js/sim.js';
import { addPlace } from '../js/real/store.js';
import { readPlace } from '../js/real/osm.js';
import { resolve } from '../js/model.js';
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
way({ highway: 'motorway_link', oneway: 'yes', lanes: '1' }, [-9, 100], [-18, 40], [-32, -20], [-60, -80], [-60, -300]);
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
const sim = new Sim(R, 0);
ok(!sim.walk.length, 'people walk along a motorway');
ok(sim.veh.length > 30, 'there is next to no traffic');
console.log(bad ? `motorways: ${bad} problems` : 'motorways ok');
process.exit(bad ? 1 : 0);
