// A long exposure of people: nobody may jump while the shutter is open, and everybody must be back where they were afterwards.
import * as M from '../js/model.js';
import { Sim } from '../js/sim.js';
import { Lapse, LAPSES } from '../js/lapse.js';
let bad = 0;
for (const n of ['', 'dominion'])
  for (const look in LAPSES) {
    const R = M.resolve(M.sample(n)), o = LAPSES[look];
    let far = 0, moving = 0, wrong = 0, smeared = 0;
    for (const wait of [0, 9, 14.3]) { // also close to where the lights change and everyone crossing turns back
      const sim = new Sim(R);
      for (let t = 0; t < wait; t += .1) sim.step(.1);
      const all = [...sim.walk, ...sim.cross, ...sim.veh];
      const where = q => q.c ? (c => [c.s, c.x])(sim.crosser(q)) : [q.s, q.side ? sim.foot(q)[0] : q.x];
      const was = all.map(where), state = JSON.stringify([sim.t, sim.walk, sim.veh]);
      const L = new Lapse({ sim, S: R, H: () => 0, cam: { position: { x: 0, y: 2, z: 0 } } }, look);
      const most = all.map(() => 0);
      for (let k = 0; k < L.n; k++) {
        L.at(k);
        all.forEach((q, i) => { const p = where(q); most[i] = Math.max(most[i], Math.hypot(p[0] - was[i][0], p[1] - was[i][1])) });
      }
      all.forEach((q, i) => {
        if (q.k && q.v !== undefined && !q.side && !q.c && q.k !== 'rider' && most[i]) wrong++; // vehicles stay sharp
        if (most[i] > o.secs / 2 * 6 + .3) far++;
        if (most[i] > .05) moving++;
        if (o.wide) { const [X, Z] = R.path.pos(...was[i]); if (most[i] > o.wide * Math.hypot(X, 2, Z) * .6 + .02) smeared++ }
      });
      L.end();
      if (JSON.stringify([sim.t, sim.walk, sim.veh]) !== state || all.some((q, i) => where(q).some((v, j) => v !== was[i][j]))) wrong++;
    }
    const ok = moving > 50 && !far && !wrong && !smeared;
    if (!ok) bad++;
    console.log((n || 'new york').padEnd(10), look.padEnd(7), `${moving} people blurred, ${far} jumped, ${wrong} faults, ${smeared} smeared too wide`, ok ? 'ok' : 'WRONG');
  }

// Somebody standing still only softens, however near the camera, and a rider never moves apart from the bike: both once came out as headless ghosts.
{
  const view = { sim: { walk: [], cross: [], veh: [] }, S: {}, H: () => 0, cam: { position: {} } };
  let most = 0;
  let apart = 0;
  for (let d = 1; d < 60; d += 0.5) {
    const L = new Lapse(view, 'soft');
    const still = { r: d * 0.137, st: { x: d, z: 1 } };
    for (let k = 0; k < L.n; k++) {
      L.k = k;
      const [x, , z] = L.stir(still, 20, d, 0, 0, 0, 1, 0);
      most = Math.max(most, Math.hypot(x, z));
      if (L.stir({ r: 0.3, v: {} }, 0, d, 0, 0, 0, 1, 0).join() !== '0,0,0,1,0') apart++;
    }
  }
  const ok = most < 0.05 && !apart; // a head is about 0.2 m across
  if (!ok) bad++;
  console.log('standing still: moves up to', most.toFixed(3), 'm, riders off their bikes', apart, ok ? 'ok' : 'WRONG');
}
process.exit(bad ? 1 : 0);
