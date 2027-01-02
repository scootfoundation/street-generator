// The neighbourhood round a street: numbers are sound, trees cover about as much land as they should, nothing stands
// in the designed street, and the mirrored part carries on without a hole. On the survey, on a made-up town and on invented streets.
import fs from 'node:fs';
import * as M from '../js/model.js';
import { generate } from '../js/generate.js';
import { putSurvey } from '../js/around/survey.js';
import { carryOn, fromMap, REACH } from '../js/around/record.js';
import { wings } from '../js/around/wings.js';

let bad = 0;
const ok = (v, m) => {
  if (!v) bad++, console.log('FAIL', m);
};
const L = wings([[0, 0], [20, 0], [20, 8], [8, 8], [8, 18], [0, 18]]);
ok(L.parts.length === 2 && Math.abs(L.area - 240) < 25, 'an L is two wings of its own size: ' + JSON.stringify(L));
ok(wings([[0, 0], [10, 0], [10, 6], [0, 6]]).parts.length === 1, 'a box is one wing');

function look(name, R) {
  const o = generate(R),
    n = k => (o.around[k]?.m.length || 0) / 16,
    kinds = Object.keys(o.around);
  let wild = 0,
    inRoad = 0,
    trees = 0;
  const quarter = new Set();
  for (const k of kinds) {
    const { m, c } = o.around[k];
    if (m.some(v => !Number.isFinite(v)) || c.some(v => !Number.isFinite(v))) wild++;
    for (let i = 0; i < m.length; i += 16) {
      const x = m[i + 12],
        z = m[i + 14];
      if (/^tree/.test(k)) {
        trees++;
        quarter.add(Math.floor(x / 400) + ',' + Math.floor(z / 400));
      }
      if (Math.abs(x) > 600 || Math.abs(z) > 600) continue;
      const q = R.path.nearest(x, z);
      if (q.s > 0 && q.s < R.L && Math.abs(q.x) < R.bl - 0.3) inRoad++;
    }
  }
  ok(!wild, `${name}: ${wild} kinds with broken numbers`);
  ok(!inRoad, `${name}: ${inRoad} things stand in the street`);
  ok(quarter.size >= 60, `${name}: trees in only ${quarter.size} of the squares around`);
  ok(trees > 1500 && trees < 110000, `${name}: ${trees} trees`);
  ok(o.rec.bld.length > 900 && o.rec.bld.length < 30000, `${name}: ${o.rec.bld.length} buildings`);
}
putSurvey('valley-road', JSON.parse(fs.readFileSync(new URL('../assets/around/valley-road.json', import.meta.url))));
const d = M.sample('dominion');
look('Dominion Road', M.resolve(d));
delete d.lots;
look('an invented Auckland street', M.resolve(d));
look('First Avenue', M.resolve(M.sample('')));

// a town of 15 m plots: the tree cover asked for is the tree cover that grows
const r = M.rng(3),
  bld = [],
  roads = [];
for (let z = -500; z <= 500; z += 100) {
  roads.push({ k: 'car', w: 7, p: [[-520, z], [520, z]] });
  for (const e of [-18, 18]) for (let x = -510; x < 510; x += 15) bld.push({ p: [[x, z + e - 6], [x + 10, z + e - 6], [x + 10, z + e + 6], [x, z + e + 6]], lv: 1, home: 1 });
}
const rec = fromMap({ bld, roads, green: [], water: [], trees: [] }, 'nz', r),
  near = rec.trees.filter(t => Math.hypot(t.x, t.z) < 500),
  cover = near.reduce((a, t) => a + Math.PI * t.r * t.r, 0) / (Math.PI * 500 * 500);
ok(cover > 0.2 && cover < 0.6, 'tree cover ' + cover.toFixed(2));
ok(rec.trees.every(t => Math.abs(t.x) <= REACH && Math.abs(t.z) <= REACH), 'trees past the edge');
const one = carryOn({ reg: 'nz', roads: [{ k: 'car', w: 7, p: [[-100, 50], [100, 50]] }], land: [], trees: [], bld: [] }, 100, 100).roads;
ok(one.some(q => Math.abs(q.p[0][0] - 300) < 1e-6 && Math.abs(q.p[1][0] - 100) < 1e-6), 'a street meets its mirror image');
console.log(bad ? bad + ' problems around the street' : 'surroundings ok');
if (bad) process.exit(1);
