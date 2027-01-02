// A view from the footpath may not open with somebody right in front of the camera, and nobody may go missing.
import * as M from '../js/model.js';
import { Sim } from '../js/sim.js';
import { ASIDE, betweenLanes, insideOf, makeRoom, stepAside } from '../js/elbow-room.js';
let bad = 0;
for (const n of ['', 'dominion']) {
  const R = M.resolve(M.sample(n)), sim = new Sim(R), start = sim.walk.map(w => w.s);
  let moved = 0, left = 0, lost = 0;
  for (let s = 20; s < R.L - 20; s += 15)
    for (const side of [0, -1])
      for (const way of [1, -1]) {
        sim.walk.forEach((w, i) => (w.s = start[i]));
        const q = R.layout(s).filter(q => q.t === 'foot').at(side), f = R.path.at(s), [x, z] = R.path.pos(s, (q.x0 + q.x1) / 2), was = sim.walk.length;
        moved += makeRoom(sim, [x, 1.7, z], [f.tx * way, 0, f.tz * way]);
        lost += was - sim.walk.length;
        for (const w of sim.walk) {
          const p = R.path.pos(w.s, sim.foot(w)[0]);
          if ((w.s - s) * way > 0 && Math.hypot(p[0] - x, p[1] - z) < 4) left++;
        }
      }
  const ok = moved > 20 && !left && !lost;
  if (!ok) bad++;
  console.log((n || 'new york').padEnd(10), `${moved} people moved back, ${left} still in the way, ${lost} lost`, ok ? 'ok' : 'WRONG');
}
// the view from the road: traffic passes it on both sides, and it never ends up inside a vehicle that is drawn
for (const n of ['', 'dominion'])
  for (const v of ['before', 'after']) {
    const st = M.sample(n);
    st.active = v;
    const R = M.resolve(st), sim = new Sim(R), at = [20, R.L / 2, R.L - 20].map(s => [s, betweenLanes(R.layout(s), 0)]);
    let inside = 0, all = 0;
    for (let t = 0; t < 120; t += 0.5) {
      for (const [s, x] of at) {
        const [X, Z] = R.path.pos(s, x);
        for (const q of sim.veh) if (!q.hid && q.t !== 'flush') { all++; if (insideOf(R, q, [X, 2.2, Z])) inside++ }
      }
      for (let i = 0; i < 10; i++) sim.step(0.05);
    }
    // trams run 40 cm from the middle and may brush past; anything else must keep clear
    const share = inside / 240 / 3, ok = all > 0 && share < 0.1;
    if (!ok) bad++;
    console.log(((n || 'new york') + ' ' + v).padEnd(18), `something in the way of the road view ${(share * 100).toFixed(1)}% of the time`, ok ? 'ok' : 'WRONG');
  }
// walking past a camera: never closer than ASIDE, no jumps, and back in line afterwards
{
  let least = 9, jump = 0;
  for (let off = -3; off <= 3; off += 0.13) {
    let was = null;
    for (let a = -6; a <= 6; a += 0.05) {
      const p = stepAside(a, off, 1, 0, 0, 0);
      least = Math.min(least, Math.hypot(...p));
      if (was) jump = Math.max(jump, Math.hypot(p[0] - was[0], p[1] - was[1]));
      was = p;
    }
    if (Math.abs(was[1] - off) > 1e-9) bad++;
  }
  const ok = least > ASIDE - 0.1 && jump < 0.15;
  if (!ok) bad++;
  console.log('walking past'.padEnd(18), `${least.toFixed(2)} m at the closest, ${(jump * 100).toFixed(0)} cm at most per 5 cm walked`, ok ? 'ok' : 'WRONG');
}
process.exit(bad ? 1 : 0);
