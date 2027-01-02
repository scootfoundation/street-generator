// Road markings stop at the tram rails and the slots beside them, on the sample street and for any shape laid across a track.
// And the sign at a tram stop agrees with the tram that stands there.
import * as M from '../js/model.js';
import { generate } from '../js/generate.js';
import { Out } from '../js/street/out.js';
import { Sim } from '../js/sim.js';
import { nextTrams, platforms } from '../js/lightrail.js';
import { covered, cutAtRails } from '../js/rail-gap.js';

let bad = 0;
const say = (name, text, ok) => {
  if (!ok) bad++;
  console.log(name.padEnd(18), text, ok ? 'ok' : 'WRONG');
};
const st = M.sample('dominion');
st.active = 'after';
const o = generate(M.resolve(st)), rails = o.mesh.groove.i.length / 3, over = covered(o);
say('dominion', `${rails} triangles of slot, ${(over * 1e4).toFixed(0)} square cm of them under paint`, rails > 100 && over < 1e-3);

// a 4 m wide sheet of paint at an angle across two slots of 0.15 m
const t = new Out(), up = [0, 1, 0], uv = [0, 0, 1, 0, 1, 1, 0, 1];
for (const x of [0, 1.435]) for (const z of [-4, 0]) t.quad('groove', [x, 0.004, z], [x + 0.15, 0.004, z], [x + 0.15, 0.004, z + 4], [x, 0.004, z + 4], up, uv);
const c = Math.cos(0.5), s = Math.sin(0.5), p = (a, b) => [0.8 + a * c - b * s, 0.007, a * s + b * c];
t.quad('white', p(-2, -0.15), p(2, -0.15), p(2, 0.15), p(-2, 0.15), up, uv);
t.quad('kerb', p(-2, 1), p(2, 1), p(2, 1.3), p(-2, 1.3), up, uv);
const before = covered(t), all = 4 * 0.3, kerb = t.mesh.kerb.p.length;
cutAtRails(t);
const m = t.mesh.white;
let left = 0;
for (let i = 0; i < m.i.length; i += 3) {
  const [A, B, C] = [0, 1, 2].map(k => m.i[i + k] * 3);
  left += Math.abs((m.p[B] - m.p[A]) * (m.p[C + 2] - m.p[A + 2]) - (m.p[B + 2] - m.p[A + 2]) * (m.p[C] - m.p[A])) / 2;
}
const fine = before > 0.05 && covered(t) < 1e-4 && Math.abs(left + before - all) < 1e-3 && kerb === t.mesh.kerb.p.length && m.p.every(isFinite) && m.uv.length / 2 === m.p.length / 3;
say('any shape', `${before.toFixed(3)} square m cut out of ${all.toFixed(2)}, ${left.toFixed(3)} left`, fine);
// the sign at the stop says Due for a tram that stands there
{
  const R = M.resolve(st), sim = new Sim(R), [P] = platforms(R);
  let stood = 0, wrong = 0;
  for (let i = 0; i < 2400; i++) {
    const w = nextTrams(sim, P.s);
    for (const q of sim.veh) if (q.k === 'tram' && q.dwell !== undefined && Math.abs(q.s - P.s) < 1) { stood++; if (w[q.d > 0 ? 0 : 1] !== 'Due') wrong++ }
    sim.step(0.05);
  }
  say('stop sign', `a tram at the stop ${stood} times, the sign wrong ${wrong} times`, stood > 100 && !wrong);
}
process.exit(bad ? 1 : 0);
