// A what-if: Dominion Road built up as densely as New York's older avenues. The street, its light rail, the older shops and
// the real pattern of side streets stay. Newer shops, yards and car parks become shops with homes above, older shops get
// homes set back behind their parapets, and every block around is a perimeter block: four to eight storeys, built up to the
// footpath all the way round, with a shared garden in the middle.
// Nothing here is a real proposal. Only a street with st.dense uses it. No renderer.
import { building } from '../buildings.js';
import { neighbourhood } from '../around/around.js';
import { area, grow as widen, inside, minus, poly, ribbons, rings, thin } from '../real/geom.js';
import { armOf } from '../model.js';
import { H, pick } from './auckland-kit.js';

const BRICKS = H(['#8e4f3d', '#7a4436', '#a2664c', '#b98a68', '#5f4038', '#93705c', '#c2a888']),
  PALE = H(['#e6e0d2', '#d8d2c4', '#cfd2cd', '#ece8de', '#c8bda6', '#b9c0bd']),
  DEEP = H(['#3f474b', '#5a6462', '#2f3a3a', '#6d5a4c', '#4a5a52']);
/** building patterns from New York, with what belongs only there left off: fire escapes, window air conditioners, water tanks */
const KINDS = [
  ['corner', 0.28, { cor: 0.8 }],
  ['apart', 0.22, { cor: 0.7 }],
  ['euro', 0.16, { cor: 0.8, fh: 3.2 }],
  ['post', 0.2, { balc: 1, win: [2.3, 1.75], fh: 3.05 }],
  ['loft', 0.14, { cor: 0.7, fh: 3.4, win: [1.5, 2.3] }],
];
const OFF = { esc: 0, ac: 0, tower: 0 };
/** a pattern and its colour. last: the one next door, so that no two neighbours match */
const kind = (r, last) => {
  let x = r(),
    hit = KINDS[0];
  for (const q of KINDS) if ((hit = q) && (x -= q[1]) < 0) break;
  const t = r(),
    group = t < 0.56 ? BRICKS : t < 0.92 ? PALE : DEEP,
    other = group === BRICKS ? PALE : BRICKS,
    cols = group.includes(last?.tone) && r() < 0.6 ? other : group;
  let c = pick(r, cols);
  if (c === last?.tone) c = cols[(cols.indexOf(c) + 1) % cols.length];
  // bare brick is red or brown; anything else is painted or rendered
  const brick = cols === BRICKS || (hit[0] !== 'euro' && r() < 0.5);
  return { k: hit[0], tone: c, set: { ...OFF, cols: [c], ...hit[2], mat: brick ? 'brick' : 'plaster', paint: brick && cols !== BRICKS } };
};

/**
 * storeys on a plot. O: its front left corner. U, N: along its front, and out to the street. w, d: size. k: how far its sides
 * lean along the street for each metre back. on: the height they start at. open: which sides face a street. side: inset there
 */
function storeys(o, { O, U, N, w, d, k = 0, q, on, L, R, party = [1, 1], far, rnd, y, C: own, court }) {
  const D = [-N[0] + U[0] * k, -N[1] + U[1] * k],
    at = (a, b) => [O[0] + U[0] * a + D[0] * b, O[1] + U[1] * a + D[1] * b],
    C = own || [at(0, 0), at(w, 0), at(w, d), at(0, d)],
    faces = C.map((a, i) => {
      const b = C[(i + 1) % 4],
        W = Math.hypot(b[0] - a[0], b[1] - a[1]),
        ux = (b[0] - a[0]) / W,
        uz = (b[1] - a[1]) / W,
        open = [1, R, 0, L][i];
      return { ox: a[0], oz: a[1], ux, uz, nx: -uz, nz: ux, W, street: open, main: !i, party: !open && i % 2 && party[i === 1 ? 1 : 0] };
    });
  let top = 0;
  const roof = (v, mat = 'roof', col = [0.34, 0.34, 0.35]) => {
    top = v;
    o.quad(mat, ...C.map(p => [p[0], v, p[1]]), [0, 1, 0], [0, 0, w, 0, w, d, 0, d], col);
  };
  const draw = () => {
    building(o, { O, U, N, w, d, q, rnd, far, faces, roof, on });
    if (far) return;
    const back = faces[2],
      fh = q.set.fh || 3.1;
    if (court && back.W > 7)
      for (let v = top - fh; v > 5; v -= fh)
        for (let u = 2.6; u < back.W - 2; u += 5.6) {
          const p = [back.ox + back.ux * u, back.oz + back.uz * u];
          o.put('balcony', [back.ux, 0, back.uz, 0, 0, 1, 0, 0, back.nx, 0, back.nz, 0, p[0], v + 0.02, p[1], 1], [0.6, 0.6, 0.57]);
        }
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
  const tall = s => Math.exp(-(((s - mid) / 170) ** 2)); // a storey more round the tram stop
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
        up.push({ s, e, set: 5.5 + rnd() * 1.5, on: 7.3, fl: Math.round(3 + rnd() * 1.6 + tall(s) * 0.8) });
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
      up.push({
        s,
        e,
        set: 0.35,
        on: 4.15,
        fl: Math.round(3.6 + rnd() * 2.2 + tall(s)),
        // beside an old shop the side wall can be seen from the street, so it gets windows too
        bare: [!k && a !== lots[0].s, k === n - 1 && i < lots.length],
      });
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
    const [bA, bB] = t.bare || [0, 0];
    const block = (set, on, fl, K) => {
      const a = oL ? set : 0,
        b = oR ? set : 0,
        O = [p[0] + U[0] * (a + k * set) - N[0] * set, p[1] + U[1] * (a + k * set) - N[1] * set];
      return storeys(o, { O, U, N, w: W - a - b, d: 21 - set - (set > 3 ? 1 : 0), k, q: { ...K, fl: fl + 1, shop: false }, on, L: oL, R: oR, court: 1, party: left ? [!bA, !bB] : [!bB, !bA], far, rnd, y });
    };
    K = kind(rnd, K);
    block(t.set, t.on, t.fl, K);
    // behind an old corner shop, its yard on the side street is built on too, so that the street wall does not break
    if (t.set > 1)
      for (const [on, u, v] of [
        [oL, 0.12, t.set + 1],
        [oR, W - 0.12, W - t.set - 1],
      ])
        if (on) {
          const P = (e, b) => [p[0] + U[0] * (e + k * b) - N[0] * b, p[1] + U[1] * (e + k * b) - N[1] * b],
            C = u < v ? [P(u, 21.2), P(u, 11.5), P(v, 11.5), P(v, 21.2)] : [P(u, 11.5), P(u, 21.2), P(v, 21.2), P(v, 11.5)],
            w = Math.hypot(C[1][0] - C[0][0], C[1][1] - C[0][1]),
            X = [(C[1][0] - C[0][0]) / w, (C[1][1] - C[0][1]) / w];
          storeys(o, { O: C[0], U: X, N: [-X[1], X[0]], w, d: t.set + 0.9, C, q: { ...K, fl: t.fl + 2, shop: false }, party: [0, 0], far, rnd, y });
        }
    // on a corner the upper floors run further back than the shop does: a plain wall under them
    if (t.set < 1) for (const [on, u] of [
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
const EDGE = 21.3, // how far back the designed street's own buildings reach
  FREE = 0,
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
  for (let s = -R.ext[0] - 2; s < L + R.ext[1] + 2; s += 0.7) for (let x = -bl - EDGE; x < bl + EDGE; x += 0.7) mark(...path.pos(s, x), KEEP);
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
    for (let a = -w / 2 + 0.3; a < w / 2; a += 0.95) for (let b = -d / 2 + 0.3; b < d / 2; b += 0.95) fn(x + U[0] * a + N[0] * b, z + U[1] * a + N[1] * b);
  };
  const steep = (x, z) => o.G && Math.hypot(o.G.H(x + 9, z) - o.G.H(x - 9, z), o.G.H(x, z + 9) - o.G.H(x, z - 9)) > 3.4; // the volcano stays as it is

  // a block is what is left between the streets, parks and the designed street with its own buildings
  const line = (f, a, b, step) => {
    const l = [];
    for (let t = a; t < b; t += step) l.push(f(t));
    return [...l, f(b)];
  };
  const strip = (f, a, b, step = 4) => [...line(t => f(t, -1), a, b, step), ...line(t => f(t, 1), a, b, step).reverse()];
  const designed = poly([strip((s, e) => path.pos(s, e * (bl + EDGE)), -R.ext[0] - 1, L + R.ext[1] + 1)]),
    arms = R.cross.flatMap(c =>
      [-1, 1].flatMap(side => {
        const a = armOf(c, side);
        return a ? [strip((x, e) => path.pos(c.s + a.o + a.k * (x - bl) + e * (a.hw + a.fw - 0.1), side * x), bl, bl + 97)] : [];
      }),
    ),
    E = REACH - 20,
    land = minus(
      poly([[[-E, -E], [E, -E], [E, E], [-E, E]]]),
      ribbons(cars.map(r => ({ p: r.p, w: r.w + 6.6 }))),
      designed,
      poly(arms),
      poly(green.map(l => l.p)),
    );
  const walls = [...BRICKS, ...BRICKS, ...BRICKS, ...PALE, ...PALE.map(c => c.map(v => v * 0.8)), ...DEEP],
    roofs = H(['#cfd0ce', '#a7aba8', '#858d8d', '#6a6f70', '#7f8a68']),
    bld = [],
    walks = [];
  let count = 0,
    K = null;
  for (let ring of rings(land)) {
    const A = area(ring);
    if (Math.abs(A) < 260) continue;
    // straighten it, and go round so that the block is always on the same side
    const half = ring.length >> 1;
    ring = [...thin([...ring.slice(0, half + 1)], 1.1).slice(0, -1), ...thin([...ring.slice(half), ring[0]], 1.1).slice(0, -1)];
    // a sliver left between two footpaths runs out and straight back again: cut it off
    for (let i = 0; i < ring.length && ring.length > 3; i++) {
      const [a, b, c] = [-1, 0, 1].map(k => ring[(i + k + ring.length) % ring.length]),
        u = [b[0] - a[0], b[1] - a[1]],
        v = [c[0] - b[0], c[1] - b[1]];
      if (u[0] * v[0] + u[1] * v[1] < -0.94 * Math.hypot(...u) * Math.hypot(...v)) {
        ring.splice(i, 1);
        i = -1;
      }
    }
    if (ring.length < 3) continue;
    const m = ring.length,
      round = ring.reduce((a, p, i) => a + Math.hypot(p[0] - ring[(i + 1) % m][0], p[1] - ring[(i + 1) % m][1]), 0),
      deep = Math.min(13.5, (1.1 * Math.abs(A)) / round);
    if (A > 0 && deep < 6.5) continue;
    const dir = ring.map((p, i) => {
        const b = ring[(i + 1) % m],
          l = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
        return [(b[0] - p[0]) / l, (b[1] - p[1]) / l, l];
      }),
      // a jog where a footpath changes width, or a clipped corner: nothing stands on it, and its neighbours meet across it
      jog = dir.map(([x, z, l], i) => {
        const a = dir[(i + m - 1) % m],
          b = dir[(i + 1) % m];
        return l < 3.5 || (l < 8 && a[0] * b[0] + a[1] * b[1] > 0.85 && a[0] * x + a[1] * z < 0.8);
      }),
      past = (i, e) => {
        let k = (i + e + m) % m;
        for (let t = 0; t < 4 && jog[k]; t++) k = (k + e + m) % m;
        return k;
      },
      // the line halfway between two walls that meet, going into the block
      mitre = (a, b) => {
        const n = [-a[1] - b[1], a[0] + b[0]],
          l = Math.hypot(...n) || 1,
          c = Math.max(0.5, (n[0] * -b[1] + n[1] * b[0]) / l);
        return [n[0] / l / c, n[1] / l / c];
      };
    // which sides are built on: not the edge of the map, nor where the designed street's own buildings close the block
    const open = ring.map((p, i) => {
      const [ux, uz, l] = dir[i],
        x = p[0] + (ux * l) / 2 + uz * 1.5,
        z = p[1] + (uz * l) / 2 - ux * 1.5,
        t = path.nearest(x, z);
      if (Math.max(Math.abs(x), Math.abs(z)) > E - 3 || jog[i]) return false;
      return !(t.s > -R.ext[0] - 1 && t.s < L + R.ext[1] + 1 && Math.abs(t.x) < bl + EDGE && Math.abs(t.x) > bl + EDGE - 4);
    });
    for (let i = 0; i < m; i++) {
      if (!open[i]) continue;
      const p = ring[i],
        [ux, uz, l] = dir[i],
        n = [-uz, ux], // into the block
        // beside a side with nothing of ours on it, the end wall runs along that side
        along = (v, e) => {
          const c = Math.max(0.5, e * (v[0] * n[0] + v[1] * n[1]));
          return [(e * v[0]) / c, (e * v[1]) / c];
        },
        before = past(i, -1),
        after = past(i, 1);
      const count_ = Math.max(1, Math.round(l / (12 + rnd() * 6))),
        m0 = open[before] ? mitre(dir[before], dir[i]) : along(dir[before], -1),
        m1 = open[after] ? mitre(dir[i], dir[after]) : along(dir[after], 1),
        cuts = [0];
      for (let j = 1; j < count_; j++) cuts.push((l * (j + (rnd() - 0.5) * 0.4)) / count_);
      cuts.push(l);
      for (let j = 0; j < count_; j++) {
        const [a, b] = [cuts[j], cuts[j + 1]],
          first = !j,
          last = j === count_ - 1,
          d = deep,
          P = (u, v) => [p[0] + ux * u + n[0] * v, p[1] + uz * u + n[1] * v],
// at a sharp corner the back of a narrow building comes to less than its full depth
          back = (u, q) => {
            const k = d * Math.min(1, (0.6 * (b - a)) / (d * Math.abs(q[0] * ux + q[1] * uz) || 1));
            return [p[0] + ux * u + q[0] * k, p[1] + uz * u + q[1] * k];
          },
          f0 = P(a, 0),
          f1 = P(b, 0),
          b0 = first ? back(a, m0) : P(a, d),
          b1 = last ? back(b, m1) : P(b, d),
          inner = (b1[0] - b0[0]) * ux + (b1[1] - b0[1]) * uz,
          w = b - a,
          [x, z] = P((a + b) / 2, d / 2);
        if (inner < 2.2 || w < 3.5 || steep(x, z)) continue;
        const q = path.nearest(x, z),
          near = q.d,
          fl = Math.min(8, Math.max(4, Math.round((near < 130 ? 5.2 : near < 420 ? 4.7 : 4.1) + rnd() * 1.9)));
        count++;
        over(x, z, [ux, uz], n, w, d, (x, z) => mark(x, z, BUILT));
        const wall = pick(rnd, walls).map(v => v * (0.84 + rnd() * 0.2)),
          close = near < 120 && q.s > -90 && q.s < L + 90;
        bld.push({ x, z, c: ux, s: uz, eave: fl * 3.15 + 1, rise: 0, big: true, roof: pick(rnd, roofs), wall, tall: 'tall' + (fl < 5 ? 4 : fl < 7 ? 6 : 7), parts: [[0, 0, w, d]], near: close });
        if (!close) continue;
        // close enough behind the street to be looked at: real walls and windows
        K = kind(rnd, K);
        const N = [-n[0], -n[1]], // out to the street, which puts the front's left end at b
          U = [N[1], -N[0]],
          flip = U[0] * ux + U[1] * uz < 0,
          C = flip ? [f1, f0, b0, b1] : [f0, f1, b1, b0];
        storeys(o, { O: C[0], U, N, w, d, C, rnd, far: near > 80, court: 1, y: o.G ? (o.G.H(...f0) + o.G.H(...f1)) / 2 : 0, q: { ...K, fl, shop: false } });
      }
    }
    if (A > 0 && Math.hypot(...ring[0]) < 700)
      for (const g of rings(widen(poly([ring]), -deep - 7))) if (area(g) > 350) walks.push({ k: 'path', w: 1.9, p: [...thin(g, 0.8), g[0]] });
  }
  // what is there now stays only far off, where nothing new stands on it
  for (const b of was.bld) if (Math.hypot(b.x, b.z) > CORE && !b.parts.some(([u, v]) => at(b.x + b.c * u - b.s * v, b.z + b.s * u + b.c * v) === BUILT)) bld.push(b);
  // trees: those that still have room, a row along every street, and gardens in the middle of the blocks
  const clear = (x, z, r) => ![0, 1, 2, 3, 4, 5].some(i => at(x + Math.cos(i * 1.05) * r, z + Math.sin(i * 1.05) * r) === BUILT),
    trees = was.trees.filter(t => rnd() < 0.6 && at(t.x, t.z) !== BUILT && clear(t.x, t.z, t.r * 0.6)),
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
  // shared gardens: lawns with trees here and there, so that the green can be seen from above
  for (let i = 0; i < 9500; i++) {
    const a = rnd() * 6.283,
      d = Math.sqrt(rnd()) * (i < 1500 ? 380 : 1100),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      r = 1.8 + rnd() * 2.2;
    if (at(x, z) === FREE && clear(x, z, r)) grow(x, z, 5 + r * 1.6, r);
  }
  const rec = { ...was, bld, trees, roads: [...was.roads.filter(r => r.k === 'car' || (r.k !== 'svc' && green.some(l => inside(l.p, ...r.p[r.p.length >> 1])))), ...walks], land: was.land.filter(l => l.k !== 'parking' && l.k !== 'paved') };
  o.densest = { blocks: count, trees: trees.length };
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
    return across < bl + (size ? EDGE + size * 0.4 : 19) || arm(q.s, q.x);
  });
}
