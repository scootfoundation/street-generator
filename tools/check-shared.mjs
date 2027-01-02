// Shared streets: the stone is level with the footpaths, reaches from kerb to kerb, comes down to the road at junctions, and cars ride on it.
import { generate } from '../js/generate.js';
import { Sim } from '../js/sim.js';
import { resolve, sample } from '../js/model.js';
import { isShared, paved, sharedLanes, sharedRuns } from '../js/street/shared.js';

let bad = 0;
const ok = (v, m) => {
  if (!v) {
    bad++;
    console.log('FAIL', m);
  }
};
const near = (a, b) => Math.abs(a - b) < 0.003;

ok(isShared({ highway: 'living_street', surface: 'paving_stones' }), 'a paved living street is shared');
ok(!isShared({ highway: 'living_street', surface: 'asphalt' }), 'an asphalt one is not');
ok(!isShared({ highway: 'residential', surface: 'paving_stones' }), 'nor is an ordinary street');
const lane = (t, d) => ({ t, w: 3.1, d });
ok(sharedLanes([lane('park', 1), lane('lane', 1), lane('lane', 1)]).length === 1, 'one way is one path, with no parking');
ok(sharedLanes([lane('lane', 1), lane('lane', -1)]).map(q => q.d).join() === '1,-1', 'two ways are two');

ok(!sharedRuns(resolve(sample('dominion'))).length, 'Dominion Road is not shared');

const st = sample('dominion');
delete st.lots; // what is painted on Dominion Road goes with its own lanes
for (const q of st.ver.before)
  q.strips = [
    { t: 'foot', w: 8.5, d: 1 },
    { t: 'slane', w: 3.5, d: 1 },
    { t: 'foot', w: 8.5, d: 1 },
  ];
st.active = 'before';
const R = resolve(st);
const o = generate(R);
const runs = sharedRuns(R);
ok(runs.length >= 6, `${runs.length} stretches of stone between ${R.cross.length} junctions`);
const rise = (s, x) => R.rise(...R.path.pos(s, x));
for (const [a, b] of runs) {
  const mid = (a + b) / 2;
  ok(near(rise(mid, 0), 0.149), `cars ride on the stone at ${mid.toFixed(0)} m`);
  ok(rise(mid, 4) === 0 && rise(mid, -4) === 0, `the footpath stays where it is at ${mid.toFixed(0)} m`);
}
for (const c of R.cross) ok(rise(c.s, 0) === 0, `road level in the junction at ${c.s.toFixed(0)} m`);
ok(near(paved(null, R.rise).H(...R.path.pos((runs[1][0] + runs[1][1]) / 2, 0)), 0.149), 'and where the ground is flat');
const H = (x, z) => (R.ground ? R.ground.H(x, z) : 0);
const { p } = o.mesh.plaza;
let top = 0;
for (let i = 0; i < p.length; i += 3) {
  const y = p[i + 1] - H(p[i], p[i + 2]);
  ok(y > 0.005 && y < 0.1501, `stone at ${y.toFixed(3)} m`);
  if (near(y, 0.149)) top++;
}
ok(top > 50, 'stone level with the footpath');
ok(!o.inst.bin && !o.inst.bench, 'no New York bins or benches');
const veh = new Sim(R).veh.filter(v => v.t === 'slane');
ok(veh.length > 1 && veh.every(v => v.k !== 'bus' && v.vm < 5), `${veh.length} slow cars and no buses`);
console.log(bad ? `shared streets: ${bad} problems` : 'shared streets ok');
if (bad) process.exit(1);
