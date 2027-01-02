// Street data model. No DOM and no renderer in here: this file (with generate.js and sim.js)
// can move to a desktop or native renderer unchanged. All lengths are metres.
// Plan axes: x to the right, z down the page. "left/right" are as seen looking from the start of the street to its end.

import { RAIL_TYPES } from './lightrail.js';
import { signalsAtStops } from './stop-access.js';
import { placeOf } from './real/store.js';
import { areaOf } from './area.js';
import { whereIs } from './where.js';
import { MWAY_TYPES } from './places/auckland-motorway-types.js';
import { ART_TYPES } from './places/auckland-arterial.js';
import { SHARED_TYPES } from './street/shared.js';
import { AKL_TYPES, AKL_PRESETS, AKL_PATTERNS, dominion } from './places/auckland.js';

export const TYPES = {
  foot: { name: 'Footway', w: 4, min: 1.8, h: 0.15, c: '#c9c6be' },
  furn: { name: 'Trees and furniture', w: 2, min: 1.2, h: 0.15, c: '#b4aea0' },
  plaza: { name: 'Plaza seating', w: 5, min: 2.5, h: 0.15, c: '#d8c9ae' },
  green: { name: 'Planting', w: 1.8, min: 0.8, h: 0.15, c: '#7fa35a' },
  bike: { name: 'Bike lane', w: 1.8, min: 1.5, h: 0, c: '#5fae78', dir: 1 },
  buf: { name: 'Painted buffer', w: 0.9, min: 0.6, h: 0, c: '#8d9092' },
  lane: { name: 'Traffic lane', w: 3.1, min: 2.9, h: 0, c: '#6a6e71', dir: 1 },
  bus: { name: 'Bus lane', w: 3.4, min: 3.2, h: 0, c: '#a8484b', dir: 1 },
  park: { name: 'Parking', w: 2.4, min: 2.1, h: 0, c: '#7f8386', dir: 1 },
  stop: { name: 'Bus boarding island', w: 3, min: 2.4, h: 0.15, c: '#bcb9b4' },
  dine: { name: 'Street dining', w: 2.6, min: 2.2, h: 0.15, c: '#c79a62' },
  berm: { name: 'Grass berm', w: 3, min: 0.9, h: 0.15, c: '#86a660' },
  med: { name: 'Concrete median', w: 1.5, min: 0.6, h: 0.15, c: '#a9a8a4' },
  ...RAIL_TYPES,
  ...AKL_TYPES,
  ...ART_TYPES,
  ...MWAY_TYPES,
  ...SHARED_TYPES,
};
const S = s =>
  s.split(' ').map(q => {
    const m = q.match(/^([a-z]+)([\d.]+)([<>]?)$/);
    return { t: m[1], w: +m[2], d: m[3] === '<' ? -1 : 1 };
  });
export const PRESETS = {
  'Avenue today': 'foot5 furn1.5 park2.4 lane3.1 lane3.1 lane3.1 lane3.1 park2.4 furn1.5 foot5',
  'Avenue, people first': 'foot4.2 plaza3.6 bike2.6 green1.9 lane3.1 lane3.1 bus3.4 dine2.6 furn1.6 foot4.1',
  'Avenue with bus island': 'foot4.2 furn1.8 bike2.4 green1.7 lane3.1 lane3.1 lane3.1 bus3.4 stop2.9 foot4.5',
  'Two-way main street': 'foot3.6 furn1.6 bike1.8< buf.8 lane3.1< lane3.1> buf.8 bike1.8> furn1.6 foot3.6',
  'Two-way bus corridor': 'foot4 furn1.8 bike2< stop2.6 bus3.3< bus3.3> stop2.6 bike2> furn1.8 foot4',
  'Quiet side street': 'foot3.6 furn1.2 park2.3 lane3.4 park2.3 furn1.2 foot3.6',
  'Linear park': 'foot3.5 plaza5 green3 bike3 green3 lane3.1 furn1.8 foot3.5',
  ...AKL_PRESETS,
};
export const preset = n => S(PRESETS[n].replace(/(\D)\./g, '$10.'));
let uid = 1;
export const id = () => 'i' + uid++ + Math.random().toString(36).slice(2, 6);

export const PATTERNS = {
  real: 'Match the place',
  avenue: 'Avenue mix',
  walkup: 'Walk-ups with shops',
  brown: 'Brownstones',
  loft: 'Cast-iron lofts',
  apart: 'Pre-war apartments',
  tower: 'Modern and towers',
  euro: 'European city blocks',
  terrace: 'Brick terraces',
  asia: 'East Asian shop blocks',
  ...AKL_PATTERNS,
};
/** the street a page opens with: <html data-sample="dominion">, or ?sample=dominion in the address */
if (globalThis.document && /[?&]sample=dominion\b/.test(location.search))
  document.documentElement.dataset.sample = 'dominion';
export function sample(name = globalThis.document?.documentElement?.dataset.sample) {
  if (name === 'dominion') return dominion(preset, id);
  const sec = (u, n) => ({ id: id(), u, strips: preset(n) });
  return {
    v: 1,
    name: 'First Avenue',
    drive: 'right',
    seed: 7,
    pts: [
      { x: -140, z: 8 },
      { x: -50, z: 0 },
      { x: 50, z: 0 },
      { x: 140, z: -10 },
    ],
    cross: [
      { id: id(), u: 0.28, cw: 9.5 },
      { id: id(), u: 0.72, cw: 9.5 },
    ],
    active: 'after',
    ver: {
      before: [sec(0.15, 'Avenue today')],
      after: [
        sec(0.12, 'Avenue, people first'),
        sec(0.5, 'Avenue, people first'),
        sec(0.88, 'Avenue with bus island'),
      ],
    },
    build: { L: { mix: 'avenue', min: 4, max: 14 }, R: { mix: 'avenue', min: 4, max: 14 } },
    sun: 0.7,
    busy: 0.8,
  };
}
export const width = st => st.reduce((a, s) => a + s.w, 0);
export function checks(st) {
  const o = [];
  st.forEach((s, i) => {
    const T = TYPES[s.t];
    if (s.w < T.min - 0.001)
      o.push({ i, msg: `${T.name} is ${s.w.toFixed(1)} m. A usual minimum is ${T.min} m.` });
  });
  const a = st[0],
    b = st.at(-1);
  if (!/foot|plaza/.test(a.t)) o.push({ i: 0, msg: 'There is no footway on the left side.' });
  if (!/foot|plaza/.test(b.t)) o.push({ i: st.length - 1, msg: 'There is no footway on the right side.' });
  return o;
}

// deterministic random numbers
export const rng = s => {
  s = (s * 2654435761) >>> 0 || 1;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/* ---- centre line ---- */
export const EXT = 190; // the 3D street carries on this far past each end so views don't stop dead
/** tails: { a, b } points before the start and after the end, where the real street carries on past the part being designed */
export function makePath(pts, tails) {
  const core =
      pts.length > 1
        ? pts
        : [
            { x: 0, z: 50 },
            { x: 0, z: -50 },
          ],
    nA = tails?.a?.length || 0,
    P = nA || tails?.b?.length ? [...tails.a, ...core, ...tails.b] : core,
    raw = [],
    mark = [0];
  const at = i =>
    P[i] ||
    (i < 0
      ? { x: 2 * P[0].x - P[1].x, z: 2 * P[0].z - P[1].z }
      : { x: 2 * P.at(-1).x - P.at(-2).x, z: 2 * P.at(-1).z - P.at(-2).z });
  for (let i = 0; i < P.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)],
      k = (p, q) => Math.max(1e-3, Math.hypot(p.x - q.x, p.z - q.z) ** 0.5);
    const t1 = k(a, b),
      t2 = t1 + k(b, c),
      t3 = t2 + k(c, d),
      n = Math.max(8, Math.ceil(Math.hypot(b.x - c.x, b.z - c.z) / 2));
    for (let j = i ? 1 : 0; j <= n; j++) {
      const t = t1 + ((t2 - t1) * j) / n,
        f = ax => {
          const L = (p, q, u, v) => (p * (v - t) + q * (t - u)) / (v - u);
          const A1 = L(a[ax], b[ax], 0, t1),
            A2 = L(b[ax], c[ax], t1, t2),
            A3 = L(c[ax], d[ax], t2, t3);
          return L(L(A1, A2, 0, t2), L(A2, A3, t1, t3), t1, t2);
        };
      raw.push([f('x'), f('z')]);
    }
    mark.push(raw.length - 1);
  }
  const cum = [0];
  for (let i = 1; i < raw.length; i++)
    cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const all = cum.at(-1),
    off = cum[mark[nA]],
    len = cum[mark[nA + core.length - 1]] - off,
    N = Math.max(2, Math.ceil(all)),
    px = [],
    pz = [];
  let k = 0;
  for (let i = 0; i <= N; i++) {
    const s = (all * i) / N;
    while (k < cum.length - 2 && cum[k + 1] < s) k++;
    const f = (s - cum[k]) / (cum[k + 1] - cum[k] || 1);
    px.push(raw[k][0] + (raw[k + 1][0] - raw[k][0]) * f);
    pz.push(raw[k][1] + (raw[k + 1][1] - raw[k][1]) * f);
  }
  const tx = [],
    tz = [];
  for (let i = 0; i <= N; i++) {
    const a = Math.max(0, i - 3),
      b = Math.min(N, i + 3),
      l = Math.hypot(px[b] - px[a], pz[b] - pz[a]) || 1;
    tx.push((px[b] - px[a]) / l);
    tz.push((pz[b] - pz[a]) / l);
  }
  const at2 = s => {
    s += off;
    if (s <= 0) return { x: px[0] + tx[0] * s, z: pz[0] + tz[0] * s, tx: tx[0], tz: tz[0] };
    if (s >= all) return { x: px[N] + tx[N] * (s - all), z: pz[N] + tz[N] * (s - all), tx: tx[N], tz: tz[N] };
    const q = (s / all) * N,
      i = Math.min(N - 1, q | 0),
      f = q - i,
      m = a => a[i] + (a[i + 1] - a[i]) * f,
      X = m(tx),
      Z = m(tz),
      l = Math.hypot(X, Z) || 1;
    return { x: m(px), z: m(pz), tx: X / l, tz: Z / l };
  };
  return {
    len,
    e0: off,
    e1: all - off - len,
    at: at2,
    pos(s, x) {
      const f = at2(s);
      return [f.x - f.tz * x, f.z + f.tx * x];
    },
    nearest(x, z) {
      let b = 0,
        bd = 1e9;
      for (let i = 0; i <= N; i++) {
        const d = (px[i] - x) ** 2 + (pz[i] - z) ** 2;
        if (d < bd) {
          bd = d;
          b = i;
        }
      }
      const s = (b / N) * all - off,
        f = at2(s);
      return { s, d: Math.sqrt(bd), x: -(x - f.x) * f.tz + (z - f.z) * f.tx };
    },
  };
}

/* ---- blending one cross section into the next ---- */
export function align(A, B) {
  const n = A.length,
    m = B.length,
    D = [],
    sub = (a, b) =>
      a.t === b.t
        ? Math.abs(a.w - b.w) * 0.3 + (TYPES[a.t].dir && a.d !== b.d ? 1.5 : 0)
        : 1.4 + Math.abs(a.w - b.w) * 0.8 + (TYPES[a.t].h !== TYPES[b.t].h ? 1 : 0),
    g = s => 1.2 + s.w * 0.7;
  for (let i = 0; i <= n; i++) {
    D.push([]);
    for (let j = 0; j <= m; j++)
      D[i][j] =
        !i && !j
          ? 0
          : Math.min(
              i && j ? D[i - 1][j - 1] + sub(A[i - 1], B[j - 1]) : 1e9,
              i ? D[i - 1][j] + g(A[i - 1]) : 1e9,
              j ? D[i][j - 1] + g(B[j - 1]) : 1e9,
            );
  }
  const out = [];
  let i = n,
    j = m;
  while (i || j) {
    if (i && j && Math.abs(D[i][j] - D[i - 1][j - 1] - sub(A[i - 1], B[j - 1])) < 1e-9)
      out.push([A[--i], B[--j]]);
    else if (i && Math.abs(D[i][j] - D[i - 1][j] - g(A[i - 1])) < 1e-9) out.push([A[--i], null]);
    else out.push([null, B[--j]]);
  }
  return out.reverse();
}
const smooth = f => {
  f = Math.min(1, Math.max(0, f));
  return f * f * (3 - 2 * f);
};

/** A junction and its arms. By default a side street crosses at right angles. c.L / c.R change one side: null = no street there,
 *  else { o: metres its centre sits further along, k: metres along the main street per metre away from it, cw }. c.minor = give way, no signals. */
function junction(c, L) {
  const arms = ['L', 'R'].map(q => {
      const a = c[q];
      if (a === null) return null;
      const k = a?.k || 0,
        m = Math.hypot(1, k);
      return {
        o: a?.o || 0,
        k,
        m,
        hw: ((a?.cw ?? c.cw) / 2) * m,
        fw: 4.2 * m,
        ...(a?.parts && { parts: a.parts }),
      };
    }),
    on = arms.filter(Boolean);
  if (!on.length) on.push((arms[0] = { o: 0, k: 0, m: 1, hw: c.cw / 2, fw: 4.2 }));
  const lo = Math.min(...on.map(a => a.o - a.hw)),
    hi = Math.max(...on.map(a => a.o + a.hw)),
    mid = (lo + hi) / 2;
  for (const a of on) a.o -= mid;
  return { ...c, s: c.u * L + mid, hw: (hi - lo) / 2, fw: 4.2, arms };
}
export const armOf = (c, side) => c.arms[side < 0 ? 0 : 1];

/** Everything derived from the state for one version ("before" = today, "after" = proposed). */
export function resolve(st, ver = st.active) {
  const path = makePath(st.pts, st.tails),
    L = path.len,
    geo = placeOf(st),
    ext = geo ? [path.e0, path.e1] : [EXT, EXT]; // how far the scene runs past each end
  const secs = st.ver[ver].map(s => ({ ...s, s: s.u * L })).sort((a, b) => a.s - b.s);
  const cross = st.cross
    .map(c => junction(c, L))
    .sort((a, b) => a.s - b.s)
    .filter((c, i, a) => !i || c.s - a[i - 1].s > c.hw + a[i - 1].hw + (c.minor || a[i - 1].minor ? 8 : 20));
  if (!st.lots && !geo)
    for (const g of [-78, L + 78])
      cross.push({
        id: 'g' + g,
        s: g,
        hw: 4.75,
        fw: 4.2,
        cw: 9.5,
        ghost: 1,
        arms: [-1, 1].map(() => ({ o: 0, k: 0, m: 1, hw: 4.75, fw: 4.2 })),
      });
  cross.sort((a, b) => a.s - b.s);
  let bl = 0;
  for (const v of ['before', 'after']) for (const s of st.ver[v]) bl = Math.max(bl, width(s.strips) / 2);
  const zones = [];
  for (let i = 0; i < secs.length - 1; i++) {
    const a = secs[i],
      b = secs[i + 1],
      cr = cross.find(c => c.s > a.s && c.s < b.s),
      m = cr ? cr.s : (a.s + b.s) / 2,
      even = !cr && a.even && b.even, // one runs evenly into the other all the way, as along a motorway
      h = cr ? cr.hw : even ? (b.s - a.s) / 2 : Math.min(12, (b.s - a.s) * 0.35);
    const z = { m, h: Math.max(0.5, h), even, pairs: align(a.strips, b.strips) },
      st = [a, b].map(q => q.strips.some(t => t.t === 'plat'));
    zones.push(z);
    if (cr && st[0] !== st[1] && [a, b].every(q => q.strips.some(t => t.t === 'track'))) {
      const d = st[0] ? 1 : -1,
        room = d > 0 ? L + ext[1] : -ext[0],
        more = Math.min(
          2 * h - 1,
          Math.max(0, 22 - 2 * h),
          Math.abs(room - m) - h - 1,
          Math.min(...cross.filter(c => (c.s - m) * d > 1).map(c => Math.abs(c.s - m) - c.hw - h - 8), 99),
        );
      if (more > 1) {
        z.m += (d * more) / 2;
        z.h += more / 2;
        z.open = 1;
      }
    } // tracks part for a stop: a gentle curve that runs on past the junction
  }
  const one = strips => strips.map((s, i) => ({ ...s, key: i }));
  const flat = secs.map(s => one(s.strips));
  // Away from a change of cross section every spot has the same strips, so those are worked out once. Strips are handed out to
  // everyone who asks: copy one before changing it.
  const same = [];
  function layout(s) {
    let list,
      zi = -1,
      k = 0;
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      if (s < z.m - z.h) break;
      k = i + 1;
      if (s <= z.m + z.h) {
        zi = i;
        break;
      }
    }
    if (zi < 0 && same[k]) return same[k];
    if (zi >= 0) {
      const z = zones[zi],
        part = (s - z.m + z.h) / (2 * z.h),
        f = z.even ? part : smooth(part),
        late = s >= z.m;
      list = z.pairs.map(([a, b], i) => {
        const q = late ? b || a : a || b;
        return {
          t: q.t,
          d: q.d,
          w: (a ? a.w : 0) * (1 - f) + (b ? b.w : 0) * f,
          key: i,
          ...(z.open && q.t === 'plat' && !(a && b) ? { level: 1 } : {}),
        };
      });
    } else list = (flat[k] || []).map(q => ({ ...q }));
    let x = -list.reduce((a, q) => a + q.w, 0) / 2;
    for (const q of list) {
      q.x0 = x;
      x += q.w;
      q.x1 = x;
      q.h = q.level ? 0 : TYPES[q.t].h;
    }
    const A = list.filter(q => q.w > 0.3),
      e0 = A[0],
      e1 = A.at(-1);
    if (e0?.h && e0.x0 > -bl) {
      for (const q of list)
        if (q === e0) break;
        else q.x0 = q.x1 = -bl;
      e0.x0 = -bl;
      e0.w0 = e0.w;
      e0.w = e0.x1 + bl;
    }
    if (e1?.h && e1.x1 < bl) {
      for (let i = list.length - 1; list[i] !== e1; i--) list[i].x0 = list[i].x1 = bl;
      e1.x1 = bl;
      e1.w0 ??= e1.w;
      e1.w = bl - e1.x0;
    }
    if (zi < 0) same[k] = Object.freeze(list.map(Object.freeze));
    return list;
  }
  signalsAtStops(cross, layout);
  // places where the list of strips changes
  const br = new Set([-ext[0], L + ext[1]]);
  for (const z of zones) {
    br.add(z.m - z.h);
    br.add(z.m);
    br.add(z.m + z.h);
  }
  for (const c of cross) {
    br.add(c.s - c.hw);
    br.add(c.s + c.hw);
  }
  const breaks = [...br].sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > 0.02);
  const where = whereIs(st, geo);
  return {
    st,
    ver,
    path,
    L,
    ext,
    geo,
    where,
    area: areaOf({ path, L, bl, where }, geo),
    secs,
    cross,
    bl,
    layout,
    breaks,
    zones,
    inCross: s => cross.find(c => Math.abs(s - c.s) < c.hw),
  };
}
