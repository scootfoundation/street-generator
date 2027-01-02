// The larger homes of Auckland's suburbs, too long to be one house: brick and plaster flats of two to five storeys with a balcony
// each, single storey rows of brick units, and rows of new townhouses, each in its own cladding. On the outline the map gives.
// No renderer in here.
import { brick, paint, seeded } from '../../matter.js';
import { parts } from './flats-parts.js';
import { BRICK, H, pick } from '../auckland-kit.js';

const LEAST = 420, // m²: anything smaller is a house, in house.js
  MOST = 2600,
  DEEP = 24; // metres through: a school or a church hall is deeper than any flats
const PLAIN = H(['#dedace', '#cfccc2', '#e3ddcb', '#c6c9c4', '#d8cdb8']),
  CLAD = H(['#e4e3de', '#55595c', '#8b8d8c', '#3f4346', '#b9b4a8', '#7a6a58', '#d2d0ca']),
  ROOF = H(['#5f6466', '#8d9496', '#6b4a3c', '#4a4c4e']),
  DOORS = H(['#3f5a63', '#7a3b33', '#2f3b36', '#c9c4b8', '#5b5148']);
const WHITE = [0.78, 0.78, 0.75],
  BLACK = [0.05, 0.055, 0.06],
  SLAB = [0.5, 0.49, 0.46];

/** which of them a building on the map is: 'row' (townhouses), 'units' (one storey) or 'flats', or nothing. c: its box */
export function flatKind(R, b, c, A) {
  if (!R.geo || !R.where.nz || b.shop || b.sells || A <= LEAST || A > MOST || b.lv > 6) return;
  if (b.use && b.use !== 'flats') return;
  if (Math.min(c.w, c.d) > DEEP || R.area.at(c.x, c.z) !== 'suburb') return;
  if (b.lv === 1) return 'units';
  if (b.use !== 'flats' && b.lv < 4 && (b.home || seeded(c.x, c.z)() < 0.25)) return 'row';
  return 'flats';
}

/**
 * Draws it. b: the building with its box c and storeys lv. faces: its walls, as city.js cuts them. road(f): metres to the road a wall
 * looks at. open(f, u, n): whether the ground n metres out from a wall is free. roof(y): a flat roof on its outline. near: in full
 */
export function flatBlock(o, { b, kind, ring, faces, road, open, roof, near }) {
  const r = seeded(b.c.x, b.c.z),
    row = kind === 'row',
    fl = Math.max(kind === 'units' ? 1 : 2, b.lv),
    storey = row ? 2.8 : 2.7,
    base = 0.25,
    top = base + fl * storey,
    laid = brick({ r, tone: pick(r, BRICK), scan: 'brick_r', light: 1.1 }),
    plain = { m: row || fl > 3 ? 'plaster_fresh' : 'plaster', c: paint(pick(r, PLAIN)) },
    wall = kind === 'units' || (!row && fl < 4 && r() < 0.55) ? laid : plain,
    trim = row || r() < 0.3 ? BLACK : WHITE,
    each = row ? 5.4 : 7.2, // metres of wall to a home
    [vx, vz] = b.c.w < b.c.d ? [b.c.c, b.c.s] : [-b.c.s, b.c.c], // across the block
    sides = faces.filter(f => f.W > 2.6 && Math.abs(f.nx * vx + f.nz * vz) > 0.7), // its front and back, however often they step in and out
    seen = f => road(f) - f.W * 0.3,
    street = sides.reduce((m, f) => (!m || seen(f) < seen(m) ? f : m), null),
    facing = f => !!street && f.nx * street.nx + f.nz * street.nz > 0.7,
    K = parts(o),
    s = { K, o, r, row, fl, storey, base, top, trim, near, open, door: pick(r, DOORS) };
  let homes = 0; // counted right along the block, so that neighbours differ where its wall steps in and out too
  const clad = [0, 1, 2].map(() => pick(r, CLAD));
  for (const f of faces) {
    if (f.W < 0.05) continue;
    K.quad('plaster', f, 0, -1.2, f.W, base, 0, SLAB);
    const n = Math.max(1, Math.round(f.W / each)),
      w = f.W / n,
      main = sides.includes(f);
    for (let i = 0; i < n; i++) {
      const k = main ? homes++ % 3 : 1,
        own = row && main ? { m: k ? 'weather' : laid.m, c: k ? clad[k - 1] : laid.c } : row ? { m: 'weather', c: clad[1] } : wall,
        u = i * w;
      if (row && fl > 1 && main) {
        // brick or plaster below, cladding above
        K.quad(plain.m, f, u, base, u + w, base + storey, 0, plain.c);
        K.quad(own.m, f, u, base + storey, u + w, top, 0, own.c);
      } else K.quad(own.m, f, u, base, u + w, top, 0, own.c);
      if (f.W > 2.2) home(s, f, u, w, { main, front: facing(f), flip: i % 2, drive: road(f) < 26 && !f.main }); 
      if (row && main && i && near) K.box(f, u, base, 0, 0.14, top - base, 0.12, trim); // where one home ends and the next starts
    }
  }
  const c = b.c,
    boxy = Math.abs(ring.reduce((a, p, i) => a + p[0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * p[1], 0) / 2) > c.w * c.d * 0.86,
    tint = pick(r, ROOF);
  if (boxy && (kind === 'units' || (fl < 4 && r() < 0.6))) K.gable(c, top, kind === 'units' ? 0.3 : 0.24, tint, row ? { m: 'weather', c: clad[1] } : wall);
  else {
    for (const f of faces) {
      K.quad(row ? 'weather' : wall.m, f, 0, top, f.W, top + 0.5, 0, row ? clad[1] : wall.c);
      K.back(f, top, top + 0.5, row ? clad[1] : wall.c);
      if (f.W > 0.3) K.box(f, f.W / 2, top + 0.5, -0.1, f.W + 0.1, 0.07, 0.2, trim[0] < 0.2 ? trim : [0.6, 0.6, 0.57]);
    }
    roof(top + 0.02);
  }
  return { h: top + 0.5, c: row ? clad[0] : wall.c };
}

/** one home's piece of a wall, from u, w metres wide, on every storey */
function home(s, f, u, w, { main, front, flip, drive }) {
  const { K, r, fl, storey, base, row, near } = s,
    at = k => u + w * (flip ? 1 - k : k); // neighbours mirror each other
  for (let l = 0; l < fl; l++) {
    const v = base + l * storey;
    if (!main) {
      // the ends have a small window or none
      if (w > 2.2 && r() < 0.75) window(s, f, at(0.5), v + 1, Math.min(1.1, w - 1), 1.1);
      continue;
    }
    // the designed street has no driveways to these, as their garages are round the back
    const garage = row && front && !l && drive && s.open(f, u + w / 2, 4);
    if (garage) {
      K.inst('garagedoor', f, at(0.36), v - 0.1, 0, 2.6, 2.15, [0.55, 0.55, 0.53]);
      K.inst('door', f, at(0.82), v, 0, 0.92, 0.9, s.door);
      continue;
    }
    const wide = Math.min(2.4, w * 0.42);
    // a sliding door, onto a balcony above the ground
    const living = front ? 0.3 : 0.7;
    if (l && s.open(f, at(living), 1.5) && (!row || (front && l === 1))) {
      window(s, f, at(living), v + 0.08, wide, 2.1);
      K.inst('balcony', f, at(living), v, 0, Math.min(1, (w * 0.56) / 3.2), 1, [1, 1, 1]);
    } else if (!l && !front) window(s, f, at(living), v + 0.05, wide, 2.1);
    else window(s, f, at(living), v + 0.85, wide, 1.35);
    if (!l && front) K.inst('door', f, at(0.66), v, 0, 0.92, 0.9, s.door);
    if (w > 4.4) window(s, f, at(0.86), v + 1, Math.min(1.1, w * 0.2), 1.15);
  }
  if (near && front && fl > 0 && !row) K.box(f, at(0.66), base + 2.2, 0, 1.5, 0.1, 0.8, [0.6, 0.6, 0.57]); // over the door
}

/** the walls have no holes, so the pane is pressed flat in front: see house.js */
function window({ K, r, trim, near }, f, u, v, w, h) {
  K.inst(w > 1.15 ? 'aluwin' : 'aluwin1', f, u, v, 0.03, w, h, trim);
  K.glass(f, u, v + 0.02, w - 0.08, h - 0.04, (r() * 16) | 0);
  if (near && h < 2) K.box(f, u, v - 0.07, 0, w + 0.12, 0.07, 0.08, trim[0] < 0.2 ? trim : SLAB);
}
