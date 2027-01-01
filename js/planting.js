// Low planting: grasses, sedges, leafy perennials, flowers, small shrubs, and the ferns and trailing plants on balconies.
// Every leaf is a narrow strip of triangles. Each plant has a lighter version (_lo) with fewer, wider leaves for the distance.
import * as T from 'three';
const GOLD = 2.39996, V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
const rand = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
class Green {
  p = []; n = []; c = [];
  constructor(seed) { this.r = rand(seed * 7919 + 3) }
  /** a leaf from `a` along `d`, l long and w wide, bending down by `droop`, in k pieces; f = how the width runs from base to tip; shade = [base, tip] brightness */
  leaf(a, d, l, w, k, droop, col, shade = [.55, 1], f = t => 1 - t) {
    const q = .8 + this.r() * .4, side = V().crossVectors(d, UP); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); const P = [], v = d.clone().normalize(), at = a.clone(); for (let i = 0; i <= k; i++) { P.push([at.clone(), Math.max(0, f(i / k)) * w / 2, i / k]); v.y -= droop / k; v.normalize(); at.addScaledVector(v, l / k) }
    const put = ([c, h, t], s, n) => { this.p.push(c.x + side.x * h * s, c.y + side.y * h * s, c.z + side.z * h * s); this.n.push(n.x, n.y, n.z); const b = (shade[0] + (shade[1] - shade[0]) * t) * q; this.c.push(col[0] * b, col[1] * b, col[2] * b) };
    for (let i = 0; i < k; i++) { const A = P[i], B = P[i + 1], n = V().crossVectors(side, B[0].clone().sub(A[0])).normalize(); if (n.y < 0) n.negate(); n.multiplyScalar(.65).addScaledVector(UP, .45).normalize(); if (A[1] > 1e-5) { put(A, -1, n); put(A, 1, n); put(B, B[1] > 1e-5 ? 1 : 0, n) } if (B[1] > 1e-5) { put(A, -1, n); put(B, 1, n); put(B, -1, n) } } return at;
  }
  /** a dark rounded middle, so the ground never shows between the leaves */
  core(R, H, col, m = 9) { const P = (i, j) => { const e = j / 3 * 1.5, a = i / m * 6.283; return [Math.cos(a) * Math.sin(e) * R, Math.cos(e) * H, Math.sin(a) * Math.sin(e) * R] }; for (let j = 0; j < 3; j++) for (let i = 0; i < m; i++) for (const t of j ? [[P(i, j), P(i + 1, j), P(i + 1, j + 1)], [P(i, j), P(i + 1, j + 1), P(i, j + 1)]] : [[P(0, 0), P(i + 1, 1), P(i, 1)]]) for (const v of t) { const l = Math.hypot(...v) || 1; this.p.push(...v); this.n.push(v[0] / l, .3 + v[1] / l, v[2] / l); this.c.push(...col) } }
  get geo() { const g = new T.BufferGeometry(), n = this.p.length / 3; g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); g.setIndex(new T.BufferAttribute(Uint16Array.from({ length: n }, (_, i) => i), 1)); return [{ g, m: 'foliage' }] }
}
const OVAL = t => t > .99 ? 0 : Math.sin(Math.PI * t), BLADE = t => t < .15 ? .7 + t * 2 : 1 - (t - .15) ** 2 * 1.38;
const pick = (r, a) => a[r() * a.length | 0];
/** arching blades from one root; heads = seed heads held above them */
function grass(lo, { n, h, w, out, droop, cols, heads = 0, head = [.3, .22, .11] }) { const G = new Green(n), r = G.r, N = Math.round(n * (lo ? .3 : 1)), W = w * (lo ? 2.6 : 1), K = lo ? 2 : 4;
  for (let i = 0; i < N; i++) { const a = i * GOLD, f = Math.sqrt((i + .5) / N), e = f * out + (r() - .5) * .2, d = V(Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)); G.leaf(V(Math.cos(a) * f * .07, 0, Math.sin(a) * f * .07), d, h * (.7 + r() * .5), W * (.8 + r() * .4), K, droop * (.5 + f * .8), pick(r, cols), [.42, 1.05], BLADE) }
  for (let i = 0; i < (lo ? heads * .5 : heads); i++) { const a = i * GOLD + 1, e = .12 + r() * .42, d = V(Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)), t = G.leaf(V(0, .1, 0), d, h * (.95 + r() * .3), lo ? .009 : .007, 2, .25, [.16, .17, .07], [.7, 1], () => 1); for (let j = 0; j < (lo ? 1 : 3); j++) G.leaf(t, V(d.x + (r() - .5) * .35, .9, d.z + (r() - .5) * .35), .17, lo ? .026 : .011, 3, .7, head, [.8, 1.1], OVAL) } return G.geo }
/** a dome of small leaves, R wide and H high, with flowers standing above: daisies, spikes or none */
function mound(lo, { seed, n, R, H, leaf: [l, w], cols, flower, fn = 0, fcol }) { const G = new Green(seed), r = G.r, N = Math.round(n * (lo ? .27 : 1)), z = lo ? 1.9 : 1.12; G.core(R * .74, H * .78, cols.at(-1).map(v => v * .42), lo ? 6 : 9);
  for (let i = 0; i < N; i++) { const a = i * GOLD, f = Math.sqrt((i + .5) / N), e = f * 1.5, s = .62 + r() * .42, x = Math.cos(a) * Math.sin(e), y = Math.cos(e), q = Math.sin(a) * Math.sin(e), b = V(x * R * s, Math.max(.02, y * H * s + .03), q * R * s), t = a + (r() - .5) * 2.4; G.leaf(b, V(Math.cos(t) * (.5 + f * .5), .55 - f * .35 + (r() - .5) * .7, Math.sin(t) * (.5 + f * .5)), l * z * (.75 + r() * .5), w * z * (.8 + r() * .4), 2, .5, pick(r, cols), [(.35 + .5 * s) * (.6 + .4 * y), (.45 + .55 * s) * (.72 + .36 * y)], OVAL) }
  for (let i = 0; i < (lo ? fn * .6 : fn); i++) { const a = i * GOLD + .7, f = Math.sqrt((i + .5) / (lo ? fn * .6 : fn)), b = V(Math.cos(a) * f * R * .85, H * (1 - f * f * .55) * .9, Math.sin(a) * f * R * .85), d = V(Math.cos(a) * f * .35, 1, Math.sin(a) * f * .35), c = pick(r, fcol);
    if (flower === 'daisy') { const t = G.leaf(b, d, .1 + r() * .08, .006, 1, 0, [.07, .12, .03], [.8, 1], () => 1), P = lo ? 4 : 7; for (let j = 0; j < P; j++) { const g = j / P * 6.283; G.leaf(t, V(Math.cos(g), .28, Math.sin(g)), .036, lo ? .034 : .019, 1, .2, c, [.85, 1.05], t => t ? .75 : .5) } if (!lo) for (let j = 0; j < 3; j++) { const g = j * 2.1; G.leaf(V(t.x - Math.cos(g) * .008, t.y + .006, t.z - Math.sin(g) * .008), V(Math.cos(g), .1, Math.sin(g)), .018, .014, 1, 0, [.05, .025, .01], [1, 1], () => 1) } }
    else { const h = .17 + r() * .12; G.leaf(b, d, h, .006, 1, 0, [.07, .12, .03], [.8, 1], () => 1); const K = lo ? 2 : 9; for (let j = 0; j < K; j++) { const t = (j + .5) / K, g = j * GOLD, o = b.clone().addScaledVector(d, h * (.25 + t * .8)); lo ? G.leaf(b.clone().addScaledVector(d, h * .25), d, h * .85, .034, 2, j ? .1 : 0, c, [.8, 1.1], OVAL) : G.leaf(o, V(Math.cos(g), .6, Math.sin(g)), .03 * (1.25 - t * .7), .018, 1, .2, c, [.75, 1.1], () => .8) } } } return G.geo }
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
