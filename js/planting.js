// Low planting: grasses, sedges, leafy perennials, flowers, small shrubs, and the ferns and trailing plants on balconies.
// Every leaf is a narrow strip of triangles. Each plant has a lighter version (_lo) with fewer, wider leaves for the distance.
import * as T from 'three';
const GOLD = 2.39996, V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
const rand = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
export class Green {
  p = []; n = []; c = [];
  constructor(seed) { this.r = rand(seed * 7919 + 3) }
  /** a leaf from `a` along `d`, l long and w wide, bending down by `droop`, in k pieces; f = how the width runs from base to tip; shade = [base, tip] brightness */
  leaf(a, d, l, w, k, droop, col, shade = [.55, 1], f = t => 1 - t) {
    const q = .8 + this.r() * .4, side = V().crossVectors(d, UP); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); const P = [], v = d.clone().normalize(), at = a.clone(); for (let i = 0; i <= k; i++) { P.push([at.clone(), Math.max(0, f(i / k)) * w / 2, i / k]); v.y -= droop / k; v.normalize(); at.addScaledVector(v, l / k) }
    const put = ([c, h, t], s, n) => { this.p.push(c.x + side.x * h * s, c.y + side.y * h * s, c.z + side.z * h * s); this.n.push(n.x, n.y, n.z); const b = (shade[0] + (shade[1] - shade[0]) * t) * q; this.c.push(col[0] * b, col[1] * b, col[2] * b) };
    for (let i = 0; i < k; i++) { const A = P[i], B = P[i + 1], n = V().crossVectors(side, B[0].clone().sub(A[0])).normalize(); if (n.y < 0) n.negate(); n.multiplyScalar(.65).addScaledVector(UP, .45).normalize(); if (A[1] > 1e-5) { put(A, -1, n); put(A, 1, n); put(B, B[1] > 1e-5 ? 1 : 0, n) } if (B[1] > 1e-5) { put(A, -1, n); put(B, 1, n); put(B, -1, n) } } return at;
  }
  /** a stalk with three sides, bending over by `lean`: a flat one would vanish when seen along its edge. Returns [its tip, the way it points there] */
  stem(a, d, l, w, k, lean, col) {
    const v = d.clone().normalize();
    const at = a.clone();
    let last = null;
    for (let i = 0; i <= k; i++) {
      const side = V().crossVectors(v, V(0, 0, 1)).normalize();
      const up = V().crossVectors(side, v);
      const r = w * (1 - 0.4 * i / k) / 2;
      const ring = [0, 1, 2].map(j => {
        const n = side.clone().multiplyScalar(Math.cos(j * 2.0944)).addScaledVector(up, Math.sin(j * 2.0944));
        return [at.clone().addScaledVector(n, r), n];
      });
      const shade = 0.6 + 0.4 * i / k;
      if (last)
        for (let j = 0; j < 3; j++) {
          const [A, B, C, D] = [last[j], last[(j + 1) % 3], ring[j], ring[(j + 1) % 3]];
          for (const [q, n] of [A, C, B, B, C, D]) {
            this.p.push(q.x, q.y, q.z);
            this.n.push(n.x, n.y + 0.3, n.z);
            this.c.push(col[0] * shade, col[1] * shade, col[2] * shade);
          }
        }
      last = ring;
      if (i < k) {
        at.addScaledVector(v, l / k);
        v.y -= lean / k;
        v.normalize();
      }
    }
    return [at, v];
  }
  /** an open flower at the end of a stalk, tipped to face n: a cup of petals round a raised middle */
  daisy(at, n, size, petals, col, lo) {
    const a = V().crossVectors(n, V(0.3, 0.1, 1)).normalize();
    const b = V().crossVectors(n, a);
    const r = this.r;
    for (let j = 0; j < petals; j++) {
      const g = (j + (r() - 0.5) * 0.3) / petals * 6.283;
      const d = a.clone().multiplyScalar(Math.cos(g)).addScaledVector(b, Math.sin(g)).addScaledVector(n, 0.12 + r() * 0.3);
      this.leaf(at, d, size * (0.85 + r() * 0.3), size * (lo ? 0.95 : 0.56), lo ? 1 : 2, 0.25, col, [0.72, 1.08], lo ? t => (t ? 0.75 : 0.5) : t => (t ? (t < 0.6 ? 1 : 0.45) : 0.35));
    }
    const rim = size * 0.3;
    const top = at.clone().addScaledVector(n, size * 0.28);
    const m = lo ? 3 : 6;
    for (let j = 0; j < m; j++)
      for (const [q, h, sh] of [[top, n, 1.6], ...[j, j + 1].map(i => {
        const g = i / m * 6.283;
        const o = a.clone().multiplyScalar(Math.cos(g)).addScaledVector(b, Math.sin(g));
        return [at.clone().addScaledVector(o, rim).addScaledVector(n, size * 0.04), o.add(n), 0.9];
      })]) {
        this.p.push(q.x, q.y, q.z);
        this.n.push(h.x, h.y, h.z);
        this.c.push(0.07 * sh, 0.032 * sh, 0.012 * sh);
      }
  }
  /** a dark rounded middle, so the ground never shows between the leaves */
  core(R, H, col, m = 9) { const P = (i, j) => { const e = j / 3 * 1.5, a = i / m * 6.283; return [Math.cos(a) * Math.sin(e) * R, Math.cos(e) * H, Math.sin(a) * Math.sin(e) * R] }; for (let j = 0; j < 3; j++) for (let i = 0; i < m; i++) for (const t of j ? [[P(i, j), P(i + 1, j), P(i + 1, j + 1)], [P(i, j), P(i + 1, j + 1), P(i, j + 1)]] : [[P(0, 0), P(i + 1, 1), P(i, 1)]]) for (const v of t) { const l = Math.hypot(...v) || 1; this.p.push(...v); this.n.push(v[0] / l, .3 + v[1] / l, v[2] / l); this.c.push(...col) } }
  get geo() { const g = new T.BufferGeometry(), n = this.p.length / 3; g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); g.setIndex(new T.BufferAttribute(Uint16Array.from({ length: n }, (_, i) => i), 1)); return [{ g, m: 'foliage' }] }
}
const OVAL = t => t > .99 ? 0 : Math.sin(Math.PI * t ** .8), BLADE = t => t < .15 ? .7 + t * 2 : 1 - (t - .15) ** 2 * 1.38;
const pick = (r, a) => a[r() * a.length | 0];
/** arching blades from one root; heads = seed heads held above them */
function grass(lo, { n, h, w, out, droop, cols, heads = 0, head = [.3, .22, .11] }) { const G = new Green(n), r = G.r, N = Math.round(n * (lo ? .3 : 1)), W = w * (lo ? 2.6 : 1), K = lo ? 2 : 4;
  for (let i = 0; i < N; i++) { const a = i * GOLD, f = Math.sqrt((i + .5) / N), e = f * out + (r() - .5) * .2, d = V(Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)); G.leaf(V(Math.cos(a) * f * .07, 0, Math.sin(a) * f * .07), d, h * (.7 + r() * .5), W * (.8 + r() * .4), K, droop * (.5 + f * .8), pick(r, cols), [.42, 1.05], BLADE) }
  for (let i = 0; i < (lo ? heads * .5 : heads); i++) {
    const a = i * GOLD + 1, e = .1 + r() * .34, d = V(Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e));
    const [t, v] = G.stem(V(Math.cos(a) * .03, .02, Math.sin(a) * .03), d, h * (.95 + r() * .35), lo ? .012 : .0085, lo ? 2 : 4, .3, [.2, .19, .08]);
    // the head: small spikelets up the last of the stalk, so that it is never apart from it
    const n = lo ? 2 : 6;
    for (let j = 0; j < n; j++) G.leaf(t.clone().addScaledVector(v, (j / n - 1) * .15), v.clone().add(V((r() - .5) * .5, .1, (r() - .5) * .5)), lo ? .17 : .085, lo ? .026 : .013, 2, .4, head, [.8, 1.15], OVAL);
  }
  return G.geo }
/** a dome of small leaves, R wide and H high, with flowers standing above: daisies, spikes or none */
function mound(lo, { seed, n, R, H, leaf: [l, w], cols, flower, fn = 0, fcol }) { const G = new Green(seed), r = G.r, N = Math.round(n * (lo ? .27 : 1)), z = lo ? 1.9 : 1.12; G.core(R * .74, H * .78, cols.at(-1).map(v => v * .42), lo ? 6 : 9);
  for (let i = 0; i < N; i++) { const a = i * GOLD, f = Math.sqrt((i + .5) / N), e = f * 1.5, s = .62 + r() * .42, x = Math.cos(a) * Math.sin(e), y = Math.cos(e), q = Math.sin(a) * Math.sin(e), b = V(x * R * s, Math.max(.02, y * H * s + .03), q * R * s), t = a + (r() - .5) * 2.4; G.leaf(b, V(Math.cos(t) * (.5 + f * .5), .55 - f * .35 + (r() - .5) * .7, Math.sin(t) * (.5 + f * .5)), l * z * (.75 + r() * .5), w * z * (.8 + r() * .4), lo ? 2 : 3, .5, pick(r, cols), [(.35 + .5 * s) * (.6 + .4 * y), (.45 + .55 * s) * (.72 + .36 * y)], OVAL) }
  for (let i = 0; i < (lo ? fn * .6 : fn); i++) { const a = i * GOLD + .7, f = Math.sqrt((i + .5) / (lo ? fn * .6 : fn)), b = V(Math.cos(a) * f * R * .85, H * (1 - f * f * .55) * .9, Math.sin(a) * f * R * .85), d = V(Math.cos(a) * f * .35, 1, Math.sin(a) * f * .35), c = pick(r, fcol);
    // from well inside the leaves, up and out to just above them
    const q = V(b.x * .5, H * .35, b.z * .5), up = V(b.x * .95, H * (1 - f * f * .42) + .05 + r() * .09, b.z * .95).sub(q);
    if (flower === 'daisy') {
      const [t, v] = G.stem(q, up, up.length(), lo ? .009 : .006, 1, 0, [.09, .15, .04]);
      G.daisy(t, V(v.x * .8 + (r() - .5) * .9, .75, v.z * .8 + (r() - .5) * .9).normalize(), .034, lo ? 4 : 9, c, lo);
    }
    else { const h = .17 + r() * .12; G.stem(q, b.clone().addScaledVector(d, h).sub(q), b.clone().addScaledVector(d, h).sub(q).length(), .006, 1, 0, [.09, .14, .05]); const K = lo ? 2 : 9; for (let j = 0; j < K; j++) { const t = (j + .5) / K, g = j * GOLD, o = b.clone().addScaledVector(d, h * (.25 + t * .8)); lo ? G.leaf(b.clone().addScaledVector(d, h * .25), d, h * .85, .034, 2, j ? .1 : 0, c, [.8, 1.1], OVAL) : G.leaf(o, V(Math.cos(g), .6, Math.sin(g)), .03 * (1.25 - t * .7), .018, 1, .2, c, [.75, 1.1], () => .8) } } } return G.geo }
/** fern: arching stalks with leaflets down both sides; hang > 0 adds shoots trailing over the edge towards +z */
function fern(lo, { seed, n, h, hang = 0, cols }) { const G = new Green(seed), r = G.r, K = lo ? 5 : 12, spray = (a, d, l, droop, w0, k) => { const v = d.clone().normalize(), at = a.clone(), c = pick(r, cols); for (let i = 0; i < k; i++) { const t = (i + .5) / k, s = V().crossVectors(v, UP).normalize(); for (const g of [-1, 1]) G.leaf(at, s.clone().multiplyScalar(g).addScaledVector(v, .45), w0 * Math.sin(Math.PI * (.14 + t * .84)) + .015, w0 * (lo ? .8 : .33), 2, .55, c, [.6 + t * .2, .85 + t * .25], OVAL); v.y -= droop / k; v.normalize(); at.addScaledVector(v, l / k) } };
  for (let i = 0; i < n; i++) { const a = i * GOLD, f = Math.sqrt((i + .5) / n), e = .15 + f * .8; spray(V(Math.cos(a) * .05, 0, Math.sin(a) * .05), V(Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)), h * (.75 + r() * .45), 1.5, h * .22, K) }
  for (let i = 0; i < hang; i++) spray(V((i + .5) / hang * .7 - .35, .02, .08), V((r() - .5) * .5, .35, 1), .45 + r() * .5, 3.2, .05, lo ? 4 : 10); return G.geo }
const DEEP = [[.035, .075, .02], [.045, .09, .024], [.05, .085, .03]], FRESH = [[.07, .125, .028], [.085, .14, .035], [.06, .115, .03]], BLUE = [[.06, .1, .06], [.075, .115, .07]], STRAW = [[.13, .145, .05], [.17, .165, .065], [.1, .13, .04]];
const KINDS = {
  grass: l => grass(l, { n: 120, h: .62, w: .013, out: .75, droop: 1.15, cols: STRAW, heads: 14 }),
  sedge: l => grass(l, { n: 140, h: .4, w: .013, out: 1.15, droop: 1.3, cols: [...FRESH, [.1, .145, .04]] }),
  mound: l => mound(l, { seed: 3, n: 330, R: .33, H: .3, leaf: [.085, .055], cols: [...FRESH, ...DEEP] }),
  daisy: l => mound(l, { seed: 5, n: 260, R: .3, H: .34, leaf: [.1, .042], cols: [...DEEP, FRESH[2]], flower: 'daisy', fn: 20, fcol: [[.78, .46, .03], [.82, .54, .05]] }),
  spike: l => mound(l, { seed: 9, n: 260, R: .3, H: .3, leaf: [.08, .028], cols: BLUE, flower: 'spike', fn: 26, fcol: [[.17, .11, .42], [.24, .15, .5], [.13, .1, .36]] }),
  shrub: l => mound(l, { seed: 12, n: 520, R: .4, H: .6, leaf: [.095, .058], cols: DEEP }),
  fern: l => fern(l, { seed: 15, n: 13, h: .42, cols: [...FRESH, DEEP[1]] }),
  trail: l => fern(l, { seed: 21, n: 7, h: .3, hang: 9, cols: FRESH })
};
export const PLANTS = Object.keys(KINDS).map(k => 'plant_' + k);
export function planting() { const P = {}; for (const k in KINDS) { P['plant_' + k] = KINDS[k](0); P['plant_' + k + '_lo'] = KINDS[k](1) } return P }
