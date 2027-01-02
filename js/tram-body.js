// The outside of the light rail vehicle, after the official pictures of light rail on Dominion Road: one curved nose, dark glass that runs
// from the windscreen over the brow, a yellow band that frames the face and sweeps back along the edge of the roof, and pale sides. Its face leans back and the cab narrows towards it.
// Each side is a sheet marked out in rectangles, bent to shape afterwards. A rectangle has a material, a colour and a depth, and wherever
// two depths meet a small wall is made, so that seams, doors, lamps and grilles are cut into the body and catch the light at their edges.
// Metres; x across, y up, z along the tram, the nose towards +z. v runs up the side and over the roof: it is the height up to BEND, and
// from there it goes round the shoulder to EDGE and across the top to CROWN. Nothing here is copied from a maker's drawing.
import * as T from 'three';
import { REACH, strokes } from './tram-art.js';

export const HW = 1.325; // half the width
export const DECK = 2.93; // the roof, where its equipment stands, between the shoulders
const BEND = 2.7, EDGE = 3.2, CROWN = 3.6, ROLL = 0.42; // ROLL: how high the shoulder is
export const COL = {
  yellow: '#e6cf0c', white: '#dbdfde', skirt: '#2c3134', black: '#101315', navy: '#0f1c26', seal: '#0b0c0d', frame: '#15181a', roof: '#8e9596', steel: '#9da4a7',
};

const line = l => v => {
  let i = 1;
  while (i < l.length - 1 && v > l[i][0]) i++;
  const [a, p] = l[i - 1], [c, q] = l[i];
  return p + ((q - p) * Math.max(0, Math.min(1, (v - a) / (c - a))));
};
/** the same through points, without corners */
const soft = l => v => {
  let i = 1;
  while (i < l.length - 1 && v > l[i][0]) i++;
  const [a, p] = l[i - 1], [c, q] = l[i], k = Math.max(0, Math.min(1, (v - a) / (c - a)));
  const slope = j => (j <= 0 || j >= l.length - 1 ? (j <= 0 ? (l[1][1] - l[0][1]) / (l[1][0] - l[0][0]) : (l[j][1] - l[j - 1][1]) / (l[j][0] - l[j - 1][0])) : (l[j + 1][1] - l[j - 1][1]) / (l[j + 1][0] - l[j - 1][0]));
  const s = slope(i - 1) * (c - a), e = slope(i) * (c - a), k2 = k * k, k3 = k2 * k;
  return (2 * k3 - 3 * k2 + 1) * p + (k3 - 2 * k2 + k) * s + (3 * k2 - 2 * k3) * q + (k3 - k2) * e;
};
const turn = v => (Math.min(1, Math.max(0, (v - BEND) / (EDGE - BEND))) * Math.PI) / 2;
const over = v => Math.max(0, (v - EDGE) / (CROWN - EDGE));
/** height */
export const high = v => (v <= BEND ? v : BEND + ROLL * Math.sin(turn(v)) + 0.05 * (1 - (1 - over(v)) ** 2));
/** how far out the side is: tucked in at the foot, gently curved, then round the shoulder */
const SIDE = soft([[0.2, 1.235], [0.45, 1.29], [1.05, HW], [1.9, 1.318], [BEND, 1.262]]);
export const side = v => (v <= BEND ? SIDE(v) : (SIDE(BEND) - 0.03 * Math.sin(turn(v)) - 0.31 * (1 - Math.cos(turn(v)))) * (1 - over(v)));
/** how far forward the nose reaches in the middle: a chin that tucks under, a windscreen that leans well back, then over the brow in one curve */
const NOSE = soft([[0.2, 3.66], [0.34, 3.9], [0.56, 4.09], [0.8, 4.19], [0.98, 4.18], [1.2, 4.09], [1.7, 3.83], [2.3, 3.49], [BEND, 3.24]]);
const nose = v => (v <= BEND ? NOSE(v) : NOSE(BEND) - 0.2 * Math.sin(turn(v)) - 0.42 * (1 - Math.cos(turn(v))) - 0.4 * over(v));
const FROM = 1.9; // where the nose starts
// seen from above, the nose is one curve with no corner in it: |x / half width| ^ P + |forward / length| ^ Q = 1
// and the whole cab narrows towards the face, so that the sides run in to meet it
const P = line([[0.2, 6], [1.1, 6], [BEND, 5.4], [CROWN, 3.6]]), Q = 2.4, TAPER = 0.25;
const plan = (f, v) => { // f: 0 in the middle of the face, a quarter turn at the side
  const X = side(v), L = nose(v) - FROM;
  const u = Math.max(0, Math.cos(f)) ** (2 / Q);
  return [X * Math.sin(f) ** (2 / P(v)) * (1 - TAPER * u ** 1.5), FROM + L * u];
};
const N = 900, tables = new Map();
const table = v => { // distance round the nose from the middle
  const k = Math.round(v * 1e5);
  if (!tables.has(k)) {
    const d = new Float64Array(N + 1);
    for (let i = 1, p = plan(0, v); i <= N; i++) {
      const q = plan(((i / N) ** 1.6 * Math.PI) / 2, v);
      d[i] = d[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]);
      p = q;
    }
    tables.set(k, d);
  }
  return tables.get(k);
};
const turned = (l, v) => { // the f that lies l metres from the middle
  const d = table(v);
  let a = 0, b = N;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (d[m] < l) a = m;
    else b = m;
  }
  return (((a + Math.min(1, Math.max(0, (l - d[a]) / (d[b] - d[a] || 1)))) / N) ** 1.6 * Math.PI) / 2;
};
const facing = (x, v) => { // the f of the point at x
  let a = 0, b = Math.PI / 2;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (plan(m, v)[0] < x) a = m;
    else b = m;
  }
  return a;
};
const reach = (x, v) => { // how far round the point at x is
  const f = facing(x, v), d = table(v), i = Math.min(N, ((f * 2) / Math.PI) ** (1 / 1.6) * N), a = Math.min(N - 1, Math.floor(i));
  return d[a] + (d[a + 1] - d[a]) * (i - a);
};
const SILL = 1, HEAD = 2.4, GLAZED = 2.74, BAND = 2.84; // foot and head of the glass, and where the yellow along the roof begins; GLAZED: the top of the windscreen, which has the destination behind it
/** the edge of the dark part of the face, one clean line from foot to roof */
const GLASS = line([[0.2, 0.74], [0.68, 0.81], [SILL, 0.835], [HEAD, 0.85], [BEND, 0.84]]);
const glass = v => (v > BEND ? side(v) * (GLASS(BEND) / side(BEND)) : GLASS(v));
/** how wide the yellow frame beside it is. At the top it sweeps back along the side */
const WIDE = soft([[0.2, 0.13], [1, 0.14], [1.8, 0.17], [2.4, 0.23], [BEND, 0.3]]), SWEEP = 0.34;
const frame = v => {
  const k = Math.min(1, Math.max(0, (v - (BAND - SWEEP)) / SWEEP)), s = WIDE(Math.min(v, BEND)) + 0.85 * (1 - Math.sqrt(1 - k * k));
  return Math.min(s, table(v)[N] - reach(glass(v), v) - 0.02) * (1 - over(v)) + 0.01 * over(v);
};
/** round the nose: a = 0 where it starts, 1 at the back of the yellow frame, 2 at the edge of the glass, 3 in the middle */
const along = (a, v) => {
  const g = reach(glass(v), v), f = g + frame(v), e = table(v)[N];
  return a < 1 ? e + (f - e) * a : a < 2 ? f + (g - f) * (a - 1) : g * (3 - a);
};
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l) };
const curved = {
  at: (a, v) => { const [x, z] = plan(turned(along(a, v), v), v); return [x, high(v), z] },
  n: (a, v) => {
    const l = along(a, v), f = turned(l, v), [x, z] = plan(f, v), e = 1e-3, h = 4e-3, end = table(v)[N];
    const s = plan(turned(Math.max(0, l - h), v), v), t = plan(turned(Math.min(end, l + h), v), v);
    const g = l < h ? [0, 0, 1] : l > end - h ? [1, 0, 0] : norm([s[1] - t[1], 0, t[0] - s[0]]);
    const v0 = Math.max(0.2, v - e), v1 = Math.min(CROWN - 1e-3, v + e), A = plan(f, v0), B = plan(f, v1), up = [B[0] - A[0], high(v1) - high(v0), B[1] - A[1]], go = [g[2], 0, -g[0]];
    const n = norm([go[1] * up[2] - go[2] * up[1], go[2] * up[0] - go[0] * up[2], go[0] * up[1] - go[1] * up[0]]);
    const back = n[0] * g[0] + n[2] * g[2] + n[1] * 0.5 * Math.sign(over(v) || turn(v)) < 0 ? -1 : 1, [b, c] = wave(x - z, v);
    return norm(n.map((q, i) => q * back + go[i] * b * 0.5 + (i === 1 ? c * 0.5 : 0)));
  },
};
/** no large panel is quite flat. It hardly shows in the panel, only in how the street bends in its reflection */
const wave = (z, v) => [0.006 * Math.sin(z * 4.1 + v * 1.7) + 0.004 * Math.sin(z * 9.3 - v * 3.1 + 1), 0.007 * Math.sin(v * 5.3 + z * 1.9) + 0.004 * Math.sin(v * 11 - z * 3.7)];
const straight = {
  at: (z, v) => [side(v), high(v), z],
  n: (z, v) => { const e = 1e-3, v0 = Math.max(0.2, v - e), v1 = Math.min(EDGE, v + e), n = norm([high(v1) - high(v0), side(v0) - side(v1), 0]), [a, b] = wave(z, v); return norm([n[0], n[1] + b, a]) },
};

/** triangles sorted by material */
export class Sheets {
  by = {};
  tri(m, col, P, N) {
    const o = (this.by[m] ||= { p: [], n: [], c: [] }), c = col.isColor ? col : new T.Color(col);
    const e = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-6;
    if (e(P[0], P[1]) || e(P[1], P[2]) || e(P[0], P[2])) return;
    const u = [0, 1, 2].map(i => P[1][i] - P[0][i]), v = [0, 1, 2].map(i => P[2][i] - P[0][i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const order = n[0] * N[0][0] + n[1] * N[0][1] + n[2] * N[0][2] < 0 ? [0, 2, 1] : [0, 1, 2];
    for (const i of order) {
      o.p.push(...P[i]);
      o.n.push(...N[i]);
      // road dirt low down and a little dust on top
      const [x, y, z] = P[i], low = Math.max(0, 1 - (y - 0.2) / 0.7) ** 1.8 * (0.08 + 0.06 * grain(x > 0 ? 1 : 2, 0, Math.round(z * 4)));
      const k = /^tram(pane|screen)$|^vpane$|^gloss$/.test(m) ? c : // lamps are found by their exact colour, see glow.js
        c.clone().lerp(DUST, Math.min(0.6, low + (y > 3.1 ? 0.04 : 0)));
      o.c.push(k.r, k.g, k.b);
    }
  }
  quad(m, col, [a, b, c, d], N) {
    const n = N.length === 4 && Array.isArray(N[0]) ? N : [N, N, N, N];
    this.tri(m, col, [a, b, c], [n[0], n[1], n[2]]);
    this.tri(m, col, [a, c, d], [n[0], n[2], n[3]]);
  }
  /** as parts of a prop. into: { material: a builder whose shapes join them } */
  parts(into = {}) {
    const out = [];
    for (const m of new Set([...Object.keys(this.by), ...Object.keys(into)])) {
      const s = this.by[m] || { p: [], n: [], c: [] }, g = into[m]?.geo(), p = [...s.p], n = [...s.n], c = [...s.c];
      const ix = [...Array(p.length / 3).keys()];
      if (g) {
        const o = p.length / 3;
        for (const v of g.index.array) ix.push(v + o);
        for (const v of g.attributes.position.array) p.push(v);
        for (const v of g.attributes.normal.array) n.push(v);
        for (const v of g.attributes.color.array) c.push(v);
      }
      const r = new T.BufferGeometry();
      r.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      r.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
      r.setAttribute('color', new T.Float32BufferAttribute(c, 3));
      r.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
      r.setIndex(ix);
      if (g?.userData.places) r.userData.places = g.userData.places;
      out.push({ g: r, m });
    }
    return out;
  }
}
const DUST = new T.Color('#6d6455');
const grain = (x, y, z) => {
  const s = Math.sin(x * 12.7 + y * 31.1 + z * 7.3) * 4375.5;
  return s - Math.floor(s);
};

/** one sheet marked out in rectangles [a0, a1, y0, y1, look], later ones over earlier ones. look: { m: material, c: colour, d: depth } or null for a hole */
export class Skin {
  marks = [];
  cuts = new Set();
  rim = 0.045; // how deep the edge of a hole is
  constructor(a0, a1, fine = []) {
    Object.assign(this, { a0, a1 });
    for (const a of fine) this.cuts.add(a);
  }
  put(a0, a1, y0, y1, look) {
    const a = Math.max(this.a0, a0), b = Math.min(this.a1, a1);
    if (b - a > 1e-4) this.marks.push([a, b, y0, y1, look]);
    return this;
  }
  /** the last few millimetres of a panel, rolled over towards a gap. a, v: which way it leans; whatever is there keeps its material */
  lip(a0, a1, v0, v1, a, v) {
    return this.put(a0, a1, v0, v1, { lean: [a, v] });
  }
  /** a thin gap between two panels: w wide, upright at a */
  seam(a, y0, y1, w = 0.009, d = 0.012) {
    const e = w / 2, r = 0.006;
    return this.lip(a - e - r, a - e, y0, y1, 1, 0).lip(a + e, a + e + r, y0, y1, -1, 0).put(a - w / 2, a + w / 2, y0, y1, { m: 'gloss', c: COL.seal, d });
  }
  ledge(y, a0 = this.a0, a1 = this.a1, w = 0.009, d = 0.012) {
    const e = w / 2, r = 0.006;
    return this.lip(a0, a1, y - e - r, y - e, 0, 1).lip(a0, a1, y + e, y + e + r, 0, -1).put(a0, a1, y - w / 2, y + w / 2, { m: 'gloss', c: COL.seal, d });
  }
  /** lay it on both sides of the body. on: where each point of the sheet goes and which way it faces there, for the left side */
  lay(S, on) {
    const near = l => [...l].sort((p, q) => p - q).filter((v, i, L) => !i || v - L[i - 1] > 1e-5), rows = this.marks.flatMap(m => [m[2], m[3]]), lo = Math.min(...rows), hi = Math.max(...rows);
    const A = near([this.a0, this.a1, ...this.cuts, ...this.marks.flatMap(m => [m[0], m[1]])]);
    const V = near([...(on === curved ? ROUND : FLAT).filter(v => v > lo && v < hi), ...rows]);
    const look = (i, j) => {
      const a = (A[i] + A[i + 1]) / 2, v = (V[j] + V[j + 1]) / 2;
      let lean;
      for (let k = this.marks.length - 1; k >= 0; k--) {
        const [a0, a1, v0, v1, l] = this.marks[k];
        if (!(a > a0 && a < a1 && v > v0 && v < v1)) continue;
        if (!l?.lean) return lean && l ? { ...l, lean } : l;
        lean ||= l.lean;
      }
      return null;
    };
    const grid = A.slice(1).map((_, i) => V.slice(1).map((_, j) => look(i, j)));
    const X = A.map(a => V.map(v => on.at(a, v))), D = A.map(a => V.map(v => on.n(a, v)));
    const point = (i, j, d) => X[i][j].map((c, k) => c - D[i][j][k] * d);
    for (const s of [1, -1]) {
      const flip = p => [p[0] * s, p[1], p[2]];
      for (let i = 0; i < A.length - 1; i++)
        for (let j = 0; j < V.length - 1; j++) {
          const l = grid[i][j];
          if (l) {
            const C = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
            const U = l.lean && norm(X[i + 1][j].map((c, k) => c - X[i][j][k])), R = l.lean && norm(X[i][j + 1].map((c, k) => c - X[i][j][k]));
            const way = ([p, q]) => { // a rolled edge leans only on the side of the gap
              const n = D[p][q], [u, r] = l.lean || [0, 0], f = u ? (u > 0 ? p > i : p === i) : r > 0 ? q > j : q === j;
              return l.lean && f ? norm(n.map((c, k) => c + U[k] * u * 0.9 + R[k] * r * 0.9)) : n;
            };
            S.quad(l.m, l.c, C.map(c => flip(point(...c, l.d || 0))), C.map(c => flip(way(c))));
          }
          // the walls between this cell and the next ones along and up
          for (const [n, C, dir] of [
            [grid[i + 1]?.[j], [[i + 1, j], [i + 1, j + 1]], 0],
            [grid[i][j + 1], [[i, j + 1], [i + 1, j + 1]], 1],
          ]) {
            if (dir ? j === V.length - 2 : i === A.length - 2) continue;
            const d = l ? l.d || 0 : this.rim, e = n ? n.d || 0 : this.rim;
            if (Math.abs(d - e) < 1e-5 || (!l && !n)) continue;
            const top = !l || (n && e <= d) ? n : l, dull = top.m !== 'trampaint'; // the wall belongs to the one that stands out
            const w = norm(dir ? X[i][j + 1].map((c, k) => c - X[i][j][k]) : X[i + 1][j].map((c, k) => c - X[i][j][k])), k = d < e ? 1 : -1;
            S.quad(dull ? 'plain' : top.m, dull ? COL.seal : top.c, [point(...C[0], d), point(...C[1], d), point(...C[1], e), point(...C[0], e)].map(flip), flip(w.map(v => v * k)));
          }
        }
    }
  }
}
const steps = (a, b, n) => [...Array(n + 1)].map((_, i) => a + ((b - a) * i) / n);
const FLAT = [...steps(0.2, 1.04, 6), ...steps(1.04, BEND, 7), ...steps(BEND, EDGE, 8)];
const ROUND = [...steps(0.2, 1.04, 9), ...steps(SILL, SILL + 0.13, 6), ...steps(1.25, 2.4, 9), ...steps(BAND - SWEEP, BAND, 12), ...steps(BEND, EDGE, 12), ...steps(EDGE, CROWN - 0.004, 5)];
/** What it wears. side: the panels; over: the band above the windows; edge: the roof edge and the frame of the face; leaf: the doors; line: along the foot; art: artwork on the side.
 * rapid: the colours of Auckland's rapid transit. Auckland Transport's bus design guide names a paint matched to PMS 3005 and RAL 1003 signal yellow,
 * without saying where they go. The blue is lightened a little from that, towards photos of the buses and trains. */
const LIVERIES = {
  dominion: { side: COL.white, edge: COL.yellow },
  rapid: { side: '#1683d3', over: '#1683d3', edge: '#f7ba0b', leaf: '#f7ba0b', line: '#f7ba0b', art: '#e9edee' },
};
let wears, Y, W;
/** from here on, parts are made in this livery */
export function wear(name) {
  wears = LIVERIES[name] || LIVERIES.dominion;
  Y = { m: 'trampaint', c: wears.edge };
  W = { m: 'trampaint', c: wears.side };
}
wear();
const K = { m: 'gloss', c: COL.black }, B = { m: 'gloss', c: COL.navy }, SK = { m: 'plain', c: COL.skirt }, G = { m: 'trampane', c: '#ffffff', d: 0.016 };
const CLEAR = { m: 'vpane', c: '#ffffff' };
const above = () => (wears.over ? { m: 'trampaint', c: wears.over, d: 0.004 } : { ...B, d: 0.004 });
const shade = (c, n) => new T.Color(c).multiplyScalar(0.975 + 0.04 * grain(n, 3, 1));
const FOOT = 0.3, WAIST = 1.04, TOP = 2.46; // where the pale panels start and end, and where the dark band over the windows starts

/** pale panels, dark glass, a dark band over it and the yellow edge of the roof, from a0 to a1, with seams about every 1.45 m */
function flank(k, a0, a1, doors) {
  k.put(a0, a1, 0.2, FOOT, { ...SK, d: 0.02 }).put(a0, a1, FOOT, WAIST, W).put(a0, a1, WAIST, TOP, { ...K, d: 0.01 }).put(a0, a1, TOP, BAND, above()).put(a0, a1, BAND, EDGE, Y);
  for (let z = a0; z < a1; z += 0.24) k.cuts.add(z);
  const runs = [];
  let z = a0;
  for (const [d, half] of [...doors].sort((p, q) => p[0] - q[0])) {
    runs.push([z, d - half]);
    z = d + half;
  }
  runs.push([z, a1]);
  for (const [p, q] of runs) {
    if (q - p < 0.28) continue;
    const n = Math.max(1, Math.round((q - p) / 1.45)), w = (q - p) / n;
    for (let i = 0; i < n; i++) {
      const u = p + i * w, v = u + w;
      k.put(u + 0.045, v - 0.045, SILL + 0.02, HEAD, G); // the pane, inside a black printed border
      if (w > 0.9) k.put(u + 0.045, v - 0.045, 2.08, 2.092, { ...K, d: 0.014 }); // the opening light at the top
      k.put(u, v, FOOT, WAIST, { ...W, c: shade(W.c, u) }); // every panel was painted on its own
      if (w > 0.8) { // a lid that lifts for repairs, with its two catches
        k.ledge(0.9, u + 0.16, v - 0.16, 0.007, 0.014).seam(u + 0.16, 0.5, 0.9, 0.007, 0.014).seam(v - 0.16, 0.5, 0.9, 0.007, 0.014);
        for (const c of [0.3, 0.7]) k.put(u + w * c - 0.03, u + w * c + 0.03, 0.855, 0.875, { m: 'plain', c: '#70777a', d: 0.008 });
      }
      if (wears.line) k.put(u, v, FOOT, 0.37, { m: 'trampaint', c: wears.line });
      k.ledge(0.5, u, v, 0.012, 0.022); // the skirt below hangs on its own
      if (i) k.seam(u, 0.2, BAND, 0.013, 0.02);
    }
  }
  const n = Math.max(1, Math.round((a1 - a0) / 1.45)), w = (a1 - a0) / n;
  for (let i = 0; i < n; i++) {
    k.put(a0 + w * i, a0 + w * (i + 1), BAND, EDGE, { ...Y, c: shade(Y.c, a0 + i) });
    if (i) k.seam(a0 + w * i, BAND, EDGE);
    for (const e of [0.38, 0.62]) k.put(a0 + w * (i + e) - 0.11, a0 + w * (i + e) + 0.11, 3.01, 3.045, { m: 'gloss', c: COL.seal, d: 0.02 }); // air for what stands on the roof
  }
  k.ledge(WAIST, a0, a1, 0.012, 0.018).ledge(BAND, a0, a1, 0.01, 0.014);
}
/** a doorway with dark leaves, glass from top to bottom, set back into it. half: half its width; leaves: one or two */
function door(k, z, half, leaves = 2) {
  k.put(z - half, z + half, 0.28, TOP, { m: 'gloss', c: COL.seal, d: 0.04 }); // the opening, seen as a dark line round the leaves
  k.put(z - half, z + half, 0.2, 0.28, SK).put(z - half + 0.02, z + half - 0.02, 0.28, 0.315, { m: 'plain', c: COL.steel, d: -0.02 }); // the sill reaches out to the platform
  k.put(z - 0.3, z + 0.3, 2.5, 2.512, { m: 'gloss', c: '#8a2018', d: 0 }); // lamp that flashes as they close
  const w = (half * 2 - 0.03) / leaves;
  for (let i = 0; i < leaves; i++) {
    const a = z - half + 0.015 + i * w + 0.008, b = a + w - 0.016;
    k.put(a, b, 0.34, TOP - 0.02, wears.leaf ? { m: 'trampaint', c: wears.leaf, d: 0.026 } : { ...K, d: 0.026 }).put(a + 0.06, b - 0.06, 0.46, 2.38, { ...G, d: 0.032 });
  }
  const a = z + half + 0.075; // the button to open it
  k.put(a - 0.035, a + 0.035, 1.2, 1.31, { ...K, d: -0.006 }).put(a - 0.018, a + 0.018, 1.235, 1.271, { m: 'gloss', c: '#e0c915', d: -0.01 });
}
/** the skirt rises over a pair of wheels */
const arch = (k, z, half = 0.98) => k.put(z - half, z + half, 0.2, 0.33, null).put(z - half - 0.02, z + half + 0.02, 0.33, 0.352, { ...SK, d: 0 });

/** the roof between the shoulders, and a dark frame with a doorway at each open end */
function closed(S, a0, a1, ends) {
  const X = side(EDGE), t = X - 0.03, top = high(EDGE), up = [0, 1, 0];
  for (const s of [-1, 1]) {
    S.quad('trampaint', Y.c, [[s * X, top, a0], [s * X, top, a1], [s * t, top, a1], [s * t, top, a0]], up);
    S.quad('plain', '#4e5456', [[s * t, top, a0], [s * t, top, a1], [s * t, DECK, a1], [s * t, DECK, a0]], [-s, 0, 0]);
    S.quad('plain', COL.roof, [[s * t, DECK, a0], [s * t, DECK, a1], [0, DECK + 0.03, a1], [0, DECK + 0.03, a0]], [s * 0.03, 1, 0]);
  }
  for (const [z, d] of ends) {
    const n = [0, 0, d], rows = FLAT, inner = v => Math.min(side(v) - 0.03, 1.07);
    for (const s of [-1, 1]) for (let i = 0; i < rows.length - 1; i++) {
      const [v0, v1] = [rows[i], rows[i + 1]];
      S.quad('gloss', COL.frame, [[s * side(v0), high(v0), z], [s * side(v1), high(v1), z], [s * inner(v1), high(v1), z], [s * inner(v0), high(v0), z]], n);
    }
    S.quad('gloss', COL.frame, [[-1.07, 2.5, z], [1.07, 2.5, z], [1.07, 2.86, z], [-1.07, 2.86, z]], n);
    S.quad('gloss', COL.frame, [[-t, 2.86, z], [t, 2.86, z], [t, top - 0.03, z], [-t, top - 0.03, z]], n);
    S.quad('gloss', COL.frame, [[-1.07, 0.24, z], [1.07, 0.24, z], [1.07, 0.34, z], [-1.07, 0.34, z]], n);
  }
}
/** the folds of the bellows from z0 to z1 */
function bellows(S, z0, z1) {
  const ring = k => [[0.3, 1.19], [0.5, 1.23], [1.04, 1.26], [1.9, 1.255], [2.66, 1.205], [2.84, 1.17], [2.98, 1.09], [3.05, 0.92], [3.07, 0.6], [3.08, 0]].map(([y, x]) => [Math.max(0, x - k * (x ? 1 : 0)), y - (y > 2.9 ? k : 0)]);
  const n = Math.max(2, Math.round(Math.abs(z1 - z0) / 0.036)), R = [...Array(n + 1)].map((_, i) => ({ z: z0 + ((z1 - z0) * i) / n, q: ring(i % 2 ? 0.055 : 0) }));
  for (let i = 0; i < n; i++) for (let j = 0; j < R[0].q.length - 1; j++) for (const s of [-1, 1]) {
    const a = R[i], b = R[i + 1], P = [[a.q[j], a.z], [b.q[j], b.z], [b.q[j + 1], b.z], [a.q[j + 1], a.z]].map(([p, z]) => [s * p[0], p[1], z]);
    const dx = a.q[j + 1][0] - a.q[j][0], dy = a.q[j + 1][1] - a.q[j][1], l = Math.hypot(dx, dy), t = (i % 2 ? 1 : -1) * Math.sign(z1 - z0);
    const N = [(s * dy / l) * 0.55, (-dx / l) * 0.55, -t * 0.83];
    S.quad('plain', i % 2 ? '#1d2022' : '#272b2d', P, N);
  }
}
/** the artwork on both sides of a part. from: where the middle of the part lies along the vehicle; z0, z1: the stretch it may cover; clear: doorways */
export function artwork(S, from, z0, z1, clear = []) {
  if (!wears.art) return;
  const at = (z, v) => { // on the straight side, and on round the nose as far as its frame
    const l = table(v)[N] - (z - FROM), on = z <= FROM ? straight : null;
    if (on) return [on.at(z, v), on.n(z, v)];
    if (l < reach(glass(v), v) + frame(v) + 0.05) return null;
    const a = (table(v)[N] - l) / (table(v)[N] - reach(glass(v), v) - frame(v));
    return [curved.at(a, v), curved.n(a, v)];
  };
  const first = Math.floor((from + z0) / REACH), last = Math.floor((from + z1) / REACH);
  for (let k = first; k <= last; k++) for (const { width, points } of strokes()) for (let i = 1; i < points.length; i++) {
    const ends = [points[i - 1], points[i]].map(([u, v]) => [(k < 0 ? (k + 1) * REACH - u : k * REACH + u) - from, v]);
    if (ends.some(([z]) => z < z0 || z > z1 || clear.some(([c, half]) => Math.abs(z - c) < half + 0.02))) continue;
    const [p, q] = ends, l = Math.hypot(q[0] - p[0], q[1] - p[1]), e = [(-(q[1] - p[1]) / l) * width / 2, ((q[0] - p[0]) / l) * width / 2];
    const C = [[p[0] - e[0], p[1] - e[1]], [q[0] - e[0], q[1] - e[1]], [q[0] + e[0], q[1] + e[1]], [p[0] + e[0], p[1] + e[1]]].map(([z, v]) => at(z, v));
    if (C.includes(null)) continue;
    for (const s of [-1, 1]) {
      const flip = c => [c[0] * s, c[1], c[2]];
      S.quad('trampaint', wears.art, C.map(([c, n]) => flip(c.map((o, j) => o + n[j] * 0.003))), C.map(([, n]) => flip(n)));
    }
  }
}
const SET = 0.24; // the body stops this far before the end of a part, and the bellows take over

/** a part between two others. doors: [[z, half width], ...]; wheels: where its bogie is, if it has one */
export function middle(S, len, doors, { wheels } = {}) {
  const h = len / 2 - SET, k = new Skin(-h, h);
  flank(k, -h, h, doors);
  for (const d of doors) door(k, ...d);
  if (wheels !== undefined) arch(k, wheels);
  k.lay(S, straight);
  closed(S, -h, h, [[-h, -1], [h, 1]]);
  for (const e of [-1, 1]) bellows(S, e * h, e * (len / 2 + 0.07));
}

/** a round headlamp l metres from the middle of the face: a bright rim, a bowl that mirrors, and the lens in the middle of it */
function lamp(S, l, v, s, lens, R = 1) {
  const e = 0.01, [x, z] = plan(turned(l, v), v), [a, b] = plan(turned(l + e, v), v), [c, d] = plan(turned(l - e, v), v), m = Math.hypot(c - a, d - b), n = [(d - b) / m, 0, -(c - a) / m], u = [n[2], 0, -n[0]], y = high(v);
  const at = (r, k, deep) => { const q = (k / 20) * 2 * Math.PI, p = Math.cos(q) * r * R, h = Math.sin(q) * r * R; return [(x + u[0] * p - n[0] * deep) * s, y + h, z + u[2] * p - n[2] * deep] };
  const out = (k, lean) => { const q = (k / 20) * 2 * Math.PI, p = Math.cos(q) * lean, f = Math.sqrt(1 - lean * lean); return [(u[0] * p + n[0] * f) * s, Math.sin(q) * lean, u[2] * p + n[2] * f] };
  // [from radius, depth, to radius, depth, colour, how far the surface leans outwards]
  for (const [r0, d0, r1, d1, col, lean] of [[0.06, 0.07, 0.058, 0.02, '#2a2e30', 0.95], [0.058, 0.02, 0.052, 0.02, '#d5dadb', 0.2], [0.052, 0.02, 0.034, 0.055, '#c3c9cb', -0.75], [0.034, 0.05, 0.026, 0.034, lens, 0.6], [0.026, 0.034, 0, 0.029, lens, 0.15]])
    for (let k = 0; k < 20; k++) S.quad('gloss', col, [at(r0, k, d0), at(r0, k + 1, d0), at(r1, k + 1, d1), at(r1, k, d1)], [out(k, lean), out(k + 1, lean), out(k + 1, lean), out(k, lean)]);
}

/** the end with the driver. back: where the part behind it starts; rear: it is the last one, so its red lamps are lit */
export function front(S, back, doors, wheels, rear) {
  const a = back + SET, k = new Skin(a, FROM), WHITE = rear ? '#c9cfd0' : '#f6f8f6', RED = rear ? '#b21d18' : '#8e1b17';
  flank(k, a, FROM, doors);
  for (const d of doors) door(k, ...d);
  arch(k, wheels);
  k.lay(S, straight);
  closed(S, a, FROM, [[a, -1]]);
  bellows(S, a, back - 0.07);

  const n = new Skin(0, 3, [...steps(0, 1, 12), ...steps(1, 2, 7), ...steps(2, 2.5, 14), ...steps(2.5, 3, 6)]), end = CROWN - 0.004;
  n.put(0, 3, 0.2, 0.25, { ...SK, d: 0.02 }).put(0, 1, 0.25, WAIST, W).put(1, 2, 0.25, SILL, Y).put(2, 3, 0.25, SILL, { ...B, d: 0.006 }).put(0, 1, WAIST, TOP, { ...K, d: 0.01 }).put(0, 1, TOP, BAND, above()).put(0, 1, BAND, EDGE, Y).put(1, 2, SILL, EDGE, Y);
  n.put(2, 3, SILL, EDGE, { ...B, d: 0.004 }).put(0, 3, EDGE, end, { ...B, d: 0.004 });
  n.ledge(WAIST, 0, 1, 0.012, 0.018).ledge(BAND, 0, 1, 0.01, 0.014).put(0.994, 1.006, 0.25, WAIST, { m: 'gloss', c: COL.seal, d: 0.01 }).put(0, 0.004, 0.25, EDGE, { m: 'gloss', c: COL.seal, d: 0.01 });
  n.put(0.07, 0.95, SILL + 0.02, HEAD, G); // the driver's side window, which leans with the frame
  n.put(2, 2.022, SILL, EDGE, { m: 'gloss', c: COL.seal, d: 0.012 }).put(2.03, 3, SILL + 0.03, GLAZED, { ...G, m: 'tramscreen', d: 0.01 }).put(2.03, 2.33, 2.44, GLAZED, { ...K, d: 0.01 }).put(2.33, 3, 2.44, 2.475, { ...K, d: 0.01 }).put(2.33, 3, 2.695, GLAZED, { ...K, d: 0.01 }); // the windscreen, in its seal
  // a slim dark strip right across the face, with the lamps at both ends of it under one clear cover
  n.put(2, 3, 0.69, 0.875, { ...K, d: 0.012 }).put(2.02, 2.56, 0.702, 0.863, { ...CLEAR, d: 0.008 });
  // the lid over the coupler, the joints of the bumper beside it and the eyes for towing, so that the yellow is panels and not one sheet
  n.seam(2.45, 0.25, 0.69, 0.006, 0.014).ledge(0.43, 2, 2.45, 0.008, 0.016).ledge(0.62, 2.45, 3, 0.008, 0.016).ledge(0.36, 2.45, 3, 0.008, 0.016).ledge(0.935, 2, 3, 0.006, 0.012);
  n.put(2.22, 2.28, 0.33, 0.37, { m: 'gloss', c: COL.seal, d: 0.03 });
  if (wears.line) n.put(0, 1, 0.25, 0.37, { m: 'trampaint', c: wears.line });
  n.ledge(0.5, 0, 1, 0.01, 0.018).seam(0.5, 0.25, WAIST, 0.01, 0.016);
  const w = new Skin(1.98, 2.6, steps(1.98, 2.6, 10));
  w.rim = 0.014;
  w.put(1.99, 2.59, 0.69, 0.875, { m: 'plain', c: '#15181a', d: 0.075 });
  for (let i = 0; i < 3; i++) w.put(2.43 + i * 0.03, 2.453 + i * 0.03, 0.735, 0.83, { m: 'gloss', c: RED, d: 0.04 });
  const day = { m: 'gloss', c: rear ? '#aab2b6' : '#e6eefa', d: 0.024 }; // daytime lamp: along the top of the strip and down its outer end
  w.put(2.02, 2.44, 0.842, 0.863, day).put(2.02, 2.05, 0.705, 0.842, day);
  w.lay(S, curved);
  n.lay(S, curved);
  for (const s of [-1, 1]) { lamp(S, 0.755, 0.782, s, WHITE, 1.15); lamp(S, 0.6, 0.782, s, WHITE, 1.15) }

  // the step from the roof of the cab down to the one behind it
  const X = side(EDGE), m = 8;
  for (const s of [-1, 1]) for (let j = 0; j < m; j++) {
    const [v0, v1] = [EDGE + ((end - EDGE) * j) / m, EDGE + ((end - EDGE) * (j + 1)) / m];
    S.quad('plain', '#33393c', [[s * side(v0), DECK, FROM], [s * side(v1), DECK, FROM], [s * side(v1), high(v1), FROM], [s * side(v0), high(v0), FROM]], [0, 0, -1]);
  }
}
/** the face of the cab, for things that lie on it: how far forward it is at x, y */
export const faceAt = (x, y) => plan(facing(Math.abs(x), y), y)[1];
