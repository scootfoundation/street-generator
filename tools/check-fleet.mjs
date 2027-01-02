// Where a street opens, no two cars of one model and paint stand within 15 m of each other, parked or moving, every
// model it uses exists, and there are enough number plates for each vehicle that can be read to have its own.
import { readFileSync } from 'node:fs';
import { sample, resolve } from '../js/model.js';
import { generate } from '../js/generate.js';
import { Sim } from '../js/sim.js';
import { isCar } from '../js/fleet.js';
import { TALL } from '../js/vista.js';

const models = JSON.parse(readFileSync(new URL('../assets/cars.json', import.meta.url))).cars;
let bad = 0;
const at = (R, c) => {
  const { s, x } = R.path.nearest(c.x, c.z);
  return { s, x };
};
for (const name of ['', 'dominion'])
  for (const version of ['before', 'after']) {
    const st = sample(name);
    st.active = version;
    const R = resolve(st);
    const o = generate(R);
    const sim = new Sim(R, o);
    sim.steer(o);
    const moving = sim.veh.filter(v => isCar(v.k)).map(v => ({ ...v, x: R.path.pos(v.s, v.x)[0], z: R.path.pos(v.s, v.x)[1] }));
    const all = [...o.cars, ...moving];
    const twins = all.filter((a, i) => all.slice(0, i).some(b => a.k === b.k && a.paint === b.paint && Math.hypot(a.x - b.x, a.z - b.z) < 15));
    const count = {};
    for (const v of all) count[v.k] = (count[v.k] || 0) + 1;
    const lost = Object.keys(count).filter(k => !models[k]);
    const close = sim.veh.length + o.cars.filter(q => Math.abs(R.path.nearest(q.x, q.z).x) < 30).length;
    // a bus keeps its whole length clear of everything, and vista.js knows each kind by name
    const length = v => (v.len ?? 4.6) / 2;
    const buses = sim.veh.filter(v => /^bus/.test(v.k));
    const others = [
      ...sim.veh.filter(v => !v.hid),
      ...o.cars.map(c => ({ k: c.k, ...at(R, c) })),
    ];
    const touching = buses.flatMap(b =>
      others.filter(v => v !== b && Math.abs(v.s - b.s) < length(v) + length(b) + 0.3 && Math.abs(v.x - b.x) < 2.35),
    );
    const faults = [
      touching.length && `${touching.length} vehicles against a bus`,
      buses.some(b => !TALL[b.k]) && 'a bus that vista.js does not know',
      twins.length && `${twins.length} twins`, lost.length && 'no model for ' + lost, close > 400 && close + ' vehicles share 400 plates'].filter(Boolean);
    bad += faults.length;
    console.log(`${name || 'first'} ${version}: ${all.length} cars,`, JSON.stringify(count), faults.join(', ') || 'ok');
  }
process.exit(bad ? 1 : 0);
