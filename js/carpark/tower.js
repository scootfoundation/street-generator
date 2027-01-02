// Parking buildings on any outline, and parking on the roof of a shop. Each floor is a concrete slab with a low wall along its edge and
// open air above it, on columns, with the cars of every floor laid out as in any other car park (plan.js). No renderer in here.
import { hash } from '../noise.js';
import { area, grow, inside, minus, poly, rings, tris } from '../real/geom.js';
import { fronts } from '../retail/fronts.js';
import { P, bar, level, sheet, solid } from '../retail/pieces.js';
import { CARS, hex } from '../street/out.js';
import { carpark, corners } from './build.js';
import { floorRamps, rampHole, rampPlace } from './floor-ramps.js';
import { layOut } from './plan.js';

const FLOOR = 3, // from one deck to the next
  WALL = 1.05, // the low wall, above the deck
  SLAB = 0.45, // and what shows of the floor below it
  CONC = [hex('#c9c8c1'), hex('#b9b9b4'), hex('#d6d3ca')],
  UNDER = hex('#8f8f8a'),
  STEEL = hex('#5d6467'),
  DARK = hex('#2a2e31'),
  FIN = [hex('#7b6a55'), hex('#6f7f7a'), hex('#a9adaa'), hex('#4a5457')],
  PAINT = [hex('#2f5a6b'), hex('#b0763a'), hex('#4b6a4a'), hex('#6b3f39')];
const SORTS = ['hybrid', 'suv', 'sedan', 'hybrid', 'suv', 'pickup'];

/** a level area of one material, as Out.fixed wants it. down: seen from below */
function slab(o, mat, land, y, col, down) {
  const t = tris(land, 60),
    m = o.m(mat),
    b = m.p.length / 3;
  for (const [x, z] of t.p) {
    m.p.push(x, y, z);
    m.n.push(0, down ? -1 : 1, 0);
    m.uv.push(x, z);
    m.c.push(...col);
  }
  for (let i = 0; i < t.i.length; i += 3) {
    const [p, q, r] = [t.p[t.i[i]], t.p[t.i[i + 1]], t.p[t.i[i + 2]]],
      up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0 !== !!down;
    m.i.push(b + t.i[i], b + t.i[i + (up ? 1 : 2)], b + t.i[i + (up ? 2 : 1)]);
  }
}
/** the cars standing in some bays, full: the share of them taken. Inside Out.fixed, at height y */
function cars(o, bays, y, full, salt = 0) {
  for (const q of bays) {
    const v = hash(q.x + salt * 7.3, q.z - salt * 3.1);
    if (v > full) continue;
    const k = hash(q.z, q.x + salt),
      e = k < 0.2 ? -1 : 1;
    o.at(SORTS[Math.floor(k * 29) % SORTS.length], q.x, y, q.z, q.c * e, q.s * e, 1, hex(CARS[Math.floor(k * 83) % CARS.length]));
  }
}

/** parking on a roof. ring: where, h: how high the roof is, from the level the land is measured from */
export function roofParking(o, ring, h, near) {
  const plan = layOut({ ring, plain: true });
  o.fixed(h, () => {
    carpark(o, plan, { mouth: () => true, tone: 1.3 });
    if (near) cars(o, plan.bays, 0.03, 0.5);
  });
}

/** o: the scene. What it is given is as for store() in js/retail/store.js. Returns its height and colour */
export function parkingBuilding(o, { b, ring, faces, geo, near = true }) {
  const first = fronts(faces, { geo, me: b.src || b }),
    G = (x, z) => o.G?.H(x, z) ?? 0,
    level0 = f => [0.1, 0.5, 0.9].map(k => G(f.ox + f.ux * f.W * k + f.nx * 2, f.oz + f.uz * f.W * k + f.nz * 2)).sort((p, q) => p - q)[1],
    // on a slope cars go in at the high side, and the floors below it show on the low side
    main = faces.filter(f => f === first || (f.W > 14 && /cars|road/.test(f.sees))).reduce((p, q) => (level0(q) > level0(p) + 0.5 ? q : p)),
    at = level0(main),
    low = Math.min(...ring.map(p => G(...p))) - at - 0.3,
    under = Math.min(0, -Math.round((-low - 0.8) / FLOOR)), // the lowest floor, 0 on flat land
    id = hash(b.c.x, b.c.z),
    n = Math.max(1, Math.min(9, b.k ? b.lv : Math.abs(area(ring)) > 2500 ? 3 : 4)),
    conc = CONC[Math.floor(id * 3)],
    look = ['open', 'fins', 'open', 'mesh'][Math.floor(id * 97) % 4],
    fin = FIN[Math.floor(id * 53) % FIN.length],
    tone = PAINT[Math.floor(id * 31) % PAINT.length],
    top = n * FLOOR,
    s = { o },
    land = poly([ring]),
    inner = rings(grow(land, -0.35)).sort((p, q) => Math.abs(area(q)) - Math.abs(area(p)))[0] || ring,
    ramp = rampPlace(inner, faces, main),
    floor = ramp ? minus(land, rampHole(ramp)) : land, // every floor but the lowest
    plan = layOut({ ring: inner, plain: true, blocks: ramp ? [ramp.keep] : [], door: P(main, main.W * 0.85).filter((_, i) => i !== 1) });
  // where the stairs and lifts stand: the right hand end of the front
  const tw = Math.min(5.5, main.W * 0.3),
    gate = [main.W * 0.12, main.W * 0.12 + Math.min(7, main.W * 0.35)];
  o.fixed(at, () => {
    slab(o, 'conc', under ? floor : land, 0.03, [0.9, 0.9, 0.9]);
    if (under) slab(o, 'conc', land, under * FLOOR + 0.03, [0.85, 0.85, 0.85]);
    for (let k = under + 1; k <= n; k++) {
      slab(o, 'conc', floor, k * FLOOR - SLAB, UNDER, true);
      if (k < n && k) slab(o, 'conc', floor, k * FLOOR, [0.85, 0.85, 0.85]);
    }
    for (const f of faces) {
      if (f.W < 0.2) continue;
      const foot = under * FLOOR;
      if (low < foot - 0.3) sheet(s, 'precast_fresh', f, 0, low, f.W, foot + 0.03, 0, UNDER);
      const way = f === main ? gate : null;
      // at the ground a low wall with a rail of mesh over it, open where cars go in
      for (const [a, e] of way ? [[0, way[0]], [way[1], f.W]] : [[0, f.W]]) {
        sheet(s, 'precast_fresh', f, a, 0, e, WALL, 0, conc);
        back(s, f, a, e, 0, WALL, conc);
      }
      if (under) {
        sheet(s, 'precast_fresh', f, 0, foot, f.W, foot + WALL, 0, conc);
        sheet(s, 'precast_fresh', f, 0, -SLAB, f.W, 0, 0, conc);
      }
      for (let k = under + 1; k <= n; k++) {
        if (!k) continue;
        const y = k * FLOOR;
        sheet(s, 'precast_fresh', f, 0, y - SLAB, f.W, y + WALL, 0, conc);
        back(s, f, 0, f.W, y, y + WALL, conc);
        level(s, 'precast_fresh', f, 0, f.W, -0.18, 0, y + WALL, conc);
      }
      const posts = Math.max(1, Math.round(f.W / 7.8));
      for (let i = 0; i <= posts; i++) {
        const u = Math.min(f.W - 0.3, Math.max(0.3, (f.W * i) / posts));
        if (!way || u < way[0] || u > way[1]) solid(s, f, u, foot, -0.62, 0.42, top - SLAB - foot, 0.42, conc, 'conc');
      }
      if (near && f.W > 3) skin(s, f, look, fin, top, way);
    }
    if (near) {
      // inside: a wall across the middle where the ramps are, and columns down the rows
      const mid = corners({ x: b.c.x, z: b.c.z, c: b.c.c, s: b.c.s, l: b.c.w * 0.5, w: 0.3 });
      const free = !ramp || Math.abs((b.c.x - ramp.x) * -ramp.s + (b.c.z - ramp.z) * ramp.c) > b.c.w * 0.25 * Math.abs(b.c.c * -ramp.s + b.c.s * ramp.c) + ramp.w / 2 + 0.5;
      if (free && mid.every(p => inside(inner, ...p))) solid(s, { ox: b.c.x, oz: b.c.z, ux: b.c.c, uz: b.c.s, nx: -b.c.s, nz: b.c.c }, 0, under * FLOOR, -0.15, b.c.w * 0.5, top - SLAB - under * FLOOR, 0.3, UNDER, 'conc');
    }
    if (ramp && near) floorRamps(o, ramp, under, n, { high: FLOOR, wall: WALL, slab: SLAB, col: conc, under: UNDER });
    tower(s, main, tw, top, tone, conc);
    entrance(s, main, gate, tone, near);
  });
  for (let k = near ? under : n; k <= n; k++) {
    if (k === n) {
      o.fixed(at + top + 0.03, () => {
        carpark(o, plan, { mouth: () => true, tone: 1.35, land: minus(poly([inner]), ramp ? rampHole(ramp) : []) });
        if (near) cars(o, plan.bays, 0.03, 0.35, k);
      });
    } else {
      // only cars by the edge can be seen from outside
      const edge = plan.bays.filter(q => faces.some(f => {
        const u = (q.x - f.ox) * f.ux + (q.z - f.oz) * f.uz,
          v = -((q.x - f.ox) * f.nx + (q.z - f.oz) * f.nz);
        return u > -1 && u < f.W + 1 && v > 0 && v < 11;
      }) && G(q.x, q.z) < at + k * FLOOR + 0.6); // not where the land is still higher than this floor
      o.fixed(at + k * FLOOR, () => cars(o, edge, 0.03, 0.7, k));
    }
  }
  return { h: top + WALL, c: conc };
}
/** the side of a low wall that faces the cars */
function back({ o }, f, a, e, y0, y1, c) {
  const n = -0.18;
  o.quad('precast_fresh', P(f, e, y0, n), P(f, a, y0, n), P(f, a, y1, n), P(f, e, y1, n), [-f.nx, 0, -f.nz], [0, y0, e - a, y0, e - a, y1, 0, y1], c);
}
/** what hangs in front of the openings */
function skin(s, f, look, c, top, way) {
  if (look === 'fins') for (let u = 0.3; u < f.W - 0.1; u += 0.62) bar(s, f, u, way && u > way[0] - 0.3 && u < way[1] + 0.3 ? 3.6 : FLOOR - SLAB, 0.06, 0.07, top + WALL + 0.25 - (way && u > way[0] - 0.3 && u < way[1] + 0.3 ? 3.6 : FLOOR - SLAB), 0.24, c);
  else
    for (let k = 0; k < Math.round(top / FLOOR); k++)
      for (const y of look === 'mesh' ? [0.25, 0.5, 0.75, 1, 1.25] : [0.22]) (k || !way) && bar(s, f, f.W / 2, k * FLOOR + WALL + y, -0.12, f.W, look === 'mesh' ? 0.045 : 0.06, 0.05, look === 'mesh' ? c : STEEL);
}
/** stairs and lifts in a taller block, glazed down the middle */
function tower(s, f, w, top, tone, conc) {
  const u = f.W - w / 2,
    h = top + 3.4;
  solid(s, f, u, 0, -w, w, h, w + 0.35, conc, 'tiltslab');
  sheet(s, 'trim', f, u - w * 0.22, 2.9, u + w * 0.22, h - 0.7, 0.37, hex('#3c4a50'));
  for (let y = 2.9; y < h - 0.6; y += 1.5) bar(s, f, u, y, 0.36, w * 0.44, 0.06, 0.07, DARK);
  for (const e of [-1, 0, 1]) bar(s, f, u + e * w * 0.22, 2.9, 0.36, 0.06, h - 3.6, 0.07, DARK);
  sheet(s, 'trim', f, u - 1, 0.05, u + 1, 2.35, 0.37, DARK);
  solid(s, f, u, 2.5, 0.35, w * 0.7, 0.16, 1.3, tone);
  // the letter P on a blue square, by the edge nearest to the way in
  const x = u - w / 2 + 0.75,
    y = h - 1.35;
  sheet(s, 'trim', f, x - 0.55, y - 0.65, x + 0.55, y + 0.65, 0.375, hex('#2b4f7c'));
  const W = hex('#eeece5');
  for (const [a, b, c, d] of [[-0.26, -0.45, -0.1, 0.45], [-0.1, 0.31, 0.22, 0.45], [-0.1, -0.07, 0.22, 0.07], [0.14, 0.07, 0.29, 0.31]]) sheet(s, 'trim', f, x + a, y + b, x + c, y + d, 0.385, W);
}
/** the way in: a painted frame, a height bar and a barrier on each side of a ticket machine */
function entrance(s, f, [a, e], tone, near) {
  const m = (a + e) / 2,
    W = e - a;
  for (const u of [a, e]) solid(s, f, u, 0, -0.5, 0.4, FLOOR - SLAB, 0.75, tone);
  solid(s, f, m, FLOOR - SLAB, 0, W + 0.5, 0.95, 0.3, tone);
  if (!near) return;
  bar(s, f, m, 2.2, 0.5, W - 0.6, 0.12, 0.12, hex('#c9a23a'));
  for (const u of [a + 0.5, e - 0.5]) bar(s, f, u, 2.2, 0.5, 0.03, 0.5, 0.03, DARK);
  solid(s, f, m, 0.03, -3.4, 0.5, 0.14, 3, hex('#b9b9b4'), 'conc');
  for (const v of [-1.4, -2.8]) solid(s, f, m, 0.17, v, 0.34, 1.15, 0.3, v < -2 ? hex('#c9a23a') : tone);
  for (const k of [-1, 1]) bar(s, f, m + (k * W) / 4, 1, -2.7, W / 2 - 0.5, 0.09, 0.05, hex('#e6e3da'));
}
