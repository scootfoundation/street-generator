// Lights, seats and bollards on the paved streets of central Auckland. Lights and seats take the places the plain ones were given. No renderer in here.
import { chance } from '../strewn.js';
import { sharedRuns } from '../street/shared.js';
import { taken } from './auckland-signage.js';

const IN = 0.34; // from the kerb to the middle of a bollard
const ROW = [1.6, 3.2, 4.8]; // metres in from the end of the stone

/** everything of kind a for which yes(x, z) says so becomes kind b, where it stands */
function swap(o, a, b, yes) {
  const q = o.inst[a];
  if (!q) return;
  const keep = { m: q.m, n: q.cell.length };
  delete o.inst[a];
  for (let i = 0; i < keep.n; i++) {
    const m = keep.m.slice(i * 16, i * 16 + 16);
    o.put(yes(m[12], m[14]) ? b : a, m);
  }
}

/** bollards keep cars to their path where a shared street begins and ends */
function bollards(o, R) {
  const runs = sharedRuns(R);
  const stone = s => runs.some(r => Math.abs(r[0] - s) < 20 && R.cross.some(c => c.minor && c.s > s && c.s < r[0])); // it carries on over a side street
  runs.forEach(([a, b], i) => {
    for (const [s, d, on] of [
      [a, 1, i && stone(runs[i - 1][1])],
      [b, -1, stone(b)],
    ]) {
      if (on) continue;
      for (const back of ROW)
        for (const side of [-1, 1]) {
          const at = s + d * back;
          const l = R.layout(at).filter(q => q.w > 0.02);
          const e = side < 0 ? l[l.findIndex(q => !q.h)].x0 : l[l.findLastIndex(q => !q.h)].x1;
          const p = R.path.pos(at, e + side * IN);
          if (!taken(o, p[0], p[1], 0.5)) o.at('bollardcity', p[0], 0.15, p[1]);
        }
    }
  });
}

/** called once the whole street stands */
export function cityStreet(o, R) {
  swap(o, 'lampnz', 'lampcity', () => true);
  swap(o, 'benchnz', 'benchcity', (x, z) => chance(x, z, 631) < 0.6);
  bollards(o, R);
}
