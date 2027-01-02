// A what-if: Dominion Road built up to the density of New York's avenues. The street, its light rail, the older shops and
// the real pattern of side streets stay. Newer shops, yards and car parks become shops with homes above, older shops get
// homes set back behind their parapets, and the blocks around fill up to the footpath with five to twenty storeys.
// Nothing here is a real proposal. Only a street with st.dense uses it. No renderer.
import { building } from '../buildings.js';
import { neighbourhood } from '../around/around.js';
import { inside } from '../real/geom.js';
import { armOf } from '../model.js';
import { H, pick } from './auckland-kit.js';

const BRICKS = H(['#8e4f3d', '#7a4436', '#a2664c', '#b98a68', '#5f4038', '#93705c', '#c2a888']),
  PALE = H(['#e6e0d2', '#d8d2c4', '#cfd2cd', '#ece8de', '#c8bda6', '#b9c0bd']),
  DEEP = H(['#3f474b', '#5a6462', '#2f3a3a', '#6d5a4c', '#4a5a52']),
  GLASS = H(['#2c3338', '#4d5558', '#8a6f55', '#3c4a46']);
/** building patterns from New York, with what belongs only there left off: fire escapes, window air conditioners, water tanks */
const KINDS = [
  ['corner', 0.3, { cor: 0.8 }],
  ['apart', 0.26, { cor: 0.7 }],
  ['post', 0.22, { balc: 1, win: [2.3, 1.75], fh: 3.05 }],
  ['loft', 0.15, { cor: 0.7, fh: 3.5, win: [1.5, 2.3] }],
  ['modern', 0.07, { cols: GLASS }],
];
const OFF = { esc: 0, ac: 0, tower: 0 };
/** a pattern and its colour. last: the one next door, so that no two neighbours match */
const kind = (r, last) => {
  let x = r(),
    hit = KINDS[0];
  for (const q of KINDS) if ((hit = q) && (x -= q[1]) < 0) break;
  if (hit[0] === 'modern' && last?.k === 'modern') hit = KINDS[1];
  const t = r(),
    group = t < 0.56 ? BRICKS : t < 0.92 ? PALE : DEEP,
    other = group === BRICKS ? PALE : BRICKS,
    cols = group.includes(last?.tone) && r() < 0.6 ? other : group;
  let c = pick(r, cols);
  if (c === last?.tone) c = cols[(cols.indexOf(c) + 1) % cols.length];
  return { k: hit[0], tone: c, set: { ...OFF, cols: [c], ...hit[2], mat: cols === BRICKS ? 'brick' : hit[0] === 'modern' ? 'metal' : r() < 0.5 ? 'brick' : 'plaster' } };
};

/**
 * storeys on a plot. O: its front left corner. U, N: along its front, and out to the street. w, d: size. k: how far its sides
 * lean along the street for each metre back. on: the height they start at. open: which sides face a street. side: inset there
 */
function storeys(o, { O, U, N, w, d, k = 0, q, on, L, R, party = [1, 1], far, rnd, y }) {
  const D = [-N[0] + U[0] * k, -N[1] + U[1] * k],
    at = (a, b) => [O[0] + U[0] * a + D[0] * b, O[1] + U[1] * a + D[1] * b],
    C = [at(0, 0), at(w, 0), at(w, d), at(0, d)],
    faces = C.map((a, i) => {
      const b = C[(i + 1) % 4],
        W = Math.hypot(b[0] - a[0], b[1] - a[1]),
        ux = (b[0] - a[0]) / W,
        uz = (b[1] - a[1]) / W,
        open = [1, R, 0, L][i];
      return { ox: a[0], oz: a[1], ux, uz, nx: -uz, nz: ux, W, street: open, main: !i, party: q.k !== 'modern' && !open && i % 2 && party[i === 1 ? 1 : 0] };
    });
  let top = 0;
  const roof = (v, mat = 'roof', col = [0.34, 0.34, 0.35]) => {
    top = v;
    o.quad(mat, ...C.map(p => [p[0], v, p[1]]), [0, 1, 0], [0, 0, w, 0, w, d, 0, d], col);
  };
  const draw = () => {
    building(o, { O, U, N, w, d, q, rnd, far, faces, roof, on });
    if (far) return;
    // on the roof: the lift, fans, and a garden for the people who live there
    const put = (name, a, b, sx, sy, sz, c) => {
      const p = at(a, b);
      o.put(name, [U[0] * sx, 0, U[1] * sx, 0, 0, sy, 0, 0, N[0] * sz, 0, N[1] * sz, 0, p[0], top, p[1], 1], c);
    };
    if (w > 7 && d > 9) put('box', w * (0.3 + rnd() * 0.4), d * 0.62, 3, 2.7, 4, [0.5, 0.5, 0.48]);
    for (let i = 0; i < w / 8; i++) put('hvac', 1.5 + rnd() * (w - 3), d * (0.76 + rnd() * 0.16), 0.9, 0.9, 0.9, [0.66, 0.67, 0.68]);
    if (w > 9 && rnd() < 0.6)
      for (let u = 2; u < w - 1.6; u += 2.6) {
        const p = at(u, 2.1),
          z = 0.24 + rnd() * 0.1;
        put('box', u, 2.1, 1.9, 0.55, 0.9, [0.36, 0.29, 0.22]);
        o.at('titoki', p[0], top + 0.45, p[1], rnd() - 0.5, rnd() - 0.5, z, [1, 1, 1]);
      }
  };
  o.G ? o.fixed(y ?? (o.G.H(...C[0]) + o.G.H(...C[1])) / 2, draw) : draw();
  return top;
}

/* ---- along the street itself ---- */
const OLD = q => q.a != null && q.fl > 1 && /plaster|brick|mission|timber/.test(q.style);

/**
 * lots: one side of the street between two side streets, as rows.js worked them out. Changes what stands on each, and
 * draws the storeys above. mid: where the main junction is. ends: is there a side street at the start, at the end?
 */
export function denseRow(o, { R, lots, side, skew, mid, rnd, ends }) {
  const { path, bl } = R,
    out = [],
    up = [];
  const tall = s => Math.exp(-(((s - mid) / 170) ** 2)); // tallest round the tram stop
  for (let i = 0; i < lots.length; ) {
    const old = OLD(lots[i]);
    let j = i;
    while (j < lots.length && OLD(lots[j]) === old) j++;
    const run = lots.slice(i, j),
      a = run[0].s,
      b = run.at(-1).e;
    i = j;
    if (old || b - a < 6) {
      out.push(...run);
      if (b - a < 11) continue;
      // homes behind and above the old shops, far enough back that the parapet still makes the street
      const n = Math.max(1, Math.round((b - a) / 20));
      for (let k = 0; k < n; k++) {
        const s = a + ((b - a) * k) / n,
          e = a + ((b - a) * (k + 1)) / n;
        up.push({ s, e, set: 5.5 + rnd() * 1.5, on: 7.3, fl: Math.round(4 + rnd() * 2.4 + 6 * tall(s) * rnd()) });
      }
      continue;
    }
    const n = Math.max(1, Math.round((b - a) / (15 + rnd() * 6)));
    const cuts = [a];
    for (let k = 1; k < n; k++) cuts.push(a + ((b - a) * (k + (rnd() - 0.5) * 0.35)) / n);
    cuts.push(b);
    for (let k = 0; k < n; k++) {
      const [s, e] = [cuts[k], cuts[k + 1]];
      out.push({ akl: 1, k: 'shops', style: 'infill', fl: 1, face: 'low', w: e - s, n: Math.max(1, Math.round((e - s) / 5.2)), s, e });
      const fl = Math.round(4.6 + rnd() * 2.4),
        more = rnd() < 0.2 + 0.4 * tall(s) ? Math.round(3 + rnd() * 4 + 6 * tall(s) * rnd()) : 0;
      up.push({ s, e, set: 0.35, on: 4.15, fl, more: e - s > 13 ? more : 0 });
    }
  }
  lots.splice(0, lots.length, ...out);
  const left = side < 0,
    S0 = lots[0].s,
    S1 = lots.at(-1).e;
  let K = null;
  for (const t of up) {
    const first = ends[0] && t.s === S0,
      last = ends[1] && t.e === S1,
      [sO, sE] = left ? [t.s, t.e] : [t.e, t.s],
      [oL, oR] = left ? [first, last] : [last, first],
      p = path.pos(sO, side * bl),
      r = path.pos(sE, side * bl),
      W = Math.hypot(r[0] - p[0], r[1] - p[1]),
      U = [(r[0] - p[0]) / W, (r[1] - p[1]) / W],
      N = [-U[1], U[0]],
      k = skew(first ? t.s : last ? t.e : (t.s + t.e) / 2) * (left ? 1 : -1),
      far = t.s < -75 || t.s > R.L + 75,
      y = o.G ? (o.G.H(...p) + o.G.H(...r)) / 2 : 0;
    const block = (set, on, fl, K, aside = 0) => {
      const a = (oL ? Math.max(set, 0.35) : 0) + (oL ? 0 : aside),
        b = (oR ? Math.max(set, 0.35) : 0) + (oR ? 0 : aside),
        O = [p[0] + U[0] * (a + k * set) - N[0] * set, p[1] + U[1] * (a + k * set) - N[1] * set];
      return storeys(o, { O, U, N, w: W - a - b, d: 21 - set - (set > 3 ? 1 : 0), k, q: { ...K, fl: fl + 1, shop: false }, on, L: oL, R: oR, party: aside ? [0, 0] : [1, 1], far, rnd, y });
    };
    K = kind(rnd, K);
    const top = block(t.set, t.on, t.fl, K);
    if (t.more) block(t.set + 3.2, top - 0.05, t.more, K, 2);
    // on a corner the upper floors run further back than the shop does: a plain wall under them
    for (const [on, u] of [
      [oL, 0.36],
      [oR, W - 0.36],
    ])
      if (on) {
        const at = b => [p[0] + U[0] * (u + k * b) - N[0] * b, p[1] + U[1] * (u + k * b) - N[1] * b],
          [a, b] = u < 1 ? [at(20.9), at(9)] : [at(9), at(20.9)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]),
          n = [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l];
        const wall = () => o.quad('precast', [a[0], -0.5, a[1]], [b[0], -0.5, b[1]], [b[0], t.on + 0.4, b[1]], [a[0], t.on + 0.4, a[1]], n, [0, 0, l, 0, l, 4.6, 0, 4.6], [0.5, 0.49, 0.46]);
        o.G ? o.fixed(y, wall) : wall();
      }
  }
}

/* ---- the blocks around ---- */
const REACH = 1640,
  CORE = 1000; // metres from the middle inside which everything is rebuilt
const FREE = 0,
  KEEP = 1, // streets, parks, water, the designed street
  BUILT = 2;

/** buildings up to the footpath along every street on the map. rec: the survey of what is there now */
export function denseAround(o, R, rnd, was) {
  const { path, L, bl } = R,
    n = 2 * REACH,
    g = new Uint8Array(n * n),
    at = (x, z) => {
      const i = Math.floor(x + REACH),
        k = Math.floor(z + REACH);
      return i < 0 || k < 0 || i >= n || k >= n ? KEEP : g[k * n + i];
    },
    mark = (x, z, v) => {
      const i = Math.floor(x + REACH),
        k = Math.floor(z + REACH);
      if (i >= 0 && k >= 0 && i < n && k < n) g[k * n + i] = v;
    };
  // the designed street with its own rows of buildings, and its side streets
  for (let s = -R.ext[0] - 2; s < L + R.ext[1] + 2; s += 0.7) for (let x = -bl - 23; x < bl + 23; x += 0.7) mark(...path.pos(s, x), KEEP);
  for (const c of R.cross)
    for (const side of [-1, 1]) {
      const a = armOf(c, side);
      if (a) for (let x = bl; x < bl + 97; x += 0.7) for (let s = -a.hw - a.fw - 0.3; s < a.hw + a.fw + 0.3; s += 0.7) mark(...path.pos(c.s + a.o + a.k * (x - bl) + s, side * x), KEEP);
    }
  const cars = was.roads.filter(r => r.k === 'car');
  for (const r of cars)
    for (let i = 1; i < r.p.length; i++) {
      const [a, b] = [r.p[i - 1], r.p[i]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        e = r.w / 2 + 3;
      if (l < 0.1) continue;
      const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      for (let t = -2; t < l + 2; t += 0.7) for (let v = -e; v <= e; v += 0.7) mark(a[0] + u[0] * t - u[1] * v, a[1] + u[1] * t + u[0] * v, KEEP);
    }
  const green = was.land.filter(l => l.k === 'park' || l.k === 'wood' || l.k === 'water');
  for (const l of green) {
    const xs = l.p.map(p => p[0]),
      zs = l.p.map(p => p[1]);
    for (let z = Math.max(-REACH, Math.min(...zs)); z < Math.min(REACH, Math.max(...zs)); z++)
      for (let x = Math.max(-REACH, Math.min(...xs)); x < Math.min(REACH, Math.max(...xs)); x++) if (inside(l.p, x, z)) mark(x, z, KEEP);
  }
  const over = (x, z, U, N, w, d, fn) => {
    for (let a = -w / 2 + 0.3; a < w / 2; a += 0.95) for (let b = -d / 2 + 0.3; b < d / 2; b += 0.95) if (fn(x + U[0] * a + N[0] * b, z + U[1] * a + N[1] * b)) return true;
    return false;
  };
  const steep = (x, z) => o.G && Math.hypot(o.G.H(x + 9, z) - o.G.H(x - 9, z), o.G.H(x, z + 9) - o.G.H(x, z - 9)) > 3.4; // the volcano stays as it is
  const walls = [...BRICKS, ...BRICKS, ...BRICKS, ...PALE, ...PALE.map(c => c.map(v => v * 0.8)), ...DEEP];
  const blocks = [],
    fresh = [];
  for (const r of cars) {
    const at_ = [0];
    for (let i = 1; i < r.p.length; i++) at_.push(at_[i - 1] + Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]));
    const len = at_.at(-1),
      on = u => {
        let i = 1;
        while (i < at_.length - 1 && at_[i] < u) i++;
        const t = (u - at_[i - 1]) / (at_[i] - at_[i - 1] || 1);
        return [0, 1].map(k => r.p[i - 1][k] + (r.p[i][k] - r.p[i - 1][k]) * t);
      };
    for (const e of [-1, 1])
      for (let u = 1; u < len - 7; ) {
        const want = 11 + rnd() * 13,
          d = 14 + rnd() * 4;
        let done = 0;
        for (const w of [want, 9]) {
          if (u + w > len) continue;
          const a = on(u),
            b = on(u + w),
            l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (l < w * 0.97) continue;
          const t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
            N = [t[1] * e, -t[0] * e], // towards the street
            U = [N[1], -N[0]];
          for (const back of [3.6, 5, 7]) {
            const c = r.w / 2 + back + d / 2,
              x = (a[0] + b[0]) / 2 - N[0] * c,
              z = (a[1] + b[1]) / 2 - N[1] * c,
              far = Math.hypot(x, z);
            if (Math.abs(x) > REACH - 20 || Math.abs(z) > REACH - 20 || (far > CORE && rnd() < ((far - CORE) / 640) * 0.8) || steep(x, z)) break;
            if (over(x, z, U, N, w, d, at)) continue;
            over(x, z, U, N, w, d, (x, z) => void mark(x, z, BUILT));
            blocks.push({ x, z, U, N, w, d });
            done = w;
            break;
          }
          if (done) break;
        }
        u += done || 4;
      }
  }
  // rows of homes inside the deeper blocks, with a garden court between each and the next
  for (const b of blocks.slice())
    for (let m = 1; m < 4; m++) {
      const d = 13,
        c = (b.d + d) / 2 + 17 + (m - 1) * (d + 17),
        x = b.x - b.N[0] * c,
        z = b.z - b.N[1] * c;
      if (Math.hypot(x, z) > CORE || rnd() < 0.12 || steep(x, z)) continue;
      if (over(x, z, b.U, b.N, b.w, d + 26, (x, z) => at(x, z) === BUILT && 1) || over(x, z, b.U, b.N, b.w - 0.5, d + 3, at)) continue;
      fresh.push({ x, z, U: b.U, N: b.N, w: b.w, d, court: 1 });
    }
  // neighbours in a row were found together; each is kept only if nothing got there first
  for (const b of fresh) {
    if (over(b.x, b.z, b.U, b.N, b.w, b.d, at)) continue;
    over(b.x, b.z, b.U, b.N, b.w, b.d, (x, z) => void mark(x, z, BUILT));
    blocks.push(b);
  }
  const bld = [];
  let K = null;
  for (const b of blocks) {
    const q = path.nearest(b.x, b.z),
      near = q.d,
      z = rnd(),
      base = near < 80 ? 7 : near < 260 ? 6 : near < 620 ? 5 : 4,
      tower = b.w > 14 && rnd() < (near < 260 ? 0.14 : 0.04),
      fl = Math.round(base - 0.4 + z * 2.6),
      wall = pick(rnd, walls).map(v => v * (0.84 + rnd() * 0.2)),
      roof = pick(rnd, H(['#cfd0ce', '#a7aba8', '#858d8d', '#6a6f70', '#7f8a68'])),
      add = (w, d, f, k) =>
        bld.push({ x: b.x, z: b.z, c: b.U[0], s: b.U[1], eave: f * 3.15 + 1, rise: 0, big: true, roof, wall, tall: f > 15 ? 'tall20' : f > 8 ? 'tall12' : 'tall7', parts: [[0, 0, w, d]], near: k });
    const up = tower ? Math.round(5 + rnd() * 9) : 0;
    if (near < 105 && q.s > -70 && q.s < L + 70) {
      // close enough behind the street to be looked at: real walls and windows
      K = kind(rnd, K);
      const O = [b.x - (b.U[0] * b.w) / 2 + (b.N[0] * b.d) / 2, b.z - (b.U[1] * b.w) / 2 + (b.N[1] * b.d) / 2],
        beside = e => at(b.x + b.U[0] * e * (b.w / 2 + 1.2), b.z + b.U[1] * e * (b.w / 2 + 1.2)) === BUILT,
        y = o.G ? o.G.H(b.x, b.z) : 0,
        lot = { O, U: b.U, N: b.N, w: b.w, d: b.d, rnd, far: near > 70, y },
        top = storeys(o, { ...lot, q: { ...K, fl, shop: false }, on: undefined, party: [beside(-1), beside(1)] });
      if (up) storeys(o, { ...lot, O: [O[0] + b.U[0] * 2 - b.N[0] * 2.4, O[1] + b.U[1] * 2 - b.N[1] * 2.4], w: b.w - 4, d: b.d - 4, q: { ...K, fl: up + 1, shop: false }, on: top - 0.05, party: [0, 0] });
      add(b.w, b.d, fl, true);
      continue;
    }
    add(b.w, b.d, fl);
    if (up) add(b.w - 4, b.d - 4, fl + up);
  }
  // what is there now stays only far off, where nothing new stands on it
  for (const b of was.bld) if (Math.hypot(b.x, b.z) > CORE && !b.parts.some(([u, v]) => at(b.x + b.c * u - b.s * v, b.z + b.s * u + b.c * v) === BUILT)) bld.push(b);
  // trees: those that still have room, a row along every street, and gardens in the middle of the blocks
  const clear = (x, z, r) => ![0, 1, 2, 3, 4, 5].some(i => at(x + Math.cos(i * 1.05) * r, z + Math.sin(i * 1.05) * r) === BUILT),
    trees = was.trees.filter(t => at(t.x, t.z) !== BUILT && clear(t.x, t.z, t.r * 0.6)),
    grow = (x, z, h, r) => trees.push({ x, z, h, r, tone: 0.85 + rnd() * 0.35, warm: 0.92 + rnd() * 0.18 });
  for (const r of cars)
    for (let i = 1; i < r.p.length; i++) {
      const [a, b] = [r.p[i - 1], r.p[i]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (Math.hypot(...a) > 1100) continue;
      for (let u = 5; u < l - 3; u += 9 + rnd() * 3)
        for (const e of [-1, 1]) {
          const v = e * (r.w / 2 + 1.1);
          if (rnd() < 0.8) grow(a[0] + ((b[0] - a[0]) * u - (b[1] - a[1]) * v) / l, a[1] + ((b[1] - a[1]) * u + (b[0] - a[0]) * v) / l, 7 + rnd() * 3.5, 2.1 + rnd() * 0.9);
        }
    }
  for (let i = 0; i < 9000; i++) {
    const a = rnd() * 6.283,
      d = Math.sqrt(rnd()) * 1000,
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      r = 1.8 + rnd() * 2.2;
    if (at(x, z) === FREE && clear(x, z, r)) grow(x, z, 5 + r * 1.6, r);
  }
  const rec = { ...was, bld, trees, roads: was.roads.filter(r => r.k !== 'svc'), land: was.land.filter(l => l.k !== 'parking' && l.k !== 'paved') };
  o.densest = { blocks: blocks.length, trees: trees.length };
  const arm = (s, x) =>
    Math.abs(x) < bl + 95 &&
    R.cross.some(c => {
      const a = c.arms[x < 0 ? 0 : 1];
      return a && Math.abs(s - c.s - a.o - a.k * (Math.abs(x) - bl)) < a.hw + 0.5;
    });
  neighbourhood(o, R, rec, (x, z, size) => {
    const q = path.nearest(x, z),
      across = Math.abs(q.x);
    if (q.s < -R.ext[0] - 4 || q.s > L + R.ext[1] + 4 || across > bl + 95) return false;
    return across < bl + (size ? 21 + size * 0.5 : 19) || arm(q.s, q.x);
  });
}
