// A view from the footpath may not open with somebody right in front of the camera, and nobody may go missing.
import * as M from '../js/model.js';
import { Sim } from '../js/sim.js';
import { makeRoom } from '../js/elbow-room.js';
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
process.exit(bad ? 1 : 0);
