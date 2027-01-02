// Big stores, supermarkets, malls and rows of shops beside a car park, on their real outlines: pale concrete panel walls with a dark
// metal band along the top, a canopy on posts over the glazed front, a raised entrance with the name on it, roller doors round the
// back and a metal roof with its plant behind a parapet. Invented names (signs.js). No renderer in here.
import { area, inside, poly, tris } from '../real/geom.js';
import { seeded } from '../matter.js';
import { boardColour } from '../signs.js';
import { DEPTH, TRADES } from '../shops.js';
import { hex } from '../street/out.js';
import { roofParking } from '../carpark/tower.js';
import { brandOf, hatch, serving, tower } from './fast.js';
import { fronts } from './fronts.js';
import { mallGate, panels } from './mall.js';
import { P, bar, level, sheet, sign, solid } from './pieces.js';
import { FUEL, LONG, SELLS, centreAt, designs } from './signs.js';
import { sitesFor } from './sites.js';

const H = a => a.map(hex);
/** the parking on the roof of a building, as an outline, where the map has some */
const onRoof = (geo, ring) => geo?.decks?.find(p => inside(ring, ...p.reduce((m, q) => [m[0] + q[0] / p.length, m[1] + q[1] / p.length], [0, 0])));
const WALL = H(['#eceae3', '#e3e2dc', '#d6d8d5', '#e6dfd0', '#c9cdcb', '#dbd3c4']),
  BAND = H(['#3a4144', '#4a4f50', '#2f3a40', '#565450', '#4b5a5e', '#6a6f70']),
  ROOF = H(['#b9bdbc', '#a7adad', '#c6c8c4', '#8f9797']),
  METAL = hex('#6d7376'),
  FRAME = hex('#2a2e31'),
  PALE = hex('#d9d9d4'),
  FILM = hex('#7f8f8c'),
  DIM = [0.8, 0.88, 0.92],
  PATH = [0.62, 0.61, 0.58],
  DOOR = hex('#8d9393');
const GLASS = 2.72, // height of the glazed fronts
  HEAD = 3.1, // and of the openings they stand in
  STEP = 0.14, // the path along the front is a kerb higher than the car park
  WALLTOP = 0.26; // thickness of the walls where they stand up past the roof

/**
 * Is this building one of these, and which? 'mall', 'food' (a supermarket), 'big', 'row', 'fast' (a drive-through) 'fuel' (the
 * shop of a petrol station) or 'park' (a parking building, drawn by js/carpark/tower.js), or nothing.
 * b: a building from the map, with its middle c and the size of its box. R: the street
 */
export function storeKind(b, R) {
  if (b.sells === 'park' && R.where.nzKit) return 'park';
  if (R.where.nzKit && R.geo && !b.home) {
    if (b.sells === 'fast') return 'fast';
    if (sitesFor(R.geo).stations.some(q => q.shop === (b.src || b))) return 'fuel';
  }
  if (R.where.nzKit && b.lv < 4 && !b.home && onRoof(R.geo, b.p)) return Math.abs(area(b.p)) > 1000 ? 'big' : 'row';
  if (b.home || b.lv > 3 || (b.k && b.lv > 2) || !R.where.nzKit || !R.area) return;
  const kind = R.area.at(b.c.x, b.c.z),
    A = Math.abs(area(b.p));
  if (kind !== 'mall' && !(kind === 'shops' && A > 900)) return;
  if (A < 240) return;
  if (b.use === 'mall' || A > 12000) return 'mall';
  if (b.sells === 'food') return 'food';
  const long = Math.max(b.c.w, b.c.d),
    deep = Math.min(b.c.w, b.c.d);
  if (A < 1000 || (deep < 24 && long > deep * 1.8)) return 'row';
  return A > 2600 && A < 7000 && seeded(b.c.x, b.c.z)() < 0.3 ? 'food' : 'big';
}

/**
 * Draws it, with its floor level with the ground along its main front and a base down to the low side. near: in full, as close to the
 * street. Returns its height and colour
 */
export function store(o, { b, kind, ring, faces, geo, near = true }) {
  const main = fronts(faces, { geo, me: b.src || b, all: kind === 'mall', open: kind === 'fast' });
  const deck = onRoof(geo, ring);
  const ground = f => [0.05, 0.5, 0.95].map(k => o.G?.H(f.ox + f.ux * f.W * k + f.nx * 2, f.oz + f.uz * f.W * k + f.nz * 2) ?? 0);
  const at = ground(main).sort((p, q) => p - q)[1],
    low = Math.min(...faces.flatMap(ground)) - at - 0.3;
  let made;
  o.fixed(at, () => {
    made = build(o, { b, kind, ring, faces, main, near, geo, deck });
    if (low > -0.35) return;
    for (const f of faces) sheet({ o }, 'tiltslab', f, 0, low, f.W, 0.02, 0, made.c.map(v => v * 0.8));
  });
  if (deck) roofParking(o, deck, at + made.low + 0.06, near);
  return made;
}
function build(o, { b, kind, ring, faces, main, near, geo, deck }) {
  const r = seeded(b.c.x, b.c.z),
    pick = l => l[Math.min(l.length - 1, Math.floor(r() * l.length))];
  const low = /row|fast|fuel/.test(kind);
  const s = {
    o,
    kind,
    ring,
    middle: [b.c.x, b.c.z],
    geo,
    near,
    pick,
    r,
    wall: pick(WALL),
    band: pick(BAND),
    ribs: !low && r() < 0.65, // metal sheet over the lower panels on the sides and back
    h: b.h && !/fast|fuel/.test(kind) ? Math.max(4.4, b.h) : { row: 4.7, big: 7.2, food: 7.4, mall: 9, fast: 4.3, fuel: 4 }[kind] + r() * (low ? 0.7 : 1.4),
  };
  s.low = s.h - (low ? 0.6 : 1); // where the roof is, behind the parapet
  const window = kind === 'fast' && serving(faces, geo);
  for (const f of faces) {
    if (f.W < 0.2) continue;
    if (kind === 'fast' || kind === 'fuel') {
      if (f.front) single(s, f, f === main, b);
      else plain(s, f);
      if (f === window) hatch(s, f, s.band);
    } else if (f.front) (kind === 'row' ? row : hall)(s, f, f === main);
    else plain(s, f);
    parapet(s, f);
  }
  if (kind === 'fast') tower(s, faces, main, brandOf(b));
  roof(s, ring, main, deck);
  return { h: s.h, low: s.low, c: s.wall };
}

/* ---- pieces ---- */
/** the wall from u0 to u1 with openings [from, to, top] left out of it */
function pierced(s, f, u0, u1, top, holes, mat, c, n = 0) {
  let u = u0;
  for (const [a, b, y] of [...holes].sort((p, q) => p[0] - q[0])) {
    sheet(s, mat, f, u, 0, a, top, n, c);
    sheet(s, mat, f, a, y, b, top, n, c);
    u = b;
  }
  sheet(s, mat, f, u, 0, u1, top, n, c);
}
/** is the building deep enough behind this glass for the room drawn there, or would that stick out of another wall? */
const roomBehind = (s, f, u0, u1, back) =>
  [0.05, 0.5, 0.95].every(k =>
    [0.4, 0.7, 1].every(d => {
      const [x, , z] = P(f, u0 + (u1 - u0) * k, 0, back - (DEPTH[0] + 0.2) * d);
      return inside(s.ring, x, z);
    }),
  );
/** a shop front in an opening from u0 to u1, set back: glass, frames, a dark panel above and a pair of doors. trade: what is inside */
function glazed(s, f, u0, u1, n, trade, door) {
  const { o } = s,
    back = n - 0.3,
    W = u1 - u0,
    parts = Math.max(1, Math.ceil(W / 5.2)),
    w = W / parts,
    t = TRADES.findIndex(q => q[0] === trade);
  if (!trade) sheet(s, 'trim', f, u0, 0.14, u1, 0.14 + GLASS, back, FILM);
  else for (let i = 0; i < parts; i++) {
    const p = P(f, u0 + (i + 0.5) * w, 0.14, back);
    if (!roomBehind(s, f, u0 + i * w, u0 + (i + 1) * w, back)) {
      sheet(s, 'vglass', f, u0 + i * w, 0.14, u0 + (i + 1) * w, 0.14 + GLASS, back, DIM);
      continue;
    }
    o.put('shop', [f.ux * w, 0, f.uz * w, 0, 0, GLASS, 0, 0, f.nx, 0, f.nz, 0, ...p, 1], [1, 1, 1], i % 4);
    if (t >= 0) (o.shopTrades ||= []).push([p[0], p[2], t]);
  }
  sheet(s, 'trim', f, u0, 0.14 + GLASS, u1, HEAD, back + 0.03, FRAME);
  sheet(s, 'trim', f, u0, 0, u1, 0.24, back + 0.04, METAL);
  // the sides and the top of the opening
  const dark = s.wall.map(v => v * 0.9);
  const q = (A, B, C, D, N, l, h) => o.quad('tiltslab', A, B, C, D, N, [0, 0, l, 0, l, h, 0, h], dark);
  q(P(f, u0, 0, n), P(f, u0, 0, back), P(f, u0, HEAD, back), P(f, u0, HEAD, n), [f.ux, 0, f.uz], 0.3, HEAD);
  q(P(f, u1, 0, back), P(f, u1, 0, n), P(f, u1, HEAD, n), P(f, u1, HEAD, back), [-f.ux, 0, -f.uz], 0.3, HEAD);
  level(s, 'trim', f, u0, u1, back, n, HEAD, dark, true);
  if (!s.near) return;
  const panes = Math.max(2, Math.round(W / 1.5));
  for (let i = 0; i <= panes; i++) bar(s, f, u0 + (W * i) / panes, 0.14, back + 0.01, 0.06, GLASS, 0.08);
  bar(s, f, (u0 + u1) / 2, 2.3, back + 0.01, W, 0.06, 0.08);
  if (door === undefined) return;
  for (const e of [-1, 1]) {
    const p = P(f, door + e * 0.5, 0.14, back + 0.12);
    o.put('shopdoor', [f.ux, 0, f.uz, 0, 0, 1, 0, 0, f.nx, 0, f.nz, 0, ...p, 1], FRAME);
  }
}
/** canopy over the path from u0 to u1: a metal edge, a pale underside and posts. deep: metres out from the wall */
function canopy(s, f, u0, u1, y, deep, tall, c, n = 0, posts = 6.5) {
  if (u1 - u0 < 1 || deep < 0.5) return;
  const { o } = s,
    m = (u0 + u1) / 2;
  solid(s, f, m, y, n + deep - 0.14, u1 - u0, tall, 0.14, c);
  for (const u of [u0 + 0.06, u1 - 0.06]) solid(s, f, u, y, n, 0.12, tall, deep - 0.14, c);
  level(s, 'iron', f, u0 + 0.1, u1 - 0.1, n, n + deep - 0.1, y + tall - 0.12, ROOF[1]);
  level(s, 'trim', f, u0 + 0.1, u1 - 0.1, n, n + deep - 0.1, y + 0.1, PALE, true);
  if (!s.near || !posts || deep < 1.6) return;
  const k = Math.max(1, Math.round((u1 - u0 - 0.6) / posts));
  for (let i = 0; i <= k; i++) solid(s, f, u0 + 0.3 + ((u1 - u0 - 0.6) * i) / k, STEP, n + deep - 0.34, 0.14, y - STEP, 0.14, METAL);
}
/** the raised path along a front, with its kerb */
function path(s, f, u0, u1, deep) {
  if (deep < 0.5) return;
  level(s, 'footseal', f, u0, u1, 0, deep - 0.15, STEP, PATH);
  level(s, 'kerb', f, u0, u1, deep - 0.15, deep, STEP, [0.5, 0.49, 0.46]);
  sheet(s, 'kerb', f, u0, -0.35, u1, STEP, deep, [0.45, 0.44, 0.42]);
  for (const [u, k] of [[u0, -1], [u1, 1]]) {
    const q = [P(f, u, -0.35, k > 0 ? deep : 0), P(f, u, -0.35, k > 0 ? 0 : deep), P(f, u, STEP, k > 0 ? 0 : deep), P(f, u, STEP, k > 0 ? deep : 0)];
    s.o.quad('kerb', ...q, [f.ux * k, 0, f.uz * k], [0, 0, deep, 0, deep, 0.49, 0, 0.49], [0.45, 0.44, 0.42]);
  }
}
/** a name for this building: one of those seen least so far in the whole place */
function nameFor(s, size) {
  const all = designs(size),
    seen = (s.o.storeNames ||= {}),
    least = Math.min(...all.map(i => seen[i] || 0)),
    i = s.pick(all.filter(i => (seen[i] || 0) === least));
  seen[i] = least + 1;
  return i;
}
/* ---- fronts ---- */
/** a big store, or one side of a mall: one raised entrance to every 40 m or so, with glass beside it under a canopy */
function hall(s, f, main) {
  const mall = s.kind === 'mall',
    each = mall ? 75 : 42,
    n = f.W < (mall && !main ? 45 : 16) ? 0 : Math.max(1, Math.round(f.W / each)),
    top = s.h - 1.5,
    deep = Math.min(3.4, f.clear - 0.1),
    holes = [],
    w = f.W / Math.max(1, n);
  path(s, f, 0.05, f.W - 0.05, deep);
  for (let i = 0; i < n; i++) {
    const u0 = i * w,
      wide = Math.min(w * 0.45, mall ? 17 : 9 + s.r() * 4),
      mid = u0 + w * (0.38 + s.r() * 0.24),
      a = mid - wide / 2,
      b = mid + wide / 2,
      d = mall ? (main && !i ? centreAt(...s.middle).long : nameFor(s, s.r() < 0.4 ? 'food' : 'big')) : nameFor(s, s.kind === 'food' && main && !i ? 'food' : 'big'),
      trade = SELLS[d]?.trade || 'clothes',
      film = trade === 'market' || s.r() < 0.3; // the windows beside the doors are covered from inside, as shelves stand there
    const grand = mall && main && !i;
    if (grand) mallGate(s, f, a, b, d, deep, (p, q, door) => glazed(s, f, p, q, 0, trade, door));
    else gate(s, f, a, b, d, trade, deep);
    const leg = grand ? 1.3 : 0.9;
    holes.push([a + leg, b - leg, HEAD]);
    // glass either side, as far as it goes
    const run = Math.min(w * (mall ? 0.16 : 0.24), 13);
    if (mall) {
      panels(s, f, u0 + 1, a - run - 2, top);
      panels(s, f, b + run + 2, u0 + w - 1, top);
    }
    for (const [p, q] of [
      [Math.max(u0 + 1.2, a - 0.6 - run), a - 0.6],
      [b + 0.6, Math.min(u0 + w - 1.2, b + 0.6 + run)],
    ]) {
      if (q - p < 2.5) continue;
      glazed(s, f, p, q, 0, film ? '' : trade);
      holes.push([p, q, HEAD]);
      if (p < mid) canopy(s, f, p - 0.6, a, 3.3, Math.max(1.2, deep - 0.25), 0.42, s.band);
      else canopy(s, f, b, q + 0.6, 3.3, Math.max(1.2, deep - 0.25), 0.42, s.band);
    }
    if (s.near && s.kind === 'food' && deep > 2) for (const e of [0, 1]) s.o.at('trolleys', ...P(f, b + 3.2, STEP, 0.75 + e * 0.62), f.ux, f.uz);
  }
  pierced(s, f, 0, f.W, top, holes, 'tiltslab', s.wall);
  sheet(s, 'tray', f, 0, top, f.W, s.h, 0.05, s.band, true);
  level(s, 'trim', f, 0, f.W, 0, 0.05, top, s.band, true);
}
/** the raised entrance from a to b, standing out from the wall and up past the roof */
function gate(s, f, a, b, d, trade, deep) {
  const out = Math.min(0.9, Math.max(0.35, deep * 0.3)),
    top = s.h + 0.9 + s.r() * 0.7,
    m = (a + b) / 2,
    W = b - a,
    light = s.r() < 0.4,
    c = light ? s.wall.map(v => Math.min(0.8, v * 1.12)) : boardColour('retail', 'long', d).map((v, i) => v * 0.75 + s.band[i] * 0.25),
    leg = 0.9;
  for (const u of [a + leg / 2, b - leg / 2]) solid(s, f, u, 0, -0.3, leg, HEAD + 0.02, out + 0.3, c, 'tiltslab');
  solid(s, f, m, HEAD, -0.5, W, top - HEAD, out + 0.5, c, 'tiltslab');
  solid(s, f, m, top, -0.55, W + 0.1, 0.1, out + 0.65, s.band);
  glazed(s, f, a + leg, b - leg, 0, trade, m);
  canopy(s, f, a + 0.3, b - 0.3, 3.35, Math.max(0.9, deep - out + 0.1), 0.28, s.band, out, 0);
  const w = Math.min(W - 0.9, 12.5);
  sign(s, f, d, m, (3.9 + top) / 2, out, w);
  if (s.near && deep > 1.5) for (let u = a + 0.6; u < b; u += 1.5) s.o.at('bollard', ...P(f, u, STEP, deep - 0.4), f.nx, f.nz);
}
/** a row of small shops under one long canopy */
function row(s, f) {
  const n = Math.max(1, Math.round(f.W / 6.8)),
    w = f.W / n,
    deep = Math.min(3, f.clear - 0.1),
    holes = [],
    tall = 0.72,
    y = 2.95 + STEP,
    edge = s.r() < 0.5 ? PALE : s.band;
  path(s, f, 0.05, f.W - 0.05, deep);
  for (let i = 0; i < n; i++) {
    const a = i * w + 0.3,
      b = (i + 1) * w - 0.3,
      d = nameFor(s, 'small');
    if (b - a < 1.6) continue;
    glazed(s, f, a, b, 0, SELLS[d].trade, s.r() < 0.5 ? a + 1.4 : b - 1.4);
    holes.push([a, b, HEAD]);
    sign(s, f, d, (a + b) / 2, y + tall / 2, Math.max(1.2, deep - 0.25), Math.min(b - a - 0.3, 4.4));
  }
  canopy(s, f, 0, f.W, y, Math.max(1.2, deep - 0.25), tall, edge, 0, w);
  pierced(s, f, 0, f.W, s.h, holes, 'tiltslab', s.wall);
}

/** the front of a place on its own: glass across it, one door, and for a petrol station its name along the top */
function single(s, f, main, b) {
  const fuel = s.kind === 'fuel',
    deep = Math.min(2.2, f.clear - 0.1),
    a = Math.min(1.2, f.W * 0.1),
    e = f.W - (fuel ? a : main ? Math.min(5.2, f.W * 0.45) + 0.1 : a),
    holes = [];
  path(s, f, 0.05, f.W - 0.05, deep);
  if (e - a > 1.6) {
    glazed(s, f, a, e, 0, fuel ? 'dairy' : 'food', main ? (a + e) / 2 : undefined);
    holes.push([a, e, HEAD]);
  }
  if (fuel) {
    const q = sitesFor(s.geo).stations.find(q => q.shop === (b.src || b)),
      i = (q?.n || 0) % FUEL.length;
    canopy(s, f, 0, f.W, HEAD + 0.05, 1.3, 0.2, s.band, 0, 0);
    if (main && f.W > 4) sign(s, f, LONG.fuel + i, f.W / 2, HEAD + 0.6, 0.04, Math.min(f.W - 1, 4.2));
  }
  pierced(s, f, 0, f.W, s.h, holes, 'tiltslab', s.wall);
}

/* ---- the other sides ---- */
function plain(s, f) {
  const holes = [];
  // goods come in round the back, where a truck can reach
  if (s.near && !/row|fast|fuel/.test(s.kind) && f.W > 14 && /lane|cars/.test(f.sees) && f.clear > 3.5 && s.r() < 0.75) {
    const k = s.r() < 0.5 ? 1 : 2,
      u = f.W * (0.2 + s.r() * 0.45);
    for (let i = 0; i < k; i++) holes.push([u + i * 5.2, u + i * 5.2 + 4, 4.3]);
  }
  for (const [a, b, y] of holes) {
    sheet(s, 'tray', f, a, 0, b, y, -0.12, DOOR, true);
    for (const u of [a, b]) bar(s, f, u, 0, -0.14, 0.16, y, 0.2, s.band);
    bar(s, f, (a + b) / 2, y - 0.02, -0.14, b - a + 0.16, 0.18, 0.22, s.band);
    for (const u of [a - 0.35, b + 0.35]) s.o.at('bollard', ...P(f, u, 0, 0.5), f.nx, f.nz);
  }
  if (s.kind === 'mall' && !s.ribs && !holes.length) panels(s, f, 1, f.W - 1, s.h - 0.6);
  const foot = s.ribs ? 2.6 : s.h;
  if (!s.ribs) pierced(s, f, 0, f.W, s.h, holes, 'tiltslab', s.wall);
  else {
    pierced(s, f, 0, f.W, foot, holes.map(([a, b]) => [a, b, foot]), 'tiltslab', s.wall);
    let u = 0;
    for (const [a, b, y] of holes) {
      sheet(s, 'tray', f, u, foot, a, s.h, 0.04, s.band);
      sheet(s, 'tray', f, a, y, b, s.h, 0.04, s.band);
      u = b;
    }
    sheet(s, 'tray', f, u, foot, f.W, s.h, 0.04, s.band);
  }
  if (s.near && f.W > 6) for (let u = 2.5; u < f.W; u += 14) if (!holes.some(([a, b]) => u > a - 0.5 && u < b + 0.5)) bar(s, f, u, 0, 0.04, 0.11, s.h - 0.9, 0.09, s.ribs ? s.band : METAL);
}
/** the top of the wall and its roof side */
function parapet(s, f) {
  const { h, low } = s;
  s.o.quad('tiltslab', P(f, f.W, low - 0.1, -WALLTOP), P(f, 0, low - 0.1, -WALLTOP), P(f, 0, h, -WALLTOP), P(f, f.W, h, -WALLTOP), [-f.nx, 0, -f.nz], [0, 0, f.W, 0, f.W, 1, 0, 1], s.wall.map(v => v * 0.85));
  solid(s, f, f.W / 2, h, -WALLTOP - 0.03, f.W + 0.1, 0.07, WALLTOP + 0.12, s.band);
}
function roof(s, ring, f, deck) {
  const { o } = s,
    c = s.pick(ROOF),
    t = tris(poly([ring]), 60),
    m = o.m('iron'),
    b = m.p.length / 3;
  for (const [x, z] of t.p) {
    m.p.push(x, s.low, z);
    m.n.push(0, 1, 0);
    m.uv.push(x * f.ux + z * f.uz, x * f.nx + z * f.nz); // ribs run from front to back
    m.c.push(...c);
  }
  for (let i = 0; i < t.i.length; i += 3) {
    const [p, q, r] = [t.p[t.i[i]], t.p[t.i[i + 1]], t.p[t.i[i + 2]]],
      up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
    m.i.push(b + t.i[i], b + t.i[i + (up ? 1 : 2)], b + t.i[i + (up ? 2 : 1)]);
  }
  if (s.kind === 'row' && f.W < 12) return;
  // clear sheets that let daylight in, and the plant
  const on = (u, v) => inside(ring, f.ox + f.ux * u - f.nx * v, f.oz + f.uz * u - f.nz * v),
    clear = (u0, u1, v0, v1) => [u0, u1].every(u => [v0, (v0 + v1) / 2, v1].every(v => on(u, v) && !(deck && inside(deck, f.ox + f.ux * u - f.nx * v, f.oz + f.uz * u - f.nz * v))));
  let reach = 0;
  for (const [x, z] of ring) reach = Math.max(reach, -((x - f.ox) * f.nx + (z - f.oz) * f.nz));
  const A = Math.abs(area(ring));
  if (s.kind !== 'row')
    for (let u = 7; u < f.W - 4; u += 9) for (let v = 5; v < reach - 8; v += 12) if (clear(u - 1, u + 2, v - 1, v + 8)) level(s, 'trim', f, u, u + 0.9, -v - 7, -v, s.low + 0.04, [0.62, 0.66, 0.66]);
  const units = Math.min(s.kind === 'mall' ? 26 : 9, Math.round(A / (s.kind === 'row' ? 130 : 420)));
  for (let i = 0, k = 0; i < units * 3 && k < units; i++) {
    const u = s.r() * f.W,
      v = 3.5 + s.r() * Math.max(1, reach - 7),
      big = s.kind === 'row' ? 0.8 : 1.1 + s.r() * 0.9;
    if (!clear(u - 2, u + 2, v - 2, v + 2)) continue;
    k++;
    const p = P(f, u, s.low + 0.02, -v);
    o.at('hvac', ...p, f.nx, f.nz, big, [0.7, 0.71, 0.7]);
  }
}
