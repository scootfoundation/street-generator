// Bikes stay on their lane and clear of the kerbs, junctions and places where the lane shifts included, and none go missing.
import * as M from '../js/model.js';
import { Sim } from '../js/sim.js';
import { GRIP } from '../js/bike-line.js';

let bad = 0;
const streets = ['', 'dominion'].map(n => [n || 'new york', M.sample(n)]);
for (const k of ['Two-way main street', 'Avenue with bus island', 'Two-way bus corridor']) {
  const st = M.sample('');
  for (const q of st.ver.after) q.strips = M.preset(k);
  streets.push([k, st]);
}
for (const [name, st] of streets) {
  st.active = 'after';
  const R = M.resolve(st), sim = new Sim(R), start = sim.veh.filter(q => q.t === 'bike').length;
  let seen = 0, over = 0, near = 0, worst = -9, where = '';
  for (let t = 0; t < 90; t += 0.25) {
    for (const q of sim.veh) {
      if (q.t !== 'bike' || q.hid) continue;
      const A = R.layout(q.s), i = A.findIndex(l => l.t === 'bike' && q.x > l.x0 && q.x < l.x1);
      seen++;
      if (i < 0) { over++; continue }
      const l = A[i], out = (n, gap) => GRIP + (!n || n.h ? 0.35 : 0) - gap; // how far the handlebars reach past the lane, or over the gutter by a kerb
      const d = Math.max(out(A[i - 1], q.x - l.x0), out(A[i + 1], l.x1 - q.x));
      if (d > 0.02) near++;
      if (d > worst) { worst = d; where = `${q.s.toFixed(0)} m, second ${t}` }
    }
    for (let i = 0; i < 5; i++) sim.step(0.05);
  }
  const ok = start > 5 && seen > 1000 && !over && near < seen * 0.001;
  if (!ok) bad++;
  console.log(name.padEnd(24), `${start} bikes, ${over} times off the lane, ${near} of ${seen} times too near its edge, at worst ${(worst * 100).toFixed(0)} cm (${where})`, ok ? 'ok' : 'WRONG');
}
process.exit(bad ? 1 : 0);
