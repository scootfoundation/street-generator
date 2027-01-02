// Nobody crossing at the lights walks or waits inside anybody else, through two whole turns of the lights.
import * as M from '../js/model.js';
import { generate } from '../js/generate.js';
import { Sim } from '../js/sim.js';

let bad = 0;
for (const n of ['', 'dominion'])
  for (const ver of ['before', 'after']) {
    const st = M.sample(n);
    st.active = ver;
    const R = M.resolve(st);
    const sim = new Sim(R, generate(R));
    const P = sim.cross;
    let close = 0;
    let pairs = 0;
    for (let t = 0; t < 76; t += 0.5) {
      const at = P.map(q => sim.crosser(q, t));
      for (let i = 0; i < P.length; i++)
        for (let j = 0; j < i; j++) {
          if (P[i].c !== P[j].c || P[i].e !== P[j].e) continue;
          pairs++;
          if (Math.hypot(at[i].s - at[j].s, at[i].x - at[j].x) < 0.34) close++;
        }
    }
    const ok = !close && P.length > 8;
    if (!ok) bad++;
    console.log((n || 'new york') + ' ' + ver, P.length + ' people,', close + ' of ' + pairs + ' too close', ok ? 'ok' : 'FAIL');
  }
if (bad) process.exit(1);
