// Vehicle crossings: where a driveway crosses the grass and the footpath, with the kerb dropped for it (ramps.js does that).
// Whoever plans driveways hands them over before the street is drawn, as a function here: R => [{ s, side, w, m }], where
//   s, side   where along the street, and -1 or 1 for which side of it
//   w         width in metres at the footpath
//   m         what it is laid in: 'drive' (concrete, if left out) or 'asphalt'
// No renderer in here.
import { isMotorway } from '../places/auckland-motorway-types.js';
import { homeDrives } from '../places/homes/plan.js';
import { localDrives } from '../places/homes/locals.js';
import { yardDrives } from './yard-drives.js';

const PLANNERS = [localDrives, homeDrives, yardDrives];

/** every driveway along a street, none of them in a junction or on top of another */
export function planDrives(R) {
  const all = [];
  if (isMotorway(R)) return all; // nobody's drive opens onto one
  for (const plan of PLANNERS)
    for (const d of plan(R)) {
      if (R.cross.some(c => Math.abs(c.s - d.s) < c.hw + c.fw + d.w / 2)) continue;
      if (all.some(q => q.side === d.side && Math.abs(q.s - d.s) < (q.w + d.w) / 2 + 0.3)) continue;
      all.push(d);
    }
  return all;
}

/** lays them over the strips they cross, from the kerb to the fence */
export function layDrives({ R, o, W, bl, layout }) {
  for (const { s, side, w, m = 'drive' } of R.drives) {
    const T = layout(s),
      row = side < 0 ? T : T.slice().reverse(); // from the fence inwards
    let i = 0;
    while (row[i + 1]?.h) i++;
    if (!row[0]?.h || !row[i + 1]) continue;
    const kerb = side < 0 ? row[i].x1 : row[i].x0,
      tone = 0.86 + 0.2 * (Math.abs(Math.sin(s * 12.9 + side)) % 1),
      n = Math.max(2, Math.ceil((bl - Math.abs(kerb)) / 0.75)),
      half = v => w / 2 + Math.max(0, 1 - v / 1.2) * 0.45; // wider at the kerb
    for (let j = 0; j < n; j++) {
      const v0 = 0.17 + ((bl - Math.abs(kerb) - 0.17) * j) / n,
        v1 = 0.17 + ((bl - Math.abs(kerb) - 0.17) * (j + 1)) / n,
        at = (a, v) => W(s + a * half(v), kerb + side * v, 0.158),
        q = [at(-1, v0), at(1, v0), at(1, v1), at(-1, v1)],
        uv = [0, v0, w, v0, w, v1, 0, v1];
      if (side > 0) {
        q.reverse();
        uv.splice(0, 8, 0, v1, w, v1, w, v0, 0, v0);
      }
      o.quad(m, ...q, [0, 1, 0], uv, [tone, tone, tone]);
    }
  }
}
