// Places to eat with a drive-through: a low flat-roofed building with a taller coloured block at one corner, glass round the front, a
// window on the lane, and along the lane its arrows, menu and height bar. No renderer in here.
import { arrow } from '../carpark/marks.js';
import { box } from '../real/geom.js';
import { TRADES } from '../shops.js';
import { boardColour } from '../signs.js';
import { hex } from '../street/out.js';
import { P, bar, level, sheet, sign, solid } from './pieces.js';
import { FAST, LONG, PYLON } from './signs.js';
import { pylon } from './fuel.js';
import { roadside } from './sites.js';

const WARM = hex('#a9805a'),
  METAL = hex('#6d7376');
/** which of the invented names a building has */
export const brandOf = b => Math.floor(Math.abs(b.c.x * 3.7 + b.c.z * 1.9)) % FAST.length;

/** the top of the building, in place of the plain fronts of store.js. s: as there */
export function tower(s, faces, main, brand) {
  const c = boardColour('retail', 'long', LONG.fast + brand),
    w = Math.min(5.2, main.W * 0.45),
    top = s.h + 1.5;
  // the block stands at the right hand end of the front and wraps the corner
  solid(s, main, main.W - w / 2 + 0.25, 0, -w * 0.7, w * 0.24, top - 0.2, w * 0.7 + 0.35, c, 'tiltslab');
  solid(s, main, main.W - w / 2 + 0.2, s.h - 0.9, -w * 0.8, w + 0.1, top - s.h + 0.9, w * 0.8 + 0.3, c, 'tiltslab');
  sign(s, main, LONG.fast + brand, main.W - w / 2 + 0.2, top - 0.95, 0.3, w - 0.5);
  for (const f of faces) {
    if (f.W < 3) continue;
    // timber boards between the glass and the roof, and a thin metal edge
    sheet(s, 'lining', f, 0, 3.25, f.W, s.h - 0.42, 0.03, WARM);
    sheet(s, 'trim', f, 0, s.h - 0.42, f.W, s.h, 0.05, METAL);
    level(s, 'trim', f, 0, f.W, 0, 0.05, s.h - 0.42, METAL, true);
  }
}
/** the wall the food is handed out of: the one nearest to the drive-through lane, and not the glazed front if that can be helped */
export function serving(faces, geo) {
  const lanes = geo.roads.filter(r => r.thru);
  let best,
    least = Infinity;
  for (const f of faces) {
    if (f.W < 3.2) continue;
    const [x, , z] = P(f, f.W * 0.6, 0, 1.5),
      d = Math.min(20, ...lanes.map(r => away(r.p, x, z))) + (f.front ? 6 : 0) + (f.sees === 'wall' ? 20 : 0) - Math.min(f.W, 12) * 0.1;
    if (d < least) ((least = d), (best = f));
  }
  return best;
}
/** the window itself, with its frame, a shelf and a small roof to keep the rain off */
export function hatch(s, f, c) {
  const u = f.W * 0.6,
    w = Math.min(2.6, f.W - 0.4),
    o = s.o,
    t = TRADES.findIndex(q => q[0] === 'food');
  solid(s, f, u, 0, 0, w, 3.1, 0.35, c, 'tiltslab');
  const p = P(f, u, 1.05, 0.37);
  o.put('shop', [f.ux * 1.5, 0, f.uz * 1.5, 0, 0, 1.25, 0, 0, f.nx, 0, f.nz, 0, ...p, 1], [1, 1, 1], 1);
  if (t >= 0) (o.shopTrades ||= []).push([p[0], p[2], t]);
  for (const e of [-0.75, 0, 0.75]) bar(s, f, u + e, 1.05, 0.38, 0.06, 1.25, 0.08, METAL);
  for (const y of [1, 2.27]) bar(s, f, u, y, 0.38, 1.6, 0.06, y > 1 ? 0.08 : 0.3, METAL);
  solid(s, f, u, 2.5, 0.35, w + 0.2, 0.14, 0.9, METAL);
}

/** what stands along the drive-through lanes on the map, and the tall sign of each place to eat */
export function driveThroughs(o, R) {
  const { geo, path, bl, L, ext } = R;
  const taken = (x, z, r) => {
    const q = path.nearest(x, z);
    return q.s > -ext[0] && q.s < L + ext[1] && Math.abs(q.x) < bl + 0.2 + r;
  };
  for (const r of geo.roads) {
    if (!r.thru) continue;
    const cut = [0];
    for (let i = 1; i < r.p.length; i++) cut.push(cut[i - 1] + Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]));
    const all = cut.at(-1);
    if (all < 25) continue;
    const at = d => {
      let i = 1;
      while (i < cut.length - 1 && cut[i] < d) i++;
      const a = r.p[i - 1],
        b = r.p[i],
        l = cut[i] - cut[i - 1] || 1,
        k = (d - cut[i - 1]) / l;
      return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, c: (b[0] - a[0]) / l, s: (b[1] - a[1]) / l };
    };
    if (path.nearest(at(all / 2).x, at(all / 2).z).d > 170) continue;
    for (const d of [5, all * 0.5, all - 5]) {
      const q = at(d);
      if (!taken(q.x, q.z, 1)) arrow(o, q, 0.03);
    }
    // drivers sit on the right, so what they read and talk to is on that side
    const put = (name, d, side, turn) => {
      const q = at(d),
        x = q.x - q.s * side,
        z = q.z + q.c * side;
      if (taken(x, z, 1.5) || geo.bld.some(b => near(b.p, x, z, 1.2))) return;
      o.at(name, x, 0.02, z, ...(turn ? [q.s * 0.95 - q.c * 0.3, -q.c * 0.95 - q.s * 0.3] : [-q.c, -q.s]));
    };
    put('heightbar', 2.5, 0, false);
    put('drivemenu', all * 0.3, r.w / 2 + 0.9, true);
  }
  for (const b of geo.bld) {
    if (b.sells !== 'fast') continue;
    const c = box(b.p),
      q = c && path.nearest(c.x, c.z);
    if (!c || q.d > 190) continue;
    const p = roadside(geo, c.x, c.z, { taken, reach: 45 }),
      i = brandOf({ c });
    if (p) pylon(o, p, PYLON.fast + i, { w: 1.7, foot: 2.6, side: hex(FAST[i][2]) });
  }
}
/** metres from x, z to a line of points */
const away = (line, x, z) =>
  Math.min(
    ...line.slice(1).map((b, i) => {
      const a = line[i],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        k = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(a[0] + dx * k - x, a[1] + dz * k - z);
    }),
  );
const near = (ring, x, z, r) => away([...ring, ring[0]], x, z) < r;
