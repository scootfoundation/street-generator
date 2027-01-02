// One Auckland house on the outline the map gives: walls, roof, windows, and what its street side has. What each kind is like is in
// styles.js. A house is cut into a few rectangles that share one direction, each with its own roof. No renderer in here.
import { kit, pick, BRICK } from '../auckland-kit.js';
import { brick, seeded } from '../../matter.js';
import { SIGN } from '../auckland-kit.js';

const CONCRETE = [0.42, 0.41, 0.38],
  DIRT = [0.3, 0.29, 0.27];
const weighted = (r, list) => {
  let u = r() * list.reduce((a, l) => a + l[1], 0);
  for (const [k, p] of list) if ((u -= p) < 0) return k;
  return list[0][0];
};

/** everything chosen about a house, from where it stands: the same every time, whoever asks first */
export function choose(b, style) {
  const r = seeded(b.x, b.z),
    wall = weighted(r, style.walls),
    tiled = r() < style.tiled,
    trim = pick(r, style.trims);
  return {
    style,
    wall,
    colour: pick(r, style.colours),
    second: pick(r, style.colours),
    brick: brick({ r, tone: pick(r, BRICK), scan: r() < 0.6 ? 'brick' : 'brick_r', light: 0.9 + r() * 0.5 }),
    roof: tiled ? 'pantile' : 'iron',
    tint: pick(r, tiled ? style.roofs.slice(0, 6) : style.roofs).map(v => v * (0.85 + r() * 0.3)),
    trim,
    door: pick(r, SIGN).map(v => v * 0.6),
    garage: r() < style.garage,
    chimney: r() < style.chimney,
    flip: r() < 0.5,
    fence: weighted(r, style.fence),
    lv: b.known ? Math.min(3, Math.max(1, b.lv)) : b.area > 62 && r() < style.two ? 2 : 1, // the map seldom says
  };
}

/**
 * The rectangles of a house as seen from the street: { u, v, w, d } with u along its front from the middle, v back from it.
 * to: [x, z] of the street side
 */
export function facing(b, to) {
  const ways = [[b.c, b.s], [-b.c, -b.s], [-b.s, b.c], [b.s, -b.c]];
  const at = [to[0] - b.x, to[1] - b.z],
    N = ways.sort((p, q) => q[0] * at[0] + q[1] * at[1] - p[0] * at[0] - p[1] * at[1])[0],
    U = [N[1], -N[0]],
    dot = (p, q) => p[0] * q[0] + p[1] * q[1],
    along = [b.c, b.s],
    across = [-b.s, b.c],
    turned = Math.abs(dot(U, along)) < 0.5;
  return {
    U,
    N,
    parts: b.parts.map(([p, q, w, d]) => {
      const c = [along[0] * p + across[0] * q, along[1] * p + across[1] * q];
      return { u: dot(c, U), v: -dot(c, N), w: turned ? d : w, d: turned ? w : d };
    }),
  };
}

/** the garage doors in a wall l long, from its left end: one wide one, or one for each of a row of units */
function doorsIn(l, q) {
  const n = q.style.row && l > 14 ? Math.min(3, Math.floor(l / 9)) : 1,
    w = l > 8.5 && n === 1 ? 4.8 : 2.5;
  if (l < w + 1.6) return [];
  return Array.from({ length: n }, (_, i) => ({ u: n > 1 ? ((i + 0.72) / n) * l : q.flip ? l - w / 2 - 0.5 : w / 2 + 0.5, w }));
}
/** the part of a house nearest its street */
const nearest = parts => parts.reduce((m, p) => (p.v - p.d / 2 < m.v - m.d / 2 - 0.3 && p.w > 3 ? p : m), parts[0]);
/** where the front door and the garage doors of a house are, in the world: { door: [x, z], garages: [{ at: [x, z], w }] } */
export function doors(b, q, to) {
  const { U, N, parts } = facing(b, to),
    p = nearest(parts),
    at = u => [b.x + U[0] * (p.u - p.w / 2 + u) - N[0] * (p.v - p.d / 2), b.z + U[1] * (p.u - p.w / 2 + u) - N[1] * (p.v - p.d / 2)];
  return { door: at(doorAt(p.w, q, q.garage)), garages: q.garage ? doorsIn(p.w, q).map(g => ({ at: at(g.u), w: g.w })) : [] };
}

/** o: the scene. b: a building from the record (around/record.js). q: what choose() said. to: where its street is. far: plainer */
export function house(o, b, q, to, far) {
  const { U, N, parts } = facing(b, to),
    S = q.style,
    floor = S.floor,
    top = floor + S.storey * q.lv,
    r = seeded(b.z, b.x),
    corner = (p, i, k) => [b.x + U[0] * (p.u + (i * p.w) / 2) - N[0] * (p.v + (k * p.d) / 2), b.z + U[1] * (p.u + (i * p.w) / 2) - N[1] * (p.v + (k * p.d) / 2)],
    hs = o.G ? parts.flatMap(p => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => o.G.H(...corner(p, i, k)))) : [0],
    base = o.G ? (hs[0] + hs[1]) / 2 * 0.6 + (hs.reduce((a, h) => a + h, 0) / hs.length) * 0.4 : 0,
    low = Math.min(...hs) - base - 0.3,
    first = nearest(parts),
    main = parts.reduce((m, p) => (p.w * p.d > m.w * m.d ? p : m), parts[0]);
  const pitch = Math.tan((S.pitch * Math.PI) / 180);
  const draw = () =>
    parts.forEach((p, i) => {
      const O = corner(p, -1, -1),
        K = kit(o, O, U, N, p.w, p.d, 0, 1),
        top1 = top - i * 0.02,
        hidden = (u, v) => parts.some((m, j) => j !== i && Math.abs(u - m.u) < m.w / 2 - 0.02 && Math.abs(v - m.v) < m.d / 2 - 0.02),
        u0 = p.u - p.w / 2,
        v0 = p.v - p.d / 2;
      const faces = [
        { f: K.F, l: p.w, at: (t, n) => [u0 + t, v0 - n], n: 'front' },
        { f: K.R, l: p.d, at: (t, n) => [u0 + p.w + n, v0 + t], n: 'side' },
        { f: K.L, l: p.d, at: (t, n) => [u0 - n, v0 + p.d - t], n: 'side' },
        { f: K.B, l: p.w, at: (t, n) => [u0 + p.w - t, v0 + p.d + n], n: 'back' },
      ];
      for (const F of faces) {
        if (hidden(...F.at(0.1, 0.05)) && hidden(...F.at(F.l / 2, 0.05)) && hidden(...F.at(F.l - 0.1, 0.05))) continue;
        walls(K, F, q, low, top1, b);
        openings(K, F, { q, r, hidden, first: p === first, top: top1, far, garage: q.garage && p === first && F.n === 'front' });
      }
      roof(o, K, p, { q, top: top1, pitch, far, main: p === main, form: formOf(q, p, p === first) });
      if (p === first) frontOf(K, p, q, r, top1, far);
      if (p === main && q.chimney) stack(o, K, p, q, top1, pitch);
    });
  o.G ? o.fixed(base, draw) : draw();
}

function formOf(q, p, first) {
  const S = q.style;
  if (S.roof === 'front') return first ? 'front' : 'hip';
  if (S.roof === 'gable') return p.w >= p.d ? 'along' : 'front';
  if (S.storey > 3.2 && !first) return 'hip';
  return S.roof;
}

/** one wall, from under the ground to the eaves. What it stands on shows below the floor */
function walls(K, { f, l }, q, low, top, b) {
  const S = q.style,
    old = S.floor > 0.4,
    skirt = old ? S.floor - 0.12 : 0.02;
  K.quad('plaster', f, 0, low, l, skirt, old ? -0.05 : 0, old && q.wall !== 'brick' ? DIRT : CONCRETE);
  const boards = c => K.quad('weather', f, 0, skirt, l, top, 0, c);
  if (q.wall === 'brick') K.quad(q.brick.m, f, 0, skirt, l, top, 0, q.brick.c);
  else if (q.wall === 'plaster') K.quad('plaster', f, 0, skirt, l, top, 0, q.colour);
  else if (q.wall === 'two' && q.lv > 1) {
    const m = S.floor + S.storey - 0.15;
    K.quad(q.brick.m, f, 0, skirt, l, m, 0, q.brick.c);
    K.quad('weather', f, 0, m, l, top, 0.04, q.second);
    K.inst('box', f, l / 2, m - 0.06, 0, l + 0.08, 0.1, 0.07, q.trim);
  } else if (q.wall === 'panel') upright(K, f, l, skirt, top, q.colour);
  else boards(q.wall === 'two' ? q.second : q.colour);
  if (/boards|two/.test(q.wall) && S.trims.length < 3 && old)
    for (const u of [0.05, l - 0.05]) K.inst('box', f, u, skirt, 0, 0.1, top - skirt, 0.03, q.trim);
}
/** grooved boards running up the wall */
function upright(K, f, l, y0, y1, c) {
  const o = K.o,
    p = (u, v) => K.P(f, u, v, 0);
  o.quad('lining', p(0, y0), p(l, y0), p(l, y1), p(0, y1), [f.nx, 0, f.nz], [y0, 0, y0, l, y1, l, y1, 0], c);
}

/** windows and doors of one wall */
function openings(K, F, { q, r, hidden, first, top, far, garage }) {
  const S = q.style,
    { f, l } = F,
    front = F.n === 'front',
    seen = (u, m = 0.4) => !hidden(...F.at(u - m, 0.25)) && !hidden(...F.at(u + m, 0.25)) && u - m > 0.15 && u + m < l - 0.15;
  const taken = []; // stretches of the ground floor used by doors
  if (garage)
    for (const { u, w } of doorsIn(l, q)) {
      if (!seen(u, w / 2)) continue;
      K.inst('garagedoor', f, u, S.floor - 0.12, 0, w, 2.15, 1, q.trim[0] < 0.2 ? q.trim.map(v => v + 0.03) : [0.7, 0.69, 0.66]);
      taken.push([u - w / 2 - 0.3, u + w / 2 + 0.3]);
    }
  if (front && first) {
    const u = doorAt(l, q, garage);
    if (seen(u, 0.55) && !taken.some(t => u > t[0] - 0.5 && u < t[1] + 0.5)) {
      K.inst('door', f, u, S.floor, 0, 0.92, 0.9, 1, q.door);
      taken.push([u - 0.75, u + 0.75]);
    }
  }
  const n = Math.floor((l - 0.6) / S.every) || (l > 1.9 ? 1 : 0);
  for (let s = 0; s < q.lv; s++)
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * l,
        x = r(),
        small = !front && x < 0.3,
        big = front && !s && S.window === 'alu' && x > 0.55,
        w = Math.min(small ? S.w * 0.5 : big ? S.w * 1.25 : S.w, l / n - 0.5),
        h = small ? S.h * 0.6 : big ? S.h + 0.5 : S.h,
        v = S.floor + s * S.storey + (small ? S.sill + S.h * 0.4 : big ? S.sill - 0.5 : S.sill);
      if (w < 0.45 || v + h > top - 0.08 || !seen(u, w / 2) || (!front && x > 0.86)) continue;
      if (!s && taken.some(t => u + w / 2 > t[0] && u - w / 2 < t[1])) continue;
      window(K, f, u, v, w, h, q, r, far);
    }
}
const doorAt = (l, q, garage) => (garage && l > 7.5 ? (q.flip ? Math.max(1.3, l - 7) : Math.min(l - 1.3, l > 8.5 ? 6.9 : 4.4)) : q.style.front === 'verandah' || q.style.front === 'bay' ? (q.flip ? l * 0.42 : l * 0.58) : l * (q.flip ? 0.36 : 0.64));

function window(K, f, u, v, w, h, q, r, far) {
  const S = q.style,
    // finished pictures put a shallow room behind each pane. These walls have no holes, so it is pressed flat in front of them
    glass = (x, a, y = 0, b = h) => K.inst('glass', f, x, v + y, 0.06, a, b, 0.06, [1, 1, 1], (r() * 16) | 0);
  if (S.window === 'sash') {
    const pair = w > 0.9 && r() < 0.4 ? [-0.52, 0.52] : [0];
    for (const e of pair) {
      K.inst('win', f, u + e, v, 0.03, w, h, 1, q.trim);
      glass(u + e, w - 0.06);
    }
    if (!far)
      for (const [y, t] of [[-0.12, 0.13], [h, 0.15]]) K.inst('box', f, u, v + y, 0, w + 0.3 + (pair.length > 1 ? 1.04 : 0), t, 0.1, q.trim);
    return;
  }
  const kind = S.window === 'bars' ? 'barswin' : S.window === 'case' ? 'casement' : w > 1.1 ? 'aluwin' : 'aluwin1';
  K.inst(kind, f, u, v, 0.03, w, h, 1, q.trim);
  glass(u, w - 0.08, 0.02, h - 0.04);
  if (S.window === 'case' && !far) K.inst('leadlight', f, u, v + h * 0.7, 0.07, w - 0.1, h * 0.27, 1, [1, 1, 1], (b4(f) * 4) | 0);
  if (!far) K.inst('box', f, u, v - 0.07, 0, w + 0.14, 0.07, 0.09, q.wall === 'brick' ? q.brick.c.map(c => c * 1.5) : q.trim);
}
const b4 = f => Math.abs(Math.sin(f.ox * 3.1 + f.oz)) % 1;

/** form: hip, along (ridge along the front), front (gable to the street) */
function roof(o, K, { w, d }, { q, top, pitch, far, form }) {
  const S = q.style,
    e = S.over,
    c = q.tint,
    m = q.roof,
    y0 = top - e * pitch,
    under = q.trim[0] > 0.3 ? q.trim : [0.5, 0.5, 0.48];
  const ridge = (a, b) => m === 'pantile' && !far && cap(K, a, b, c);
  // the underside of the eaves
  const P = (a, b, y) => {
    const p = K.at(a, b);
    return [p[0], y, p[1]];
  };
  if (!far) o.quad('lining', P(-e, -e, y0 + 0.01), P(-e, d + e, y0 + 0.01), P(w + e, d + e, y0 + 0.01), P(w + e, -e, y0 + 0.01), [0, -1, 0], [0, 0, 0, d, w, d, w, 0], under);
  const gutter = (f, l) => K.inst('box', f, l / 2, y0 - 0.07, e - 0.02, l + 2 * e, 0.13, 0.1, q.trim);
  if (form === 'hip') {
    const long = w >= d,
      half = Math.min(w, d) / 2,
      h = top + half * pitch,
      a = long ? [half, d / 2] : [w / 2, half],
      b = long ? [w - half, d / 2] : [w / 2, d - half],
      A = [-e, -e, y0],
      B = [w + e, -e, y0],
      C = [w + e, d + e, y0],
      D = [-e, d + e, y0],
      I = [...a, h],
      J = [...b, h];
    if (long) {
      K.slope(m, [A, B, J, I], c);
      K.slope(m, [C, D, I, J], c);
      K.slope(m, [B, C, J], c);
      K.slope(m, [D, A, I], c);
    } else {
      K.slope(m, [B, C, J, I], c);
      K.slope(m, [D, A, I, J], c);
      K.slope(m, [A, B, I], c);
      K.slope(m, [C, D, J], c);
    }
    if (Math.abs(w - d) > 0.5) ridge(I, J);
    for (const [p, t] of [[A, I], [B, long ? J : I], [C, J], [D, long ? I : J]]) ridge(p, t);
    for (const [f, l] of [[K.F, w], [K.R, d], [K.L, d], [K.B, w]]) gutter(f, l);
    return;
  }
  const along = form === 'along',
    span = along ? d : w,
    h = top + (span / 2) * pitch,
    over = Math.max(0.12, e * 0.7), // past the gable
    sides = along ? [[K.R, d], [K.L, d]] : [[K.F, w], [K.B, w]];
  if (along) {
    K.slope(m, [[-over, -e, y0], [w + over, -e, y0], [w + over, d / 2, h], [-over, d / 2, h]], c);
    K.slope(m, [[w + over, d + e, y0], [-over, d + e, y0], [-over, d / 2, h], [w + over, d / 2, h]], c);
    ridge([-over, d / 2, h], [w + over, d / 2, h]);
    gutter(K.F, w);
    gutter(K.B, w);
  } else {
    K.slope(m, [[w + e, -over, y0], [w + e, d + over, y0], [w / 2, d + over, h], [w / 2, -over, h]], c);
    K.slope(m, [[-e, d + over, y0], [-e, -over, y0], [w / 2, -over, h], [w / 2, d + over, h]], c);
    ridge([w / 2, -over, h], [w / 2, d + over, h]);
    gutter(K.R, d);
    gutter(K.L, d);
  }
  const [wall, tone] = q.wall === 'brick' ? [q.brick.m, q.brick.c] : q.wall === 'plaster' ? ['plaster', q.colour] : q.wall === 'panel' ? ['lining', q.colour] : ['weather', q.wall === 'two' ? q.second : q.colour];
  for (const [f, l] of sides) {
    const g = o.m(wall),
      j = g.p.length / 3;
    for (const [u, y] of [[0, top], [l, top], [l / 2, h]]) {
      g.p.push(...K.P(f, u, y, 0));
      g.n.push(f.nx, 0, f.nz);
      g.uv.push(...(wall === 'lining' ? [y, u] : [u, y]));
      g.c.push(...tone);
    }
    g.i.push(j, j + 1, j + 2);
    barge(K, f, l, e, y0, h, over, q.trim);
  }
}
/** the boards along the sloping edge of a gable */
function barge(K, f, l, e, y0, h, over, c) {
  const o = K.o;
  for (const s of [-1, 1]) {
    const p = (t, y, n) => K.P(f, l / 2 + s * (l / 2 + e) * (1 - t), y0 + (h - y0) * t + y, n),
      a = p(0, -0.17, over),
      b = p(1, -0.17, over),
      d = p(1, 0.03, over),
      g = p(0, 0.03, over);
    o.quad('trim', ...(s > 0 ? [b, a, g, d] : [a, b, d, g]), [f.nx, 0, f.nz], [0, 0, l, 0, l, 0.2, 0, 0.2], c);
  }
}
/** half-round tiles along a ridge or a hip, from one [a, b, height] to another */
function cap(K, p, q, c) {
  const A = K.at(p[0], p[1]),
    B = K.at(q[0], q[1]),
    l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1,
    nx = (-(B[1] - A[1]) / l) * 0.13,
    nz = ((B[0] - A[0]) / l) * 0.13,
    o = K.o;
  for (const s of [1, -1]) {
    const e = [A[0] + nx * s, p[2] - 0.02, A[1] + nz * s],
      f = [B[0] + nx * s, q[2] - 0.02, B[1] + nz * s],
      g = [B[0], q[2] + 0.075, B[1]],
      h = [A[0], p[2] + 0.075, A[1]];
    o.quad('pantile', ...(s > 0 ? [f, e, h, g] : [e, f, g, h]), [nx * s * 5, 0.75, nz * s * 5], [0, 0, l, 0, l, 0.15, 0, 0.15], c.map(v => v * 0.92));
  }
}

function stack(o, K, { w, d }, q, top, pitch) {
  const a = w * (q.flip ? 0.34 : 0.66),
    b = d * 0.5,
    h = top + (Math.min(w, d) / 2) * pitch + 0.75,
    c = q.wall === 'brick' ? q.brick : { m: 'brick_r', c: BRICK[1] },
    [x, y] = [0.38, 0.28];
  const at = (i, k, v) => {
    const p = K.at(a + i * x, b + k * y);
    return [p[0], v, p[1]];
  };
  for (const [i, k, j, m, f, l] of [[-1, -1, 1, -1, K.F, 2 * x], [1, -1, 1, 1, K.R, 2 * y], [1, 1, -1, 1, K.B, 2 * x], [-1, 1, -1, -1, K.L, 2 * y]])
    o.quad(c.m, at(i, k, top), at(j, m, top), at(j, m, h), at(i, k, h), [f.nx, 0, f.nz], [0, top, l, top, l, h, 0, h], c.c);
  K.inst('box', K.F, a, h, -b - y - 0.05, 2 * x + 0.1, 0.1, 2 * y + 0.1, c.c.map(v => v * 1.3));
  K.inst('box', K.F, a, h + 0.1, -b - 0.1, 0.22, 0.3, 0.22, [0.4, 0.17, 0.1]);
}

/** the street side: a verandah, a bay, steps, a porch */
function frontOf(K, { w, d }, q, r, top, far) {
  const S = q.style,
    f = K.F,
    u = doorAt(w, q, q.garage),
    bar = (x, y, n, a, b, c, col = q.trim) => K.inst('box', f, x, y, n, a, b, c, col);
  const steps = (x, out, wide = 1.3) => {
    for (let y = S.floor - 0.17, n = out; y > 0.02; y -= 0.17, n += 0.3) bar(x, 0, n, wide, y, 0.3, CONCRETE);
  };
  if (S.front === 'verandah') {
    const deep = 1.7,
      e = 2.75,
      [a, b] = q.flip ? [0, w * 0.56] : [w * 0.44, w],
      m = (a + b) / 2;
    bar(m, S.floor - 0.14, 0, b - a, 0.14, deep, [0.36, 0.33, 0.29]);
    bar(m, 0, deep - 0.06, b - a, S.floor - 0.14, 0.05, DIRT);
    K.slope('iron', [[a, 0.02, S.floor + e + 0.45], [b, 0.02, S.floor + e + 0.45], [b, -deep - 0.15, S.floor + e - 0.25], [a, -deep - 0.15, S.floor + e - 0.25]], q.tint);
    const n = Math.max(2, Math.round((b - a) / 2.1));
    for (let i = 0; i <= n; i++) bar(a + 0.06 + ((b - a - 0.12) * i) / n, S.floor, deep - 0.14, 0.1, e - 0.3, 0.1);
    bar(m, S.floor + e - 0.42, deep - 0.12, b - a, 0.2, 0.05);
    if (!far)
      for (let i = 0; i < n; i++) {
        const s = a + 0.06 + ((b - a - 0.12) * (i + 0.5)) / n;
        if (Math.abs(s - u) < (b - a) / n / 2 + 0.1) continue;
        bar(s, S.floor + 0.85, deep - 0.12, (b - a) / n, 0.06, 0.07);
        K.inst('balusters', f, s, S.floor + 0.08, deep - 0.11, (b - a) / n - 0.1, 0.78, 1, q.trim);
      }
    steps(u, deep, 1.5);
  } else if (S.front === 'bay') {
    const x = q.flip ? w * 0.74 : w * 0.26,
      bw = Math.min(3, w * 0.38);
    bar(x, S.floor + 0.15, 0, bw, 2.1, 0.55, q.colour);
    bar(x, S.floor + 2.25, 0, bw + 0.3, 0.1, 0.75);
    window(K, { ...f, ox: f.ox + f.nx * 0.55, oz: f.oz + f.nz * 0.55 }, x, S.floor + 0.8, bw - 0.3, 1.35, q, r, far);
    bar(u, S.floor - 0.12, 0, 1.9, 0.12, 1.3, CONCRETE);
    bar(u, S.floor + 2.35, 0, 2.2, 0.12, 1.5);
    for (const e of [-0.95, 0.95]) bar(u + e, S.floor, 1.15, 0.22, 2.35, 0.22);
    steps(u, 1.3);
  } else if (S.front === 'hood') {
    bar(u, S.floor + 2.2, 0, 1.7, 0.08, 0.9);
    bar(u, S.floor - 0.1, 0, 1.4, 0.1, 0.9, CONCRETE);
    steps(u, 0.9, 1.2);
  } else if (S.front === 'steps') {
    bar(u, 0, 0, 1.7, S.floor - 0.02, 1.1, CONCRETE);
    steps(u, 1.1, 1.1);
    if (!far) {
      for (const e of [-0.8, 0.8]) for (const n of [0.05, 1.0]) bar(u + e, S.floor, n, 0.035, 0.9, 0.035, [0.07, 0.07, 0.075]);
      for (const e of [-0.8, 0.8]) bar(u + e, S.floor + 0.88, 0.05, 0.04, 0.04, 1, [0.07, 0.07, 0.075]);
    }
  } else if (S.front === 'portico') {
    const y = S.floor + 2.35;
    bar(u, S.floor - 0.1, 0, 1.9, 0.1, 1.4, CONCRETE);
    bar(u, y, 0, 2.1, 0.22, 1.5);
    for (const e of [-0.85, 0.85]) K.inst('box', f, u + e, 0.05, 1.1, 0.3, y - 0.05, 0.3, q.wall === 'plaster' ? q.colour : q.second);
  }
}

/** a garage or shed of its own, its door to the street */
export function outhouse(o, b, q, to) {
  const { U, N, parts } = facing(b, to),
    p = parts[0],
    O = [b.x - (U[0] * p.w) / 2 + (N[0] * p.d) / 2, b.z - (U[1] * p.w) / 2 + (N[1] * p.d) / 2],
    K = kit(o, O, U, N, p.w, p.d, 0, 1),
    top = 2.35,
    c = q ? q.colour : [0.6, 0.6, 0.56],
    fn = () => {
      for (const [f, l] of [[K.F, p.w], [K.R, p.d], [K.L, p.d], [K.B, p.w]]) K.quad(q?.wall === 'brick' ? q.brick.m : 'weather', f, 0, -0.5, l, top, 0, q?.wall === 'brick' ? q.brick.c : c);
      const w = Math.min(p.w - 0.5, p.w > 5.2 ? 4.8 : 2.5);
      if (b.area > 13 && w > 1.9) K.inst('garagedoor', K.F, p.w / 2, 0.02, 0, w, 2.05, 1, [0.62, 0.61, 0.57]);
      roof(o, K, p, { q: { ...(q || {}), wall: q?.wall === 'brick' ? 'brick' : 'boards', colour: c, brick: q?.brick, style: { over: 0.2 }, tint: q?.tint || [0.4, 0.42, 0.42], roof: q?.roof || 'iron', trim: [0.7, 0.7, 0.67] }, top, pitch: 0.28, far: true, form: p.w > p.d ? 'along' : 'front' });
    };
  o.G ? o.fixed(o.G.H(b.x, b.z), fn) : fn();
}
