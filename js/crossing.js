// People crossing at the lights: who walks where, so that nobody walks or waits inside anybody else.
import { chance } from './strewn.js';

const WIDE = 3.3; // metres of the crossing that people spread over
const APART = 0.72; // this much room is enough, so nobody is moved for more
const LEAST = 0.36; // someone with less than this is left out

/** gives everyone their own way across. at(q, time) says where someone is; the light takes `cycle` seconds, and people swap ends every time.
 * Returns the people there is room for */
export function spread(people, at, cycle, from) {
  const times = [];
  for (let n = 0; n < 2; n++) {
    times.push(n * cycle + 2);
    for (let t = from; t < cycle; t += 0.5) times.push(n * cycle + t);
  }
  const HALF = times.length / 2;
  const done = [];
  for (const q of people) {
    const mates = done.filter(m => m.q.c === q.c && m.q.e === q.e);
    let best = null;
    const first = { o: q.o, dl: q.dl };
    for (let k = 0; k < 160; k++) {
      // their own place first, then others across the crossing, then setting off a little sooner or later
      q.o = k ? ((first.o + k * 0.618 * WIDE) % WIDE) : first.o;
      q.dl = k < 15 ? first.dl : chance(k, q.r * 50, 71) * 9;
      q.back = k < 8 ? q.r : chance(k, q.r * 50, 72); // how far behind the kerb they wait
      const way = times.map(t => {
        const p = at(q, t);
        return [p.s, p.x];
      });
      let room = Infinity;
      for (const m of mates)
        for (let i = 0; i < way.length && room > (best?.room ?? 0); i++) {
          const dx = m.way[i][0] - way[i][0];
          const dz = m.way[i][1] - way[i][1];
          // as they pass each other between this moment and the next
          const next = way[i + 1] && i % HALF !== HALF - 1 ? i + 1 : i;
          const ex = m.way[next][0] - way[next][0] - dx;
          const ez = m.way[next][1] - way[next][1] - dz;
          const u = Math.max(0, Math.min(1, -(dx * ex + dz * ez) / (ex * ex + ez * ez || 1)));
          // waiting side by side needs more room than brushing past
          const standing = i % HALF ? 1 : 0.7;
          room = Math.min(room, Math.hypot(dx + ex * u, dz + ez * u) * standing);
        }
      if (!best || room > best.room) best = { room, way, o: q.o, dl: q.dl, back: q.back };
      if (room >= APART) break;
    }
    q.o = best.o;
    q.dl = best.dl;
    q.back = best.back;
    if (best.room > LEAST) done.push({ q, way: best.way });
  }
  return done.map(d => d.q);
}
