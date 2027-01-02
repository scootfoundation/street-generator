// Industrial Auckland: warehouses, factories and rows of workshops on their real outlines. One call, industrial(), from
// js/real/city.js, for buildings on land that R.area says is industrial. What stands in the yards is in auckland-yards.js.
import { area } from '../real/geom.js';
import { rod } from '../lightrail.js';
import { addSign } from '../signs.js';
import { works } from '../street/yard-drives.js';
import { H, hex, kit, pick } from './auckland-kit.js';
import { layRoof, roofOver, underRoof, wall } from './auckland-shed-shape.js';

const PANEL = H(['#d9d9d5', '#cfd0cd', '#e4e3de', '#c3c5c3', '#dcd7cb', '#b4b8b9']), // painted concrete
  DARK = H(['#3a3e42', '#4a4f53', '#33373a', '#55595b', '#3c444b']),
  STEEL = H(['#4b5054', '#8b9295', '#a9aeae', '#5f6a70', '#c9cac4', '#6b7068', '#3d4347', '#b9b6a6']), // profiled sheets
  OLDIRON = H(['#a5a79f', '#8c9a90', '#b7ad98', '#9aa6aa', '#8a6f5e', '#c5c0ad', '#6f8078']),
  BLOCKS = H(['#d8d4c8', '#c9c3b4', '#e3e0d6', '#b9bdb9', '#a9b4b8', '#d3c8b0']), // painted blockwork
  BRICKS = H(['#a3806f', '#8f7264', '#b08d79', '#b8998a']), // over bricks that are red already
  NEWROOF = H(['#b9bcbb', '#a9adad', '#c9cac7', '#8d9294', '#b0b4b2']),
  OLDROOF = H(['#9a9c98', '#8a8a84', '#7b4a3e', '#a3a49c', '#6d7773', '#8f6a58', '#b1b0a8']),
  ACCENT = H(['#2f5d7c', '#7c2f2b', '#c07a2c', '#3c6650', '#2b3540', '#5a6b78', '#8c8f8f', '#a6392f']),
  DOOR = H(['#c9cbc9', '#9fa4a5', '#dad9d3', '#6b7276', '#44545f', '#8a938f']),
  TRIM = hex('#2b2e31'),
  FRAME = hex('#3b3f42'),
  PALE = hex('#dcdcd8'),
  GLASS = [0.75, 0.8, 0.84],
  CONCRETE = [0.5, 0.5, 0.48];

const ages = new WeakMap();
/** how old the sheds round here look, 0 (all new estate) to 1: an old area has many small ones */
function age(geo) {
  if (ages.has(geo)) return ages.get(geo);
  const a = geo.bld
      .map(b => Math.abs(area(b.p)))
      .filter(v => v > 180)
      .sort((p, q) => p - q),
    m = a[a.length >> 1] || 1000,
    v = Math.min(1, Math.max(0, (3200 - m) / 2400));
  ages.set(geo, v);
  return v;
}

/** what one building is: its height, roof, walls and what its front does */
function design(A, W, old, lv, h, r) {
  const big = A > 2400,
    small = A < 900,
    q = r();
  let kind = 'slab'; // painted concrete panels
  if (r() < old * 0.75) kind = small ? (q < 0.45 ? 'block' : q < 0.75 ? 'iron' : 'brick') : q < 0.36 ? 'brick' : q < 0.62 ? 'iron' : q < 0.8 ? 'block' : 'slab';
  else if (q < (big ? 0.35 : 0.3)) kind = 'steel';
  const aged = kind === 'brick' || kind === 'iron' || kind === 'block',
    eave = h > 3 ? h : lv > 2 ? lv * 3.5 : aged ? 4.6 + r() * 1.4 + (A > 900) : small ? 5.8 + r() * 1.2 : big ? 8.4 + r() * 2.6 + (A > 7000) * 1.6 : 6.6 + r() * 1.5,
    saw = (kind === 'brick' || kind === 'iron') && A > 1100 && r() < 0.5,
    roof = saw ? 'saw' : 'gable';
  return {
    kind,
    aged,
    eave,
    roof,
    span: saw ? 7.5 : aged ? 17 : 34,
    pitch: aged ? 0.2 : 0.06,
    parapet: kind === 'slab' || kind === 'block' || (kind === 'brick' && r() < 0.7) || (kind === 'steel' && r() < 0.35),
    skin: r() < 0.25 ? 'precast' : 'trim', // bare concrete, or painted
    bond: r() < 0.7 ? 'brick_r' : 'brick',
    sign: Math.floor(r() * 97),
    units: !big && W > 19 && (kind === 'block' ? r() < 0.75 : r() < 0.4),
    office: A > 260,
    wall: pick(r, { slab: PANEL, steel: STEEL, iron: OLDIRON, block: BLOCKS, brick: BRICKS }[kind]),
    dark: pick(r, DARK),
    accent: pick(r, ACCENT),
    door: pick(r, DOOR),
    top: pick(r, aged ? OLDROOF : NEWROOF),
  };
}

/** a face as a kit, with this file's own parts on it */
function parts(o, f, near) {
  const K = kit(o, [f.ox, f.oz], [f.ux, f.uz], [f.nx, f.nz], f.W, 10, 0, !near),
    F = K.F,
    at = (u, v, n) => K.P(F, u, v, n),
    flat = (mat, u0, v0, u1, v1, n, c, turn) =>
      o.quad(mat, at(u0, v0, n), at(u1, v0, n), at(u1, v1, n), at(u0, v1, n), [f.nx, 0, f.nz], turn ? [v0, u0, v0, u1, v1, u1, v1, u0] : [u0, v0, u1, v0, u1, v1, u0, v1], c),
    bar = (u, v, n, su, sv, sn, c) => K.box(F, u, v, n, su, sv, sn, c);
  return { o, f, K, F, at, flat, bar };
}

/** a roller door in its opening: slats run across, guides at the sides, a drum box above */
function roller(g, q, c, r, near) {
  const { u0, u1, v1 } = q,
    up = q.open ? v1 * (0.45 + r() * 0.5) : 0,
    n = -0.22;
  if (up) inside(g, q);
  g.flat('lining', u0, up, u1, v1, n, c);
  if (!near) return;
  g.K.reveal('trim', g.F, u0, 0, u1, v1, 0.24, CONCRETE);
  g.bar((u0 + u1) / 2, up, n + 0.01, u1 - u0 - 0.1, 0.12, 0.05, TRIM);
  for (const u of [u0 + 0.05, u1 - 0.05]) g.bar(u, 0, n, 0.1, v1, 0.1, FRAME);
  for (const u of [u0 - 0.35, u1 + 0.35]) g.bar(u, 0, 0.35, 0.16, 1.05, 0.16, [0.72, 0.5, 0.05]); // posts that guard the jambs
}

/** metres from a wall, straight in, to the wall across from it */
function room({ f, ring }, u) {
  let m = 99;
  const x = f.ox + f.ux * u - f.nx * 0.05,
    z = f.oz + f.uz * u - f.nz * 0.05;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length],
      dx = q[0] - p[0],
      dz = q[1] - p[1],
      k = -f.nx * dz + f.nz * dx;
    if (Math.abs(k) < 1e-6) return;
    const t = ((p[0] - x) * dz - (p[1] - z) * dx) / k,
      s = (-(p[0] - x) * f.nz + (p[1] - z) * f.nx) / k;
    if (t > 0 && s >= 0 && s <= 1) m = Math.min(m, t);
  });
  return m;
}

/** the near end of a dark shed, seen through an open door */
function inside(g, { u0, u1, v1 }) {
  const a = Math.max(0.3, u0 - 1.5),
    b = Math.min(g.f.W - 0.3, u1 + 1.5),
    d = Math.min(9, ...[a, (a + b) / 2, b].map(u => room(g, u) - 0.3)),
    h = v1 + 0.5,
    { o } = g,
    q = (m, A, B, C, D, n, c) => o.quad(m, g.at(...A), g.at(...B), g.at(...C), g.at(...D), n, [0, 0, 6, 0, 6, 5, 0, 5], c),
    f = g.F,
    N = [f.nx, 0, f.nz],
    dim = [0.1, 0.1, 0.1];
  q('plaster', [a, 0, -d], [b, 0, -d], [b, h, -d], [a, h, -d], N, dim);
  q('plaster', [a, 0, -0.25], [a, 0, -d], [a, h, -d], [a, h, -0.25], [f.ux, 0, f.uz], dim);
  q('plaster', [b, 0, -d], [b, 0, -0.25], [b, h, -0.25], [b, h, -d], [-f.ux, 0, -f.uz], dim);
  q('plaster', [a, h, -d], [b, h, -d], [b, h, -0.25], [a, h, -0.25], [0, -1, 0], dim);
  q('conc', [a, 0.02, 0], [b, 0.02, 0], [b, 0.02, -d], [a, 0.02, -d], [0, 1, 0], [0.3, 0.3, 0.29]);
}

/** glass set back in its opening, in bars about `pane` wide. Dark by day, as such glass is from outside. */
function glazed(g, q, { pane = 1.5, rows = 1, c = FRAME, near = true, deep = 0.12 } = {}) {
  const { u0, u1, v0, v1 } = q,
    w = u1 - u0,
    h = v1 - v0,
    n = Math.max(1, Math.round(w / pane));
  g.flat('vglass', u0, v0, u1, v1, -deep, GLASS);
  if (!near) return;
  g.K.reveal('trim', g.F, u0, v0, u1, v1, deep, c);
  for (let i = 0; i <= n; i++) g.bar(u0 + 0.03 + ((w - 0.06) * i) / n, v0, -deep, 0.06, h, 0.07, c);
  for (let i = 0; i <= rows; i++) g.bar(u0 + w / 2, v0 + ((h - 0.06) * i) / rows, -deep, w, 0.06, 0.06, c);
}

/** a steel canopy held out over a door or a dock */
function canopy(g, u0, u1, v, out, c) {
  const m = (u0 + u1) / 2,
    w = u1 - u0;
  g.bar(m, v, 0, w, 0.24, out, c);
  for (const u of [u0 + 0.4, u1 - 0.4]) {
    const a = g.at(u, v + 1.5, 0.03),
      b = g.at(u, v + 0.2, out - 0.3);
    g.tie(a, b);
  }
}

/** openings along the front or a yard side of one wall, left to right; each is { u0, u1, v0, v1, what } */
function openings(f, S, role, r, h) {
  const out = [],
    W = f.W,
    add = (u0, w, v0, v1, what, more) => {
      if (u0 < 0.4 || u0 + w > W - 0.4) return;
      if (out.some(q => q.u0 < u0 + w + 0.3 && q.u1 > u0 - 0.3)) return;
      out.push({ u0, u1: u0 + w, v0, v1, what, ...more });
    };
  if (role === 'units') {
    const n = Math.max(2, Math.round(W / 8.4)),
      w = W / n;
    for (let i = 0; i < n; i++) {
      const flip = i % 2,
        dw = Math.min(4.2, w * 0.48),
        a = i * w + (flip ? w - dw - 0.7 : 0.7),
        b = i * w + (flip ? 0.7 : dw + 1.3);
      add(a, dw, 0, Math.min(4.2, h * 0.68), 'roller', { open: r() < 0.3 });
      add(b, Math.min(2.4, w - dw - 2), 0, 2.5, 'shopfront');
      if (h > 6) out.push({ u0: b, u1: b + Math.min(2.4, w - dw - 2), v0: 3.5, v1: 4.9, what: 'window' });
    }
    return out;
  }
  if (role === 'front') {
    const side = r() < 0.5 ? 0 : 1,
      ow = S.office ? Math.min(W - 1, Math.max(8, Math.min(W * (W < 26 ? 0.95 : 0.55), 26))) : 0,
      a = side ? W - ow - 0.5 : 0.5;
    S.suite = ow ? { u0: a, u1: a + ow } : null;
    if (ow) {
      const two = h > 6.2,
        door = a + (side ? 1.2 : ow - 4.4);
      if (S.aged) {
        for (let u = a + 0.8; u < a + ow - 2; u += 2.9)
          if (u + 2 < door - 0.3 || u > door + 2.2) {
            out.push({ u0: u, u1: u + 2, v0: 0.95, v1: 2.5, what: 'steel' });
            if (two) out.push({ u0: u, u1: u + 2, v0: 4, v1: 5.4, what: 'steel' });
          } else if (two) out.push({ u0: u, u1: u + 2, v0: 4, v1: 5.4, what: 'steel' });
        out.push({ u0: door, u1: door + 1.9, v0: 0, v1: 2.5, what: 'shopfront' });
      } else {
        const g0 = side ? door + 3.6 : a + 0.9,
          g1 = side ? a + ow - 0.9 : door - 0.4;
        if (g1 - g0 > 1.5) out.push({ u0: g0, u1: g1, v0: 0.5, v1: 2.9, what: 'ribbon' });
        out.push({ u0: door, u1: door + 3.2, v0: 0, v1: 2.9, what: 'shopfront' });
        if (two) out.push({ u0: a + 0.9, u1: a + ow - 0.9, v0: 4, v1: 5.7, what: 'ribbon' });
      }
    }
    const from = side ? 1.5 : ow + 2.5,
      to = side ? W - ow - 2.5 : W - 1.5;
    if (to - from > 5) {
      const dw = Math.min(5, h * 0.7),
        n = Math.min(3, Math.floor((to - from) / 9)) || 1;
      for (let i = 0; i < n; i++) add(from + ((to - from) * (i + 0.5)) / n - dw / 2, dw, 0, Math.min(5, h * 0.68), 'roller', { open: r() < 0.25, roofed: !S.aged });
    }
    return out;
  }
  // a side on the yard: doors for trucks, a few small ones
  if (W > 14) {
    const big = h > 7.5,
      dw = big ? 5 : 4.2,
      every = big ? 13 : 16,
      n = Math.min(6, Math.floor(W / every));
    for (let i = 0; i < n; i++) if (r() < 0.75) add((W * (i + 0.5)) / n - dw / 2, dw, 0, Math.min(5.2, h * 0.66), 'roller', { open: r() < 0.3, roofed: big });
    for (let i = 0; i < n + 1; i++) if (r() < 0.5) add((W * i) / (n + 1) + 1.2, 0.95, 0, 2.1, 'door');
    if (S.aged) for (let u = 2; u < W - 4; u += 4.5) add(u, 2.4, h * 0.45, h * 0.45 + 1.3, 'steel');
  }
  return out;
}

/**
 * whether the building at x, z is a shed or the office of one. b: it, as the map gives it. Everything on industrial land is; on a
 * street of yards so is a large low building the map says nothing about, or an office
 */
export function shedAt(R, x, z, b) {
  const kind = R.area.at(x, z);
  if (kind === 'industrial') return true;
  return /suburb|offices/.test(kind) && works(R) && !b.shop && !b.house && b.lv <= 3 && Math.abs(area(b.p)) > 420 && !/school|church|hospital|apartments|residential/.test(b.use || '');
}

/**
 * Draws one industrial building. a: { ring, faces, stand, r, dist, blocked(f), road(f) }: its outline and walls, what sets it on
 * the ground, its own dice, metres to the street, whether another building stands against a wall, and metres from a wall to
 * the road it looks at. Returns what the yard needs to know: { front, doors, h }, or null where it is too small to be a shed.
 */
export function industrial(o, R, b, a) {
  const { ring, faces, r, dist } = a,
    A = Math.abs(area(ring));
  if (A < 45 || ring.length < 3) return null;
  const long = faces.filter(f => f.W > Math.min(6, Math.sqrt(A) * 0.4)),
    front = (long.length ? long : faces).slice().sort((p, q) => a.road(p) - p.W * 0.25 - (a.road(q) - q.W * 0.25))[0],
    S = design(A, front.W, age(R.geo), b.lv, b.h, r),
    near = dist < 130,
    mid = dist < 260,
    h = S.eave,
    roof = roofOver(ring, S.roof, { span: S.span, pitch: S.pitch }),
    lip = h + roof.top + 0.35,
    doors = [];
  a.stand(() => {
    layRoof(o, 'iron', ring, roof, h, S.top);
    if (S.roof === 'saw') teeth(o, ring, roof, h, S, mid);
    if (mid) lights(o, roof, h, S, near);
    for (const f of faces) {
      if (f.W < 0.25) continue;
      const g = parts(o, f, near),
        blocked = a.blocked(f),
        role = blocked ? 'blank' : f === front ? (S.units ? 'units' : 'front') : 'side',
        level = S.parapet && (S.kind !== 'block' || f === front) && (S.kind !== 'brick' || f === front),
        top = level
          ? [
              [0, lip],
              [f.W, lip],
            ]
          : underRoof(f, roof, h),
        holes = mid && !blocked ? openings(f, S, role, r, h) : [];
      g.ring = ring;
      g.tie = (p, q) => rod(o, p, q, 0.025, FRAME);
      cladding(o, f, g, S, top, holes, role, lip, near);
      if (level) backOf(o, f, roof, h, lip, S);
      for (const q of holes) {
        if (q.what === 'roller') {
          roller(g, q, S.door, r, near);
          doors.push({ f, u: (q.u0 + q.u1) / 2, w: q.u1 - q.u0 });
          if (q.roofed && near) canopy(g, q.u0 - 0.9, q.u1 + 0.9, q.v1 + 0.35, 2.6, S.dark);
        } else if (q.what === 'door') {
          g.flat('trim', q.u0, 0, q.u1, q.v1, -0.06, S.dark);
          if (near) g.K.reveal('trim', g.F, q.u0, 0, q.u1, q.v1, 0.06, FRAME);
        } else if (q.what === 'steel') glazed(g, q, { pane: 0.5, rows: 3, c: S.accent, near });
        else if (q.what === 'shopfront') glazed(g, q, { pane: 1.05, rows: 1, near });
        else glazed(g, q, { pane: q.what === 'window' ? 1.2 : 1.6, near });
      }
      if (near) trims(g, f, S, top, holes, role, lip, level);
    }
  });
  return { front, doors, h: lip, plan: S, units: S.units };
}

/** the wall itself: panels, sheets over a concrete base, or brick */
function cladding(o, f, g, S, top, holes, role, lip, near) {
  const uo = g.K.uo,
    n = Math.max(1, Math.round(f.W / 7.2)),
    cuts = Array.from({ length: n - 1 }, (_, i) => ((i + 1) * f.W) / n),
    two = S.wall.map((v, i) => v * 0.55 + S.dark[i] * 0.45);
  if (S.kind === 'slab') {
    const shade = u => (role === 'front' || role === 'side' ? (Math.floor((u / f.W) * n + S.eave * 7) % 4 ? S.wall : two) : S.wall);
    wall(
      o,
      f,
      top,
      [
        { to: lip - 1.5, mat: S.skin, col: shade },
        { mat: S.skin, col: S.parapet ? S.dark : S.wall },
      ],
      holes,
      cuts,
      uo,
    );
    if (near) for (const u of cuts) if (!holes.some(q => q.u0 < u + 0.1 && q.u1 > u - 0.1)) g.flat('trim', u - 0.011, 0, u + 0.011, lip - 1.5, 0.004, TRIM); // joints
  } else if (S.kind === 'steel' || S.kind === 'iron')
    wall(
      o,
      f,
      top,
      [
        { to: S.kind === 'steel' ? 1.8 : 0.5, mat: 'precast', col: S.kind === 'steel' ? [0.62, 0.62, 0.6] : CONCRETE },
        { mat: S.kind === 'steel' ? 'lining' : 'iron', col: S.wall, turn: S.kind === 'steel' },
      ],
      holes,
      [],
      uo,
    );
  else if (S.kind === 'brick') wall(o, f, top, [{ mat: S.bond, col: S.wall }], holes, [], uo);
  else wall(o, f, top, [{ to: 1.1, mat: 'brick_painted', col: two }, { mat: 'brick_painted', col: S.wall }], holes, [], uo);
}

/** the roof side of a wall that stands above the roof, and the flashing along its top */
function backOf(o, f, roof, h, lip, S) {
  const t = 0.2,
    at = (u, v, n) => [f.ox + f.ux * u - f.nx * n, v, f.oz + f.uz * u - f.nz * n];
  o.quad('precast', at(f.W, h - 0.1, t), at(0, h - 0.1, t), at(0, lip, t), at(f.W, lip, t), [-f.nx, 0, -f.nz], [0, 0, f.W, 0, f.W, lip - h, 0, lip - h], S.wall);
  o.quad('trim', at(0, lip, -0.03), at(f.W, lip, -0.03), at(f.W, lip, t), at(0, lip, t), [0, 1, 0], [0, 0, f.W, 0, f.W, t, 0, t], S.dark);
}

/** glazed faces of a saw-tooth roof */
function teeth(o, ring, roof, h, S, mid) {
  for (const s of roof.strips) {
    const c = roof.chords(s[1] - 0.02);
    for (let i = 1; i < c.length; i += 2) {
      const a = roof.point(s[1], c[i - 1]),
        b = roof.point(s[1], c[i]),
        y0 = h,
        y1 = h + s[3],
        l = c[i] - c[i - 1],
        n = [roof.ax[0], 0, roof.ax[1]],
        on = (p, y, e) => [p[0] + n[0] * e, y, p[1] + n[2] * e],
        q = (m, v0, v1, e, col) => o.quad(m, on(b, v0, e), on(a, v0, e), on(a, v1, e), on(b, v1, e), n, [0, v0, l, v0, l, v1, 0, v1], col);
      if (l < 1) continue;
      q('trim', y0, y1, 0, S.wall);
      if (mid) q('vglass', y0 + 0.5, y1 - 0.25, 0.03, [0.9, 0.95, 1]);
    }
  }
}

/** clear sheets let into the roof, a line of vents along each ridge */
function lights(o, roof, h, S, near) {
  if (S.roof === 'saw') return;
  for (const s of roof.strips) {
    const m = (s[0] + s[1]) / 2,
      c = roof.chords(m),
      k = (s[3] - s[2]) / (s[1] - s[0]),
      l = Math.hypot(1, k),
      n = [(-k * roof.ax[0]) / l, 1 / l, (-k * roof.ax[1]) / l];
    for (let i = 1; i < c.length; i += 2)
      for (let u = c[i - 1] + 5; u < c[i] - 4; u += S.aged ? 7 : 9.5) {
        const a = s[0] + (s[1] - s[0]) * 0.2,
          b = s[0] + (s[1] - s[0]) * 0.8,
          at = (v, w) => {
            const p = roof.point(v, w);
            return [p[0], h + roof.high(s, v) + 0.03, p[1]];
          };
        if (![a, b].every(v => roof.chords(v).some((_, j, q) => j % 2 && q[j - 1] < u - 0.5 && q[j] > u + 1.4))) continue;
        o.quad('iron', at(a, u), at(a, u + 0.9), at(b, u + 0.9), at(b, u), n, [u, a, u + 0.9, a, u + 0.9, b, u, b], [0.82, 0.85, 0.82]);
      }
  }
}

/** a name on a wall, w wide */
function board(g, u, v, w, i) {
  const { f } = g;
  addSign(g.o, 'ind', 'long', i, g.at(u, v, 0.09), [f.ux, 0, f.uz], [f.nx, 0, f.nz], w, w / 7.1, 0.08);
}

/** gutters, downpipes, flashings, canopies and the frame round the offices */
function trims(g, f, S, top, holes, role, lip, level) {
  const free = u => !holes.some(q => q.u0 < u + 0.35 && q.u1 > u - 0.35);
  if (!level)
    for (let i = 1; i < top.length; i++) {
      const [p, q] = [top[i - 1], top[i]],
        w = q[0] - p[0];
      if (w < 0.2) continue;
      if (Math.abs(q[1] - p[1]) < 0.03) {
        g.bar(p[0] + w / 2, p[1] - 0.12, 0, w, 0.16, 0.17, S.dark); // gutter
        for (let u = 0.3; u < f.W; u += Math.max(8, f.W / Math.ceil(f.W / 13) - 0.3)) if (free(u)) g.bar(u, 0, 0.02, 0.1, p[1] - 0.1, 0.1, S.wall.map(v => v * 0.8));
      } else {
        const N = [f.nx, 0, f.nz],
          at = g.at;
        g.o.quad('trim', at(p[0], p[1] - 0.22, 0.04), at(q[0], q[1] - 0.22, 0.04), at(q[0], q[1] + 0.05, 0.04), at(p[0], p[1] + 0.05, 0.04), N, [0, 0, w, 0, w, 0.27, 0, 0.27], S.dark);
      }
    }
  else for (let u = 0.25; u < f.W; u += 14) if (role === 'side' && free(u)) g.bar(u, 0, 0.02, 0.12, lip - 1.6, 0.12, S.wall.map(v => v * 0.85));
  if (role === 'units') {
    const n = Math.max(2, Math.round(f.W / 8.4));
    for (let i = 0; i < n; i++) board(g, ((i + 0.5) * f.W) / n, Math.min(4.2, S.eave * 0.68) + 0.8, Math.min(5.4, f.W / n - 1.4), S.sign + i * 5);
  }
  const s = role === 'front' && S.suite;
  if (s && f.W > 15 && S.eave > 6.2) board(g, (s.u0 + s.u1) / 2, Math.min(7.5, lip - 1), Math.min(7, (s.u1 - s.u0) * 0.6), S.sign);
  if (!s || S.aged) return s && canopy(g, s.u0 + 0.3, s.u0 + Math.min(9, s.u1 - s.u0), 2.75, 1.4, S.dark);
  // offices: a dark frame stands forward round the glass, with the entry under a canopy
  const w = s.u1 - s.u0,
    top2 = S.eave > 6.2 ? 6.3 : 3.4,
    m = (s.u0 + s.u1) / 2,
    door = holes.find(q => q.what === 'shopfront');
  g.bar(m, top2, 0, w, 0.55, 0.55, S.dark);
  for (const u of [s.u0 + 0.2, s.u1 - 0.2]) g.bar(u, 0, 0, 0.4, top2, 0.55, S.dark);
  if (S.eave > 6.2) g.bar(m, 3.15, 0, w - 0.8, 0.6, 0.12, S.accent);
  if (door) g.bar((door.u0 + door.u1) / 2, 3, 0, door.u1 - door.u0 + 1.2, 0.2, 2.2, S.dark);
}

/** the kinds of shed there are, for the list of what suits where */
export const SHEDS = { slab: 1, steel: 1, iron: 1, block: 1, brick: 1 };
