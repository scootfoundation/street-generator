// The buildings of central Auckland on their real outlines: which kind stands where, and what they share (shopfronts, a verandah
// over the footpath, back walls, roof). Each kind draws its own storeys: auckland-city-old.js, -small.js, -office.js and -flats.js. No renderer in here.
import { rod } from '../lightrail.js';
import { seeded } from '../matter.js';
import { inside } from '../real/geom.js';
import { block } from '../solids.js';
import { H, kit, pick } from './auckland-kit.js';
import { flats } from './auckland-city-flats.js';
import { glass, office } from './auckland-city-office.js';
import { oldBuilding } from './auckland-city-old.js';
import { smallBuilding } from './auckland-city-small.js';
import { CALM, cityBase } from './auckland-city-shopfront.js';
import { ground } from './auckland-shopfront.js';

/**
 * Every kind. Each takes the scene, the plot's kit and { q, at, rnd, Y }, and gives: H0, top and par, the heights of the first floor, the
 * roof and the wall round it; wall, trim and plain, what it is made of; front(f, W) and back(f, W), which draw the storeys of a street wall
 * and the whole of any other; canopy: 'all' along the street or only over the 'door'; lobby: has a way in to the floors above;
 * tall: shows its full front on every side
 */
export const CITY = { old: oldBuilding, office, glass, flats, small: smallBuilding };
const Y = 0.15; // the footpath
const VY = 3.45; // the verandah's ceiling above it
const SHOP = 5.6; // metres of street to a shop
const FASCIA = H(['#25282a', '#2f3432', '#e6e1d4', '#3a4247', '#d2cec2', '#4a3f38']);
const STEEL = [0.1, 0.105, 0.11];
const MEMBRANE = [0.3, 0.31, 0.31];

/**
 * Draws a mapped building in the city centre, if one of these kinds suits it, and says whether it did. b: the building. a: as
 * building() takes it, with its walls and roof. boxy: a block of shops would fit its outline. R: the street. front: where its front is on it
 */
export function inCentre(o, R, b, a, boxy, front) {
  const city = cityKind(b, boxy);
  if (!city) return false;
  const strips = R.layout(front.s);
  const walk = (front.x < 0 ? strips[0] : strips.at(-1)).w + Math.max(0, Math.abs(front.x) - R.bl);
  cityBuilding(o, { ...a, q: { ...a.q, city, h: b.h }, walk });
  return true;
}

/** the kind of city building that suits one on the map, or nothing where the plain patterns do. lv: storeys. boxy: shops() could draw it */
function cityKind({ lv, home, use, yr, p }, boxy) {
  if (home || (lv < 2 && !boxy)) return undefined;
  const r = seeded(p[0][0] * 1.7, p[0][1] * 1.3);
  r();
  const x = r();
  if (yr && yr < 1946) return 'old';
  if (lv < 4) return yr || x > (lv > 1 ? 0.6 : 0.35) ? 'small' : 'old';
  if (use === 'flats') return lv > 3 ? 'flats' : 'old';
  if (yr) return yr < 1987 ? 'office' : 'glass';
  if (use === 'office') return x < 0.4 ? 'office' : lv < 7 && x > 0.8 ? 'old' : 'glass';
  const old = lv < 6 ? 0.78 : lv < 9 ? 0.45 : 0;
  if (x < old) return 'old';
  const y = (x - old) / (1 - old);
  return y < 0.36 ? 'office' : y < 0.64 ? 'glass' : 'flats';
}

/**
 * faces: the walls in order round the outline, each { ox, oz, ux, uz, nx, nz, W } with street, main or party set where it is.
 * roof(y): lays the roof. walk: metres of footway in front. q: { city: which kind, fl: storeys, h: its height if known }
 */
export function cityBuilding(o, { O, U, N, w, d, q, faces, roof, walk = 3 }) {
  const K = kit(o, O, U, N, w, d);
  const rnd = seeded(O[0], O[1]);
  const at = O[0] * 1.3 + O[1];
  const b = CITY[q.city](o, K, { q, at, rnd, Y });
  const { H0, top, par, wall, trim } = b;
  o.boxes.push({ x: O[0], z: O[1], ux: U[0], uz: U[1], w, d, h: par, c: wall.c.map(v => v * 0.72 + 0.03) });

  const open = faces.filter(f => f.street && f.W > 0.9);
  const dep = Math.max(1.1, Math.min(2.7, walk - 0.7));
  const shopfront = {
    ...K,
    K,
    o,
    O,
    Y,
    H0,
    VY,
    dep,
    top,
    par,
    q: { ...q, rich: 1 }, // no boards or tall signs on the walls above
    rnd,
    base: trim,
    trim,
    finish: cityBase(at),
    signs: CALM,
    st: 'plaster',
    board: false,
    taken: [],
    steps() {},
    sgn: 0,
  };
  const fascia = pick(rnd, FASCIA);
  const shelter = f => b.canopy !== 'door' && f.W > 0.9;
  for (const f of open) {
    const n = Math.max(1, Math.round(f.W / SHOP));
    if (f.W <= 2.2) K.quad('stone', f, 0, 0, f.W, H0, 0, trim);
    else if (!b.lobby || !f.main || f.W < 7) ground(shopfront, f, f.W, n);
    else {
      // the way in to the floors above, with shops either side
      const w0 = Math.min(f.W * 0.4, 5 + rnd() * 3);
      const u = (f.W - w0) * (f.W > 18 ? 0.35 + rnd() * 0.3 : rnd() < 0.5 ? 0 : 1);
      for (const [a, w1] of [
        [0, u],
        [u + w0, f.W - u - w0],
      ])
        if (w1 > 2.2) ground(shopfront, along(f, a), w1, Math.max(1, Math.round(w1 / SHOP)));
        else if (w1 > 0.01) K.quad('stone', f, a, 0, a + w1, H0, 0, trim);
      entrance(K, along(f, u), w0, H0, trim);
      if (b.canopy === 'door') canopy(o, K, along(f, u - 0.3), w0 + 0.6, 1, Math.min(dep, 1.9), fascia, H0 + 0.6);
    }
    if (shelter(f)) canopy(o, K, f, f.W, n, dep, fascia, Math.min(H0 + 1.5, par - 0.3));
    b.front(f, f.W);
  }
  open.forEach(f => {
    const g = faces[(faces.indexOf(f) + 1) % faces.length];
    if (b.canopy !== 'door' && open.includes(g)) corner(o, K, f, g, dep, fascia);
  });
  for (const f of faces) {
    if (open.includes(f)) continue;
    const { m, c } = b.plain;
    if ((f.party && !(b.tall && q.fl > 6)) || f.W < 2.6) K.quad(m, f, 0, 0, f.W, par - 0.2, 0, c);
    else b.back(f, f.W);
  }
  crownOf(o, K, { faces, roof, top, par, c: b.plain, rnd });
}

/** the wall f from u metres along */
const along = (f, u) => ({ ...f, ox: f.ox + f.ux * u, oz: f.oz + f.uz * u });

/** the way in to an office or apartment building: set back from the footpath, stone at the sides, glass doors in the middle */
function entrance({ quad, reveal, box }, f, W, H0, trim) {
  const h = Y + 3.35;
  const back = -1.5;
  const stone = [0.16, 0.16, 0.16];
  for (const [a, b] of [
    [0, 0.5],
    [W - 0.5, W],
  ])
    quad('stone', f, a, 0, b, h, 0, stone);
  quad('stone', f, 0, h, W, H0, 0, trim);
  reveal('stone', f, 0.5, Y, W - 0.5, h, -back, stone.map(v => v * 1.5));
  quad('vglass', f, 0.5, Y, W - 0.5, h, back, [1, 1, 1]);
  const n = Math.max(3, Math.round((W - 1) / 1.1));
  for (let i = 0; i <= n; i++) box(f, 0.5 + ((W - 1) * i) / n, Y, back, 0.06, h - Y, 0.08, STEEL);
  for (const y of [Y, Y + 2.3, h - 0.08]) box(f, W / 2, y, back, W - 1, 0.07, 0.08, STEEL);
  for (const s of [-1, 1]) box(f, W / 2 + s * 0.14, Y + 0.7, back + 0.08, 0.03, 0.9, 0.04, [0.5, 0.5, 0.5]);
  for (const u of [W * 0.3, W * 0.7]) box(f, u, h - 0.03, back / 2, 0.24, 0.03, 0.24, [5, 4.7, 3.9]);
}

/** a flat verandah hung from the wall on rods: dark or pale edge, boarded ceiling, small lamps */
function canopy(o, { P, box }, f, W, n, dep, fascia, hang) {
  const z = Y + VY;
  block(o, 'lining', f, W / 2, z, 0, W, 0.1, dep - 0.04, [0.7, 0.69, 0.65]);
  block(o, 'trim', f, W / 2, z + 0.1, 0, W, 0.36, dep - 0.06, MEMBRANE);
  block(o, 'trim', f, W / 2, z - 0.06, dep - 0.05, W, 0.62, 0.05, fascia);
  for (let i = 0; i <= n; i++) {
    const u = Math.min(W - 0.3, Math.max(0.3, (i * W) / n));
    rod(o, P(f, u, hang, 0.02), P(f, u, z + 0.5, dep - 0.12), 0.03, [0.13, 0.135, 0.14]);
  }
  const lamps = Math.max(1, Math.round(W / 2.4));
  for (let i = 0; i < lamps; i++)
    box(f, ((i + 0.5) * W) / lamps, z - 0.02, dep * 0.5, 0.22, 0.03, 0.22, [5, 4.7, 3.9]); // above 1.3 is a lit lamp
}

/** fills in where the verandahs of two walls meet round an outside corner. g follows f round the outline */
function corner(o, { P }, f, g, dep, fascia) {
  const turn = f.ux * g.uz - f.uz * g.ux; // the sine of the angle between them
  if (Math.abs(turn) < 0.08 || f.nx * g.ux + f.nz * g.uz > 0) return; // in line, or an inside corner
  const k = (1 - (f.nx * g.nx + f.nz * g.nz)) / Math.abs(turn); // how far past the corner each edge runs, for each metre of depth
  if (k > 1.6) return;
  const a = P(f, f.W, 0);
  const b = P(f, f.W, 0, dep);
  const c = P(f, f.W + k * dep, 0, dep);
  const e = P(g, 0, 0, dep);
  const level = (y, up) => {
    const q = (up ? [a, b, c, e] : [a, e, c, b]).map(p => [p[0], y, p[2]]);
    o.quad(up ? 'trim' : 'lining', ...q, [0, up ? 1 : -1, 0], q.flatMap(p => [p[0], p[2]]), up ? MEMBRANE : [0.7, 0.69, 0.65]);
  };
  const z = Y + VY;
  level(z, false);
  level(z + 0.46, true);
  for (const [h, p, q] of [
    [f, b, c],
    [g, c, e],
  ]) {
    const l = Math.hypot(q[0] - p[0], q[2] - p[2]);
    const v = (s, y) => [s[0], y, s[2]];
    for (const s of [1, -1]) {
      const [m, n] = s > 0 ? [p, q] : [q, p];
      o.quad(
        'trim',
        v(m, z - 0.06),
        v(n, z - 0.06),
        v(n, z + 0.56),
        v(m, z + 0.56),
        [h.nx * s, 0, h.nz * s],
        [0, 0, l, 0, l, 0.62, 0, 0.62],
        fascia,
      );
    }
  }
}

/** the roof, the inner side of the walls that stand above it, and a lift house with plant beside it where there is room */
function crownOf(o, { box, inst, P, F }, { faces, roof, top, par, c, rnd }) {
  roof(top, 'roof', [0.34, 0.34, 0.35]);
  for (const f of faces) {
    if (f.W < 0.5) continue;
    const v = f.party ? par - 0.2 : par;
    const a = (u, y) => P(f, u, y, -0.28);
    const shade = c.c.map(t => t * 0.8);
    o.quad(
      c.m,
      a(f.W, top),
      a(0, top),
      a(0, v),
      a(f.W, v),
      [-f.nx, 0, -f.nz],
      [0, 0, f.W, 0, f.W, v - top, 0, v - top],
      shade,
    );
    box(f, f.W / 2, v - 0.04, -0.3, f.W, 0.08, 0.34, shade);
  }
  const ring = faces.map(f => [f.ox, f.oz]);
  const mid = ring.reduce((m, p) => [m[0] + p[0] / ring.length, m[1] + p[1] / ring.length], [0, 0]);
  const du = (mid[0] - F.ox) * F.ux + (mid[1] - F.oz) * F.uz;
  const dn = (mid[0] - F.ox) * F.nx + (mid[1] - F.oz) * F.nz;
  const fits = (u, n, W, D) =>
    [-1, 1].every(s =>
      [-1, 1].every(t => {
        const p = P(F, u + (s * W) / 2, 0, n + (t * D) / 2);
        return inside(ring, p[0], p[2]);
      }),
    );
  if (fits(du, dn, 5, 5)) box(F, du, top, dn - 1.8, 3.4, 3, 3.6, c.c.map(v => v * 0.9));
  for (let i = 0; i < 4; i++) {
    const u = du + (rnd() - 0.5) * 14;
    const n = dn + (rnd() - 0.5) * 14;
    if (Math.abs(u - du) > 3 && fits(u, n, 3, 3)) inst('hvac', F, u, top, n, 1, 1, 1, [0.62, 0.63, 0.63]);
  }
}
