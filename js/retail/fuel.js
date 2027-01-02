// Petrol stations: a flat canopy with a coloured edge on white columns, pumps on kerbed islands under it, a concrete pad, and the
// price sign at the road. The shop behind is a building of its own (store.js). Also the plain roofs on posts that shopping land has
// over its walkways. No renderer in here.
import { flat, island } from '../carpark/build.js';
import { carparkLand } from '../carpark/places.js';
import { box, inside, minus, poly } from '../real/geom.js';
import { corners } from '../carpark/plan.js';
import { addSign } from '../signs.js';
import { hash } from '../noise.js';
import { CARS, hex } from '../street/out.js';
import { P, bar, facesOf, level, sheet, sign, solid } from './pieces.js';
import { FUEL, LONG, PYLON, centreAt } from './signs.js';
import { roadside, sitesFor } from './sites.js';

const WHITE = hex('#e6e5df'),
  LIGHT = [0.95, 0.95, 0.92],
  STEEL = hex('#6d7376'),
  ROOF = hex('#b9bdbc');

/** everything of this file that is near the street. own, wide: areas already paved */
export function forecourtsAndRoofs(o, R, own, wide) {
  const { geo, path, bl, L, ext } = R,
    { stations, roofs } = sitesFor(geo);
  const taken = (x, z, r) => {
    const q = path.nearest(x, z);
    return q.s > -ext[0] && q.s < L + ext[1] && Math.abs(q.x) < bl + 0.2 + r;
  };
  const free = q => !corners({ x: q.x, z: q.z, c: q.c, s: q.s, l: q.w, w: q.d }).some(p => taken(...p, 0));
  const far = q => path.nearest(q.x, q.z).d;
  for (const q of stations) {
    const land = minus(poly([q.land]), own, wide, carparkLand(geo, R));
    flat(o, 'asphalt', land, 0.016, [1.05, 1.05, 1.05]);
    if (free(q)) station(o, q, far(q) < 170);
    const at = roadside(geo, q.x, q.z, { taken });
    if (at) pylon(o, at, PYLON.fuel + (q.n % FUEL.length), { w: 2.2, foot: 0.9, side: hex(FUEL[q.n % FUEL.length][1]) });
  }
  for (const b of geo.bld) {
    if (b.use !== 'mall') continue;
    const c = box(b.p),
      at = c && c.A > 3000 && roadside(geo, c.x, c.z, { taken, reach: 220 });
    if (!at || path.nearest(at.x, at.z).d > 260) continue;
    const q = centreAt(c.x, c.z);
    pylon(o, at, q.pylon, { w: 3, foot: 1.3, side: hex(q.side) });
  }
  for (const q of roofs) if (/mall|shops|offices|industrial/.test(R.area.at(q.x, q.z)) && free(q) && far(q) < 250) shelter(o, q, geo);
}

function station(o, q, near) {
  const s = { o },
    F = facesOf(q),
    [, back, ink, band] = FUEL[q.n % FUEL.length].map((v, i) => (i ? hex(v) : v)),
    G = [-1, 1].flatMap(a => [-1, 1].map(b => (o.G ? o.G.H(q.x + (a * q.c * q.w - b * q.s * q.d) / 2, q.z + (a * q.s * q.w + b * q.c * q.d) / 2) : 0))),
    y = 4.75,
    tall = 0.95;
  flat(o, 'conc', poly([corners({ x: q.x, z: q.z, c: q.c, s: q.s, l: q.w, w: q.d }, 0.8)]), 0.024, [1, 1, 1]);
  // the pumps follow the ground, the roof is level
  const spot = (u, v) => [q.x + q.c * u - q.s * v, q.z + q.s * u + q.c * v],
    cross = q.d > 7.5, // islands across the canopy, or one line of them along it when it is narrow
    n = Math.max(1, Math.round((q.w - 2) / (cross ? 7.4 : 9))),
    gap = (q.w - 1) / n,
    long = cross ? Math.min(6.4, q.d - 3) : 4.6,
    posts = [];
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * gap,
      [x, z] = spot(u, 0),
      c = cross ? -q.s : q.c,
      z1 = cross ? q.c : q.s;
    posts.push(...(cross && q.d > 11 ? [-long / 2 + 0.6, long / 2 - 0.6] : [0]).map(v => spot(cross ? u : u + v, cross ? v : 0)));
    if (!near) continue;
    island(o, { x, z, c, s: z1, w: 1.15, l: long }, 'conc');
    for (const e of [-1, 1]) {
      const r = long > 4 ? e * long * 0.24 : e * 0.9;
      o.at('fuelpump', x + c * r, 0.1, z + z1 * r, -z1, c, 1, back);
      o.at('bollard', x + c * e * (long / 2 - 0.3), 0.1, z + z1 * e * (long / 2 - 0.3), c, z1);
      // someone filling up
      const v = hash(x + e * 3, z);
      if (v < 0.42) o.at(['hybrid', 'suv', 'sedan'][Math.floor(v * 40) % 3], x - z1 * e * 1.75, 0.02, z + c * e * 1.75, c, z1, 1, hex(CARS[Math.floor(v * 97) % CARS.length]));
    }
  }
  o.fixed(Math.max(...G), () => {
    for (const [x, z] of posts) solid(s, { ox: x, oz: z, ux: q.c, uz: q.s, nx: -q.s, nz: q.c }, 0, -1, -0.19, 0.38, y + 1, 0.38, WHITE);
    F.forEach((f, i) => {
      sheet(s, 'trim', f, 0, y, f.W, y + tall, 0, back);
      sheet(s, 'trim', f, 0, y, f.W, y + 0.2, 0.012, band);
      bar(s, f, f.W / 2, y + tall, -0.12, f.W + 0.04, 0.05, 0.16, STEEL);
      if (i % 2 === 0 && f.W > 8) sign(s, f, LONG.fuel + (q.n % FUEL.length), f.W * 0.5, y + 0.57, 0.01, 4.4);
    });
    const f = F[0];
    level(s, 'trim', f, 0, f.W, -q.d, 0, y, WHITE, true);
    level(s, 'iron', f, 0, f.W, -q.d, 0, y + tall - 0.1, ROOF);
    if (near) for (let u = gap / 2; u < q.w; u += gap / 2) for (const v of [0.28, 0.72]) level(s, 'trim', f, u - 0.35, u + 0.35, -q.d * v - 0.35, -q.d * v + 0.35, y - 0.012, LIGHT, true);
  });
}

/** a tall sign. at: where it stands and which way the road runs. foot: how high its base is. It is read from both ways along the road */
export function pylon(o, at, i, { w, foot, side }) {
  const f = { ox: at.x, oz: at.z, ux: -at.tz, uz: at.tx, nx: -at.tx, nz: -at.tz },
    h = w * 2;
  island(o, { x: at.x, z: at.z, c: f.ux, s: f.uz, w: 1.5, l: w + 1.6 });
  for (const e of [-1, 1]) o.at('plant_flaxlow', at.x + f.ux * e * (w / 2 + 0.3), 0.1, at.z + f.uz * e * (w / 2 + 0.3), 0, 1, 0.55);
  const s = { o };
  o.fixed(o.G ? o.G.H(at.x, at.z) : 0, () => {
    solid(s, f, 0, -0.3, -0.16, w * 0.94, foot + 0.3, 0.32, STEEL);
    solid(s, f, 0, foot, -0.19, w + 0.12, h + 0.12, 0.38, side);
    for (const k of [1, -1]) addSign(o, 'retail', 'pylon', i, P(f, 0, foot + 0.06 + h / 2, k * 0.215), [f.ux * k, 0, f.uz * k], [f.nx * k, 0, f.nz * k], w, h, 0.02);
  });
}

/** a roof on posts over a walkway or a few parked cars */
function shelter(o, q, geo) {
  const s = { o },
    F = facesOf(q.w >= q.d ? q : { ...q, c: -q.s, s: q.c, w: q.d, d: q.w }),
    f = F[0],
    y = 3.1,
    wide = F[1].W,
    top = 0.22;
  o.fixed(o.G ? o.G.H(q.x, q.z) : 0, () => {
    for (const g of F) solid(s, g, g.W / 2, y, -0.1, g.W, top, 0.1, STEEL);
    level(s, 'trim', f, 0.05, f.W - 0.05, -wide, 0, y + 0.06, WHITE, true);
    level(s, 'iron', f, 0.05, f.W - 0.05, -wide, 0, y + top - 0.04, ROOF);
    const n = Math.max(1, Math.round((f.W - 0.8) / 5));
    for (let i = 0; i <= n; i++)
      for (const v of wide > 2.5 ? [0.35, wide - 0.35] : [wide / 2]) {
        const u = 0.4 + ((f.W - 0.8) * i) / n,
          p = P(f, u, 0, -v);
        if (!geo.bld.some(b => inside(b.p, p[0], p[2]))) bar(s, f, u, -0.5, -v - 0.05, 0.1, y + 0.55, 0.1, STEEL);
      }
  });
}
