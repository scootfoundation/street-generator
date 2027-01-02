// Car yards: rows of cars for sale on a strip of asphalt beside the road, turned a little towards it, with flags and a white rail
// along the footpath, a tall sign, and a cabin for the office where no building stands by. No renderer in here.
import { flat } from '../carpark/build.js';
import { plansFor } from '../carpark/places.js';
import { corners } from '../carpark/plan.js';
import { hash } from '../noise.js';
import { grow, inside, minus, poly } from '../real/geom.js';
import { CARS, hex } from '../street/out.js';
import { bar, facesOf, level, sheet, sign, solid } from './pieces.js';
import { pylon } from './fuel.js';
import { roadside } from './sites.js';
import { LONG, PYLON, YARDS } from './signs.js';

const SIZES = [[44, 18], [34, 18], [34, 13], [26, 18], [26, 13], [34, 9.5], [19, 13], [26, 9.5], [34, 7], [19, 9.5], [26, 7], [17, 7], [13, 9.5]], // along the road, and back from it
  OFF = 4.2, // from the edge of the road, which leaves room for its footpath
  PITCH = 3.3, // between cars
  WAY = 5; // the gap cars come in by

const made = new WeakMap();
/** { x, z, c, s, w, d, n, cabin }: its middle, the way the road runs, metres along it and back from it, and whether it needs an office */
export function yardsFor(geo) {
  if (made.has(geo)) return made.get(geo);
  const out = [],
    roads = geo.roads.filter(r => r.p.length > 1 && r.k !== 'path'),
    solidLand = [...geo.bld.map(b => b.p), ...geo.lots.filter(l => l.k === 'parking').map(l => l.p), ...(geo.water || []).map(g => g.p), ...(geo.green || []).filter(g => g.wood).map(g => g.p)];
  for (const [x, z] of geo.yards || []) {
    if (out.some(q => Math.hypot(q.x - x, q.z - z) < 45)) continue;
    const road = nearest(roads.filter(r => r.k === 'car'), x, z);
    if (!(road.d < 75)) continue;
    const side = (x - road.x) * -road.tz + (z - road.z) * road.tx > 0 ? 1 : -1,
      about = P => P.filter(p => p.some(a => Math.hypot(a[0] - x, a[1] - z) < 160)),
      full = about(solidLand),
      ways = roads.filter(r => r.p.some((p, i) => i && seg(r.p[i - 1], p, x, z).d < 130));
    let best = null,
      most = 0;
    // often a lane runs along the front of the land, with the cars behind it
    for (const [w, d] of SIZES)
      for (const back of [0, 4, 8, 12, 16])
        for (const along of [0, 6, -6, 12, -12, 20, -20, 30, -30]) {
          const score = w * Math.min(d, 15) - Math.abs(along) * 7 - back * 6;
          if (score <= most) continue;
          const m = road.r.w / 2 + OFF + back + d / 2,
            q = { x: road.x + road.tx * along - road.tz * side * m, z: road.z + road.tz * along + road.tx * side * m, c: road.tx * side, s: road.tz * side, w, d };
          if (clear(q, full, ways)) ((best = q), (most = score));
        }
    if (!best) continue;
    const by = geo.bld.some(b => !b.home && b.p.some((p, i) => seg(p, b.p[(i + 1) % b.p.length], best.x, best.z).d < best.w / 2 + 12));
    out.push({ ...best, n: (out.length + Math.floor(Math.abs(geo.lat * 1e4))) % YARDS.length, cabin: !by });
  }
  made.set(geo, out);
  return out;
}
/** is the ground free? Looked at every 2 m */
function clear(q, full, ways) {
  for (let u = -q.w / 2 - 0.5; u <= q.w / 2 + 1.5; u += 2)
    for (let v = -q.d / 2 - 0.2; v <= q.d / 2 + 1.5; v += 2) {
      const [x, z] = spot(q, Math.min(u, q.w / 2 + 0.5), Math.min(v, q.d / 2 + 0.5));
      if (full.some(r => inside(r, x, z))) return false;
      if (ways.some(r => r.p.some((p, i) => i && seg(r.p[i - 1], p, x, z).d < r.w / 2 + (r.k === 'car' ? OFF - 0.6 : 0.5)))) return false;
    }
  return true;
}
// u along the road and v back from it
const spot = (q, u, v) => [q.x + q.c * u - q.s * v, q.z + q.s * u + q.c * v];
const seg = (a, b, x, z) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    l = Math.hypot(dx, dz) || 1,
    k = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (l * l)));
  return { d: Math.hypot(a[0] + dx * k - x, a[1] + dz * k - z), x: a[0] + dx * k, z: a[1] + dz * k, tx: dx / l, tz: dz / l };
};
const nearest = (roads, x, z) => roads.flatMap(r => r.p.slice(1).map((b, i) => ({ ...seg(r.p[i], b, x, z), r }))).reduce((a, b) => (b.d < a.d ? b : a), { d: 1e9 });

const ringOf = (q, more = 0) => corners({ x: q.x, z: q.z, c: q.c, s: q.s, l: q.w, w: q.d }, more);
/** the land they stand on, as an area for geom.js */
export const yardLand = geo => poly(yardsFor(geo).map(q => ringOf(q)));

/** draws those near the street. own, wide, walks: areas that are already paved */
export function carYards(o, R, own, wide, walks) {
  const { geo, path, bl, L, ext } = R;
  const taken = (x, z, r) => {
    const q = path.nearest(x, z);
    return q.s > -ext[0] && q.s < L + ext[1] && Math.abs(q.x) < bl + 0.2 + r;
  };
  for (const q of yardsFor(geo)) {
    // out to the footpath, so that no strip of bare ground is left between them
    flat(o, 'asphalt', minus(grow(poly([ringOf(q)]), 1.6), own, wide, walks, poly(geo.bld.map(b => b.p))), 0.017, [1.1, 1.1, 1.1]);
    if (path.nearest(q.x, q.z).d > 190) continue;
    yard(o, q, taken);
  }
  salesSigns(o, R, taken);
}
/** the sign of a yard that stands in a car park from the map (sale: js/carpark/places.js) */
function salesSigns(o, { geo, path }, taken) {
  plansFor(geo).forEach((p, i) => {
    if (!p?.sale) return;
    const [x, z] = p.door,
      at = path.nearest(x, z).d < 190 && roadside(geo, x, z, { taken, reach: 70 }),
      n = i % YARDS.length;
    if (at) pylon(o, at, PYLON.cars + n, { w: 1.7, foot: 1.6, side: hex(YARDS[n][2]) });
  });
}
function yard(o, q, taken) {
  const [, , back, , band] = YARDS[q.n].map((v, i) => (i > 1 ? hex(v) : v)),
    front = -q.d / 2,
    way = hash(q.x, q.z) < 0.5 ? -1 : 1, // the end with the way in
    from = way < 0 ? -q.w / 2 + WAY : -q.w / 2,
    to = way < 0 ? q.w / 2 : q.w / 2 - WAY,
    put = (k, u, v, turn, ...more) => {
      const [x, z] = spot(q, u, v);
      if (taken(x, z, 1)) return;
      // turn: 0 faces the road, and more looks further along it
      const a = turn * way;
      o.at(k, x, 0.018, z, q.s * Math.cos(a) + q.c * Math.sin(a), -q.c * Math.cos(a) + q.s * Math.sin(a), ...more);
    };
  // rows: one behind the rail, one against the back, and one between them where there is room to drive past
  const rows = [front + 3.1];
  if (q.d > 12) rows.push(q.d / 2 - 2.9);
  if (q.d > 17) rows.splice(1, 0, front + 8.4);
  rows.forEach((v, row) => {
    const shut = q.cabin && row === rows.length - 1 && row ? 8.5 : 0; // the office has the far end of the last row
    for (let u = from + 1.9 + (way > 0 ? shut : 0); u < to - 1.6 - (way < 0 ? shut : 0); u += PITCH) {
      const [x, z] = spot(q, u, v),
        h = hash(x, z + row);
      if (h < 0.08) continue; // sold
      const kind = h < 0.4 ? 'hybrid' : h < 0.68 ? 'suv' : h < 0.88 ? 'sedan' : 'pickup';
      put(kind, u, v, 0.45, 1, CARS[Math.floor(hash(z, x) * CARS.length)]);
    }
  });
  const edge = front + 0.25,
    n = Math.max(1, Math.round((to - from - 0.4) / 2.4)),
    long = (to - from - 0.4) / n;
  for (let i = 0; i < n; i++) put('yardrail', from + 0.2 + (i + 0.5) * long, edge, 0, [long / 2.4, 1, 1]);
  const flags = Math.max(2, Math.round((to - from) / 6.5));
  for (let i = 0; i <= flags; i++) put('yardflag', from + 0.5 + ((to - from - 1) * i) / flags, edge + 0.35, 0, 1, i % 2 ? band : back);
  const sx = way < 0 ? q.w / 2 - 1.6 : -q.w / 2 + 1.6,
    [x, z] = spot(q, sx, front - 1);
  if (!taken(x, z, 1.5)) pylon(o, { x, z, tx: q.c, tz: q.s }, PYLON.cars + q.n, { w: 1.7, foot: 1.6, side: back });
  for (const e of [-1, 1]) put('lotlamp', e * (q.w / 2 - 0.6), q.d / 2 - 0.5, 0);
  if (q.cabin && q.d > 12) cabin(o, q, way, band);
}
const at = (q, u, v) => ({ x: spot(q, u, v)[0], z: spot(q, u, v)[1] });

/** the office: a low pale box with a window and a door looking over the cars */
function cabin(o, q, way, band) {
  const u = -way * (q.w / 2 - 4.4),
    m = at(q, u, q.d / 2 - 2),
    F = facesOf({ ...m, c: -q.c, s: -q.s, w: 7.2, d: 3 }),
    s = { o },
    h = 2.9;
  const WHITE = hex('#e3e2dc'),
    DARK = hex('#2a2e31');
  o.fixed(o.G ? o.G.H(m.x, m.z) : 0, () => {
    for (const f of F) {
      sheet(s, 'tray', f, 0, -0.5, f.W, h, 0, WHITE);
      solid(s, f, f.W / 2, h - 0.3, 0, f.W + 0.1, 0.36, 0.08, band);
    }
    const f = F.reduce((a, b) => (b.nx * q.s - b.nz * q.c > a.nx * q.s - a.nz * q.c ? b : a));
    level(s, 'iron', F[0], 0, F[0].W, -F[1].W, 0, h + 0.02, WHITE);
    sheet(s, 'vglass', f, 0.8, 0.95, 4.2, 2.15, 0.03, [0.8, 0.88, 0.92]);
    for (const x of [0.8, 2.5, 4.2]) bar(s, f, x, 0.95, 0.04, 0.07, 1.2, 0.07, DARK);
    for (const y of [0.92, 2.13]) bar(s, f, 2.5, y, 0.04, 3.47, 0.07, 0.07, DARK);
    sheet(s, 'vglass', f, 5.2, 0.15, 6.1, 2.2, 0.03, [0.8, 0.88, 0.92]);
    for (const x of [5.2, 6.1]) bar(s, f, x, 0.12, 0.04, 0.08, 2.1, 0.07, DARK);
    solid(s, f, 5.65, 0, 0, 1.5, 0.14, 1, hex('#8d9393'));
    sign(s, f, LONG.cars + q.n, 2.5, 2.5, 0.1, 3.2);
  });
}
