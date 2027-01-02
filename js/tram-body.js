// The outside of the light rail vehicle: flat sides with crisp shoulders, panels with real seams, glass set into black frames, and a
// shaped cab. Each side is a sheet marked out in rectangles. A rectangle has a material, a colour and a depth, and wherever two depths
// meet a small wall is made, so that seams, doors, lamps and grilles are cut into the body and catch the light at their edges.
// Metres; x across, y up, z along the tram, the nose towards +z. Nothing here is copied from a maker's drawing.
import * as T from 'three';

export const HW = 1.325; // half the width
export const TOP = 3.25; // top edge of the panels that hide the roof equipment
export const DECK = 2.94; // the roof itself, between them
export const COL = {
  yellow: '#e9c90c', white: '#d3d7d6', skirt: '#33383b', black: '#101213', seal: '#0b0c0d', frame: '#15181a', roof: '#8e9596', steel: '#9da4a7',
};

const line = l => v => {
  let i = 1;
  while (i < l.length - 1 && v > l[i][0]) i++;
  const [a, p] = l[i - 1], [c, q] = l[i];
  return p + ((q - p) * Math.max(0, Math.min(1, (v - a) / (c - a))));
};
/** how far out the side is at height y: a tucked-in skirt, an upright flank, glass that leans in a little, then a shoulder */
const SIDE = [[0.2, 1.262], [0.42, 1.3], [1.04, HW], [2.44, 1.283], [2.66, 1.276], [2.72, 1.262], [3.2, 1.168], [TOP, 1.14]];
export const side = line(SIDE);
/** how far forward the nose reaches at height y, in the middle: a short bumper, an upright chin, a raked windscreen and a brow */
const NOSE = [[0.2, 4.0], [0.42, 4.1], [0.74, 4.19], [1.04, 4.17], [2.4, 3.72], [2.72, 3.58], [3.2, 3.2], [TOP, 3.1]];
const nose = line(NOSE);
const FROM = 2.4; // where the cab starts to narrow
const BOW = 0.1;
const SPLIT = [0.42, 0.6]; // the corner between the side and the face lies between these

/** the point at t round the nose, 0 on the side to 1 in the middle of the face, at height y */
function round(t, y) {
  const x0 = side(y), f = nose(y), k = x0 - line([[0.2, 0.2], [1.04, 0.2], [2.72, 0.3], [TOP, 0.34]])(y); // k: how far out the corner is
  const K = [k, f - BOW * k * k - 0.1], A = [x0, FROM], out = 0.05; // the side bulges by this much on its way to the corner
  const flank = u => [A[0] + (K[0] - A[0]) * u + out * 4 * u * (1 - u), A[1] + (K[1] - A[1]) * u];
  const face = u => [K[0] * (1 - u), f - BOW * (K[0] * (1 - u)) ** 2 - 0.1 * (1 - u) ** 4];
  const [a, b] = SPLIT, ua = 0.8, ub = 0.16;
  if (t <= a) return flank((t / a) * ua);
  if (t >= b) return face(ub + ((t - b) / (1 - b)) * (1 - ub));
  const p = flank(ua), q = face(ub), u = (t - a) / (b - a), v = 1 - u;
  return [0, 1].map(i => v * v * p[i] + 2 * u * v * K[i] + u * u * q[i]);
}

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
      const [x, y, z] = P[i], low = Math.max(0, 1 - (y - 0.2) / 0.7) ** 1.8 * (0.2 + 0.14 * grain(x > 0 ? 1 : 2, 0, Math.round(z * 4)));
      const k = m === 'trampane' || m === 'gloss' ? c : // lamps are found by their exact colour, see glow.js
        c.clone().lerp(DUST, Math.min(0.6, low + (y > 3.1 ? 0.12 : 0)));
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
  /** a thin gap between two panels: w wide, upright at a */
  seam(a, y0, y1, w = 0.009, d = 0.012) {
    return this.put(a - w / 2, a + w / 2, y0, y1, { m: 'gloss', c: COL.seal, d });
  }
  ledge(y, a0 = this.a0, a1 = this.a1, w = 0.009, d = 0.012) {
    return this.put(a0, a1, y - w / 2, y + w / 2, { m: 'gloss', c: COL.seal, d });
  }
  /** lay it on both sides of the body. at(a, y): [x, z] on the surface for the left side */
  lay(S, at) {
    const near = l => [...l].sort((p, q) => p - q).filter((v, i, L) => !i || v - L[i - 1] > 1e-5);
    const A = near([this.a0, this.a1, ...this.cuts, ...this.marks.flatMap(m => [m[0], m[1]])]);
    const Y = near([...SIDE.map(q => q[0]), ...(this.round ? NOSE.map(q => q[0]) : []), ...this.marks.flatMap(m => [m[2], m[3]])]);
    const look = (i, j) => {
      const a = (A[i] + A[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2;
      for (let k = this.marks.length - 1; k >= 0; k--) {
        const [a0, a1, y0, y1, l] = this.marks[k];
        if (a > a0 && a < a1 && y > y0 && y < y1) return l;
      }
      return null;
    };
    const grid = A.slice(1).map((_, i) => Y.slice(1).map((_, j) => look(i, j)));
    const e = 1e-3;
    const normal = (a, y, up) => { // smooth along the body, crisp where its section has an edge
      const a0 = Math.max(this.a0, a - e), a1 = Math.min(this.a1, a + e), p = at(a0, y), q = at(a1, y), y0 = up > 0 ? y : y - e, y1 = up > 0 ? y + e : y, r = at(a, y0), s = at(a, y1);
      const u = [q[0] - p[0], 0, q[1] - p[1]], v = [s[0] - r[0], y1 - y0, s[1] - r[1]];
      const n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...n) || 1;
      const k = n[0] * r[0] + n[2] * 0.3 < 0 && n[0] * r[0] < -1e-6 ? -1 : 1;
      return n.map(c => (c / l) * k);
    };
    const point = (a, y, n, d) => {
      const [x, z] = at(a, y);
      return [x - n[0] * d, y - n[1] * d, z - n[2] * d];
    };
    for (const s of [1, -1]) {
      const flip = p => [p[0] * s, p[1], p[2]];
      for (let i = 0; i < A.length - 1; i++)
        for (let j = 0; j < Y.length - 1; j++) {
          const l = grid[i][j], [a0, a1, y0, y1] = [A[i], A[i + 1], Y[j], Y[j + 1]];
          if (l) {
            const C = [[a0, y0, 1], [a1, y0, 1], [a1, y1, -1], [a0, y1, -1]], N = C.map(c => normal(...c));
            S.quad(l.m, l.c, C.map((c, k) => flip(point(c[0], c[1], N[k], l.d || 0))), N.map(flip));
          }
          // the walls between this cell and the next ones along and up
          for (const [n, C, dir] of [
            [grid[i + 1]?.[j], [[a1, y0, 1], [a1, y1, -1]], 0],
            [grid[i][j + 1], [[a0, y1, -1], [a1, y1, -1]], 1],
          ]) {
            const last = dir ? j === Y.length - 2 : i === A.length - 2;
            if (last) continue;
            const d = l ? l.d || 0 : this.rim, e = n ? n.d || 0 : this.rim;
            if (Math.abs(d - e) < 1e-5 || (!l && !n)) continue;
            const hi = !l || (n && e <= d) ? n : l, N = C.map(c => normal(...c)); // the wall belongs to the one that stands out
            const P = [point(C[0][0], C[0][1], N[0], d), point(C[1][0], C[1][1], N[1], d), point(C[1][0], C[1][1], N[1], e), point(C[0][0], C[0][1], N[0], e)];
            const [x0, z0] = at(a0, y0), [x1, z1] = at(a1, y0), w = dir ? [0, 1, 0] : [x1 - x0, 0, z1 - z0].map(v => v / (Math.hypot(x1 - x0, z1 - z0) || 1));
            const k = d < e ? 1 : -1;
            const glass = hi.m === 'trampane' || hi.m === 'busglass';
            S.quad(glass || hi.m === 'gloss' ? 'plain' : hi.m, glass || hi.m === 'gloss' ? COL.seal : hi.c, P.map(flip), flip(w.map(v => v * k)));
          }
        }
    }
  }
}
const Y = { m: 'trampaint', c: COL.yellow }, W = { m: 'trampaint', c: COL.white }, K = { m: 'gloss', c: COL.black }, SK = { m: 'plain', c: COL.skirt }, G = { m: 'trampane', c: '#ffffff', d: 0.016 };

/** lower panels, a band of dark glass and the yellow panels in front of the roof gear, from a0 to a1, with seams about every 1.45 m */
function flank(k, a0, a1, doors, grille = []) {
  k.put(a0, a1, 0.2, 0.42, { ...SK, d: 0.014 }).put(a0, a1, 0.42, 1.04, W).put(a0, a1, 1.04, 2.66, { ...K, d: 0.01 }).put(a0, a1, 2.66, 2.72, { ...K, d: 0.01 }).put(a0, a1, 2.72, TOP, Y);
  k.ledge(1.04, a0, a1, 0.014, 0.02);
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
      k.put(u + 0.055, v - 0.055, 1.13, 2.36, G); // the pane, inside a black printed border
      if (w > 0.9) k.put(u + 0.055, v - 0.055, 2.05, 2.062, { ...K, d: 0.014 }); // the opening light at the top
      if (i) k.seam(u, 0.2, 2.66);
    }
  }
  const n = Math.max(1, Math.round((a1 - a0) / 1.45));
  for (let i = 1; i < n; i++) k.seam(a0 + ((a1 - a0) * i) / n, 2.72, TOP);
  for (const [p, q] of grille) {
    k.put(p, q, 2.84, 3.1, { ...K, d: 0.03 });
    for (let y = 2.855; y < 3.09; y += 0.034) k.put(p + 0.015, q - 0.015, y, y + 0.014, { m: 'gloss', c: '#2b2f31', d: 0.006 });
  }
}
/** a doorway with leaves set back into it. half: half its width; leaves: one or two */
function door(k, z, half, leaves = 2) {
  k.put(z - half, z + half, 0.3, 2.66, { m: 'gloss', c: COL.seal, d: 0.035 }); // the opening, seen as a dark line round the leaves
  k.put(z - half, z + half, 0.2, 0.3, SK).put(z - half + 0.02, z + half - 0.02, 0.3, 0.335, { m: 'plain', c: COL.steel, d: -0.02 }); // the sill reaches out to the platform
  k.put(z - half, z + half, 2.45, 2.66, { ...K, d: 0.008 }).put(z - 0.3, z + 0.3, 2.5, 2.515, { m: 'gloss', c: '#8a2018', d: 0.004 }); // lamp that flashes as they close
  const w = (half * 2 - 0.03) / leaves;
  for (let i = 0; i < leaves; i++) {
    const a = z - half + 0.015 + i * w + 0.008, b = a + w - 0.016;
    k.put(a, b, 0.36, 2.43, { ...Y, d: 0.026 }).put(a + 0.075, b - 0.075, 0.9, 2.34, { ...K, d: 0.022 }).put(a + 0.1, b - 0.1, 0.925, 2.315, { ...G, d: 0.03 });
  }
  for (const e of [-1, 1]) k.put(z + e * (half + 0.03) - 0.02, z + e * (half + 0.03) + 0.02, 0.42, 2.66, { ...Y, d: 0 }); // bright posts mark the door
  const a = z + half + 0.085; // the button to open it
  k.put(a - 0.035, a + 0.035, 1.2, 1.31, { ...K, d: -0.006 }).put(a - 0.018, a + 0.018, 1.235, 1.271, { m: 'gloss', c: '#c8d6c4', d: -0.01 });
}
/** the skirt rises over a pair of wheels */
const arch = (k, z, half = 0.98) => k.put(z - half, z + half, 0.2, 0.36, null).put(z - half - 0.02, z + half + 0.02, 0.36, 0.385, { ...SK, d: 0 });

/** roof, the inner faces of the side panels, and a dark frame with a doorway at each open end */
function closed(S, a0, a1, ends) {
  const t = side(TOP) - 0.045, up = [0, 1, 0];
  for (const s of [-1, 1]) {
    S.quad('trampaint', COL.yellow, [[s * side(TOP), TOP, a0], [s * side(TOP), TOP, a1], [s * t, TOP, a1], [s * t, TOP, a0]], up);
    S.quad('plain', '#5b6163', [[s * t, TOP, a0], [s * t, TOP, a1], [s * t, DECK, a1], [s * t, DECK, a0]], [-s, 0, 0]);
  }
  S.quad('plain', COL.roof, [[-t, DECK, a0], [-t, DECK, a1], [0, DECK + 0.03, a1], [0, DECK + 0.03, a0]], [-0.03, 1, 0]);
  S.quad('plain', COL.roof, [[t, DECK, a0], [t, DECK, a1], [0, DECK + 0.03, a1], [0, DECK + 0.03, a0]], [0.03, 1, 0]);
  for (const [z, d] of ends) {
    const n = [0, 0, d], rows = SIDE.map(q => q[0]), in_ = 0.2;
    for (const s of [-1, 1]) for (let i = 0; i < rows.length - 1; i++) {
      const [y0, y1] = [rows[i], rows[i + 1]];
      S.quad('gloss', COL.frame, [[s * side(y0), y0, z], [s * side(y1), y1, z], [s * (side(y1) - in_), y1, z], [s * (side(y0) - in_), y0, z]], n);
    }
    S.quad('gloss', COL.frame, [[-1.1, 2.5, z], [1.1, 2.5, z], [1.1, TOP - 0.04, z], [-1.1, TOP - 0.04, z]], n);
    S.quad('gloss', COL.frame, [[-1.1, 0.24, z], [1.1, 0.24, z], [1.1, 0.34, z], [-1.1, 0.34, z]], n);
  }
}
/** the folds of the bellows from z0 to z1 */
function bellows(S, z0, z1) {
  const ring = k => [[0.3, 1.2], [0.5, 1.235], [1.04, 1.25], [2.44, 1.21], [2.8, 1.17], [2.98, 1.06], [3.06, 0.9], [3.08, 0]].map(([y, x]) => [Math.max(0, x - k * (x ? 1 : 0)), y - (y > 2.9 ? k : 0)]);
  const n = Math.max(2, Math.round(Math.abs(z1 - z0) / 0.036)), R = [...Array(n + 1)].map((_, i) => ({ z: z0 + ((z1 - z0) * i) / n, q: ring(i % 2 ? 0.055 : 0) }));
  for (let i = 0; i < n; i++) for (let j = 0; j < R[0].q.length - 1; j++) for (const s of [-1, 1]) {
    const a = R[i], b = R[i + 1], P = [[a.q[j], a.z], [b.q[j], b.z], [b.q[j + 1], b.z], [a.q[j + 1], a.z]].map(([p, z]) => [s * p[0], p[1], z]);
    const dx = a.q[j + 1][0] - a.q[j][0], dy = a.q[j + 1][1] - a.q[j][1], l = Math.hypot(dx, dy), t = (i % 2 ? 1 : -1) * Math.sign(z1 - z0);
    const N = [(s * dy / l) * 0.55, (-dx / l) * 0.55, -t * 0.83];
    S.quad('plain', i % 2 ? '#1d2022' : '#272b2d', P, N);
  }
}
const SET = 0.24; // the body stops this far before the end of a part, and the bellows take over

/** a part between two others. doors: [[z, half width], ...]; wheels: where its bogie is, if it has one */
export function middle(S, len, doors, { wheels, grille } = {}) {
  const h = len / 2 - SET, k = new Skin(-h, h);
  flank(k, -h, h, doors, grille);
  for (const d of doors) door(k, ...d);
  if (wheels !== undefined) arch(k, wheels);
  k.lay(S, (z, y) => [side(y), z]);
  closed(S, -h, h, [[-h, -1], [h, 1]]);
  for (const e of [-1, 1]) bellows(S, e * h, e * (len / 2 + 0.07));
}

const LAMPS = [0.696, 0.759];
/** a round headlamp at t, y on the nose: a bright rim, a bowl that mirrors, and the lens in the middle of it */
function lamp(S, t, y, s, lens) {
  const e = 0.01, [x, z] = round(t, y), [a, b] = round(t - e, y), [c, d] = round(t + e, y), l = Math.hypot(c - a, d - b), n = [(d - b) / l, 0, -(c - a) / l], u = [n[2], 0, -n[0]];
  const at = (r, k, deep) => { const q = (k / 20) * 2 * Math.PI, p = Math.cos(q) * r, h = Math.sin(q) * r; return [(x + u[0] * p - n[0] * deep) * s, y + h, z + u[2] * p - n[2] * deep] };
  const out = (k, lean) => { const q = (k / 20) * 2 * Math.PI, p = Math.cos(q) * lean, f = Math.sqrt(1 - lean * lean); return [(u[0] * p + n[0] * f) * s, Math.sin(q) * lean, u[2] * p + n[2] * f] };
  // [from radius, depth, to radius, depth, colour, how far the surface leans outwards]
  for (const [r0, d0, r1, d1, col, lean] of [[0.06, 0.07, 0.058, 0.02, '#2a2e30', 0.95], [0.058, 0.02, 0.051, 0.02, '#d5dadb', 0.2], [0.051, 0.02, 0.03, 0.058, '#c3c9cb', -0.75], [0.03, 0.05, 0.022, 0.036, lens, 0.6], [0.022, 0.036, 0, 0.032, lens, 0.15]])
    for (let k = 0; k < 20; k++) S.quad('gloss', col, [at(r0, k, d0), at(r0, k + 1, d0), at(r1, k + 1, d1), at(r1, k, d1)], [out(k, lean), out(k + 1, lean), out(k + 1, lean), out(k, lean)]);
}

/** the end with the driver. back: where the part behind it starts */
export function front(S, back, doors, wheels, rear) {
  const WHITE = rear ? '#c9cfd0' : '#f6f8f6', RED = rear ? '#b21d18' : '#8e1b17'; // white light ahead and red behind: the others are off
  const a = back + SET, k = new Skin(a, FROM), B = 1.0; // B: where the roof gear ends and the cab's own roof begins
  flank(k, a, FROM, doors, [[-3.1, -1.9]]);
  for (const d of doors) door(k, ...d);
  arch(k, wheels);
  k.seam(FROM - 0.02, 0.2, TOP);
  k.lay(S, (z, y) => [side(y), z]);
  closed(S, a, B, [[a, -1]]);
  bellows(S, a, back - 0.07);

  const n = new Skin(0, 1, [...Array(25).keys()].map(i => i / 24));
  n.round = true;
  n.put(0, 1, 0.2, 0.42, { ...SK, d: 0.016 }).put(0, 1, 0.42, 1.04, W).put(0, 1, 1.04, 2.72, { ...K, d: 0.01 }).put(0, 1, 2.72, TOP, Y);
  n.put(0.4, 1, 0.42, 1.04, Y).put(0.4, 0.6, 1.04, 2.72, Y); // the yellow frame round the face
  n.ledge(1.04, 0, 0.4, 0.014, 0.02).ledge(0.42, 0, 1, 0.012, 0.02).ledge(2.72, 0, 0.4, 0.012, 0.022);
  n.put(0.035, 0.36, 1.13, 2.36, G); // the driver's side window
  n.put(0.6, 1, 1.02, 2.74, { m: 'gloss', c: COL.seal, d: 0.02 }).put(0.612, 1, 1.035, 2.725, { ...K, d: 0.008 }).put(0.65, 1, 1.13, 2.34, { ...G, d: 0.014 }); // the windscreen, in its seal
  n.put(0.69, 1, 2.42, 2.67, { ...G, d: 0.014 }); // the destination stands behind this
  // one clear cover over each group of lamps, in a dark bezel. What is under it is set 7 cm into the body
  n.put(0.615, 0.9, 0.7, 0.91, { ...K, d: 0.014 }).put(0.622, 0.893, 0.712, 0.898, { ...G, d: 0.006 });
  const w = new Skin(0.6, 0.915, [...Array(8).keys()].map(i => 0.62 + i * 0.035));
  w.round = true;
  w.rim = 0.012;
  w.put(0.61, 0.905, 0.69, 0.92, { m: 'plain', c: '#1a1d1f', d: 0.075 });
  const block = (t0, t1, c, ribs) => { // a lamp made of upright bars, so it has some depth
    w.put(t0 - 0.004, t1 + 0.004, 0.728, 0.852, { m: 'gloss', c: '#8d9496', d: 0.05 });
    for (let k = 0; k < ribs; k++) w.put(t0 + ((t1 - t0) * (k + 0.1)) / ribs, t0 + ((t1 - t0) * (k + 0.9)) / ribs, 0.736, 0.844, { m: 'gloss', c, d: 0.036 });
  };
  block(0.634, 0.658, RED, 2);
  block(0.808, 0.868, '#e59a2c', 4);
  w.put(0.634, 0.868, 0.868, 0.88, { m: 'gloss', c: WHITE, d: 0.03 }); // daytime lamp
  w.lay(S, round);
  for (const t of LAMPS) for (const s of [-1, 1]) lamp(S, t, 0.79, s, WHITE);
  n.put(0.615, 1, 0.56, 0.569, { m: 'gloss', c: COL.seal, d: 0.01 }).seam(0.935, 0.42, 0.56, 0.008); // the lid over the coupler
  n.put(0.6, 1, 2.965, 2.977, { m: 'gloss', c: COL.seal, d: 0.01 });
  n.lay(S, round);

  // the cab's own roof, in one piece with the brow
  const rim = [[side(TOP), B], ...[...Array(25).keys()].map(i => round(i / 24, TOP))], lift = x => TOP + 0.05 * (1 - (x / side(TOP)) ** 2);
  for (let i = 0; i < rim.length - 1; i++) {
    const [x0, z0] = rim[i], [x1, z1] = rim[i + 1];
    for (let j = 0; j < 8; j++) {
      const u = (j / 8) * 2 - 1, v = ((j + 1) / 8) * 2 - 1, at = (x, z, w) => [x * w, lift(x * w) - (z > 2.7 ? 0.05 * (1 - (x * w / side(TOP)) ** 2) * Math.min(1, (z - 2.7) / 0.4) : 0), z], N = w => [0.09 * w, 1, 0];
      S.quad('trampaint', j === 0 || j === 7 ? COL.yellow : '#3b4043', [at(x0, z0, u), at(x0, z0, v), at(x1, z1, v), at(x1, z1, u)], [N(u), N(v), N(v), N(u)]);
    }
  }
  for (let j = 0; j < 8; j++) {
    const x = (j / 4 - 1) * side(TOP), w = ((j + 1) / 4 - 1) * side(TOP);
    S.quad('trampaint', '#3b4043', [[x, DECK, B], [w, DECK, B], [w, lift(w), B], [x, lift(x), B]], [0, 0, -1]);
  }
}
/** the face of the cab, for things that lie on it: how far forward it is at x, y */
export const faceAt = (x, y) => nose(y) - BOW * x * x;
