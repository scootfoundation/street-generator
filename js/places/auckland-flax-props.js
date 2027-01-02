// The native plants in Auckland's street beds, as on Quay Street and Karangahape Road: two flaxes, rengarenga, oioi reeds and a
// low glossy ground cover. Where each grows is in auckland-flax.js. Every leaf is real triangles; each plant has a lighter _lo.
import * as T from 'three';
import { Green } from '../planting.js';
const GOLD = 2.39996;
const V = (x, y, z) => new T.Vector3(x, y, z);
const UP = V(0, 1, 0);
const pick = (r, a) => a[(r() * a.length) | 0];
/** how wide a strap leaf is from its base (0) to its tip (1) */
const STRAP = t => (t > 0.995 ? 0 : t < 0.3 ? 0.62 + t * 1.27 : 1 - ((t - 0.3) / 0.7) ** 2.2);

/** a leaf folded along its middle like a shallow gutter, bending down by droop */
function strap(G, a, d, l, w, k, droop, col, { fold = 0.35, shade = [0.4, 1.08], side: flat } = {}) {
  const v = d.clone().normalize();
  const side = (flat || V().crossVectors(v, UP)).clone();
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
  side.normalize();
  const q = 0.82 + G.r() * 0.36;
  const at = a.clone();
  const rows = [];
  for (let i = 0; i <= k; i++) {
    const t = i / k;
    const up = V().crossVectors(side, v).normalize();
    if (up.y < 0) up.negate();
    const h = (STRAP(t) * w) / 2;
    const b = (shade[0] + (shade[1] - shade[0]) * t ** 0.7) * q;
    const edge = s => at.clone().addScaledVector(side, s * h).addScaledVector(up, h * fold);
    rows.push({ m: at.clone(), l: edge(-1), r: edge(1), up, b });
    v.y -= (droop / k) * (0.4 + t * 1.2); // the tip bends over more than the stiff base
    v.normalize();
    // a leaf that reaches the ground lies along it
    v.y = Math.max(v.y, (0.03 - at.y) / (l / k));
    at.addScaledVector(v, l / k);
  }
  const put = (p, n, b) => {
    G.p.push(p.x, p.y, p.z);
    G.n.push(n.x, n.y, n.z);
    G.c.push(col[0] * b, col[1] * b, col[2] * b);
  };
  for (let i = 0; i < k; i++) {
    const [A, B] = [rows[i], rows[i + 1]];
    for (const [s, e] of [[-1, 'l'], [1, 'r']]) {
      const n = A.up.clone().addScaledVector(side, -s * fold * 0.4).addScaledVector(UP, 0.45).normalize();
      // the fold shows as a darker line down the middle
      put(A.m, n, A.b * 0.8);
      put(A[e], n, A.b);
      put(B[e], n, B.b);
      if (i < k - 1) {
        put(A.m, n, A.b * 0.8);
        put(B[e], n, B.b);
        put(B.m, n, B.b * 0.8);
      }
    }
  }
}

/** flax: leaves grow in flat fans, a handful of fans to a plant, the middle ones upright and the outer ones arching over */
function flax(lo, { seed, fans, each, h, w, droop, cols, dead = 0 }) {
  const G = new Green(seed);
  const r = G.r;
  const N = lo ? Math.ceil(fans * 0.7) : fans;
  const M = lo ? Math.ceil(each * 0.5) : each;
  const K = lo ? 3 : 6;
  for (let f = 0; f < N; f++) {
    const a = f * GOLD;
    const far = Math.sqrt((f + 0.3) / N);
    const foot = V(Math.cos(a) * far * 0.17, 0, Math.sin(a) * far * 0.17);
    const turn = a + 1.57 + (r() - 0.5) * 1.6; // the fan opens across the way it leans
    const wide = V(Math.cos(turn), 0, Math.sin(turn));
    const lean = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(far * 0.5);
    for (let i = 0; i < M; i++) {
      const e = ((i + 0.5) / M) * 2 - 1 + (r() - 0.5) * 0.12;
      const g = e * 0.92;
      const d = UP.clone().multiplyScalar(Math.cos(g)).addScaledVector(wide, Math.sin(g)).add(lean).addScaledVector(V(r() - 0.5, 0, r() - 0.5), 0.3);
      const long = h * (1.12 - Math.abs(e) * 0.28) * (0.82 + r() * 0.3);
      strap(G, foot.clone().addScaledVector(wide, e * 0.035), d, long, w * (lo ? 1.7 : 1) * (0.85 + r() * 0.3), K, droop * (0.35 + Math.abs(e) * 0.75 + r() * 0.35), pick(r, cols));
    }
  }
  // old leaves lie low and go the colour of straw
  for (let i = 0; i < (lo ? 0 : dead); i++) {
    const a = i * GOLD + 2;
    strap(G, V(Math.cos(a) * 0.1, 0.01, Math.sin(a) * 0.1), V(Math.cos(a), 0.75, Math.sin(a)), h * (0.6 + r() * 0.3), w * 0.75, 5, 1.7, [0.22, 0.155, 0.07], { shade: [0.5, 1] });
  }
  return G.geo;
}
/** broad soft leaves from one root, arching right over: rengarenga */
function rosette(lo, { seed, n, h, w, droop, cols }) {
  const G = new Green(seed);
  const r = G.r;
  const N = Math.round(n * (lo ? 0.42 : 1));
  for (let i = 0; i < N; i++) {
    const a = i * GOLD;
    const f = Math.sqrt((i + 0.5) / N);
    const e = 0.15 + f * 0.95;
    const d = V(Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e));
    strap(G, V(Math.cos(a) * f * 0.09, 0, Math.sin(a) * f * 0.09), d, h * (0.75 + r() * 0.45), w * (lo ? 1.5 : 1) * (0.8 + r() * 0.4), lo ? 3 : 5, droop * (0.5 + f * 0.7), pick(r, cols), { fold: 0.28 });
  }
  return G.geo;
}
/** oioi: a thicket of thin upright reeds, grey-green with rust at the joints and tips */
function reeds(lo) {
  const G = new Green(41);
  const r = G.r;
  const N = lo ? 34 : 120;
  for (let i = 0; i < N; i++) {
    const a = i * GOLD;
    const f = Math.sqrt((i + 0.5) / N);
    const e = f * 0.34 + (r() - 0.5) * 0.16;
    const d = V(Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e));
    const foot = V(Math.cos(a) * f * 0.17, 0, Math.sin(a) * f * 0.17);
    const l = 0.62 + r() * 0.36;
    const c = r() < 0.16 ? [0.16, 0.1, 0.045] : pick(r, [[0.075, 0.105, 0.06], [0.09, 0.118, 0.066], [0.066, 0.09, 0.046]]);
    G.leaf(foot, d, l, lo ? 0.021 : 0.0085, lo ? 2 : 3, 0.35 * f + r() * 0.2, c, [0.5, 1.05], t => 1 - t * 0.55);
  }
  return G.geo;
}
/** a mat of small shining leaves that follows the ground and spills a little over an edge */
function creeper(lo) {
  const G = new Green(47);
  const r = G.r;
  const [R, H, N] = [0.42, 0.15, lo ? 100 : 380];
  G.core(R * 0.66, H * 0.46, [0.034, 0.068, 0.017], lo ? 6 : 10);
  for (let i = 0; i < N; i++) {
    const a = i * GOLD;
    const f = Math.sqrt((i + 0.5) / N);
    const R2 = R * (0.9 + 0.22 * Math.sin(a * 3 + 1));
    const p = V(Math.cos(a) * f * R2, H * (1 - f * f * 0.85) * (0.75 + r() * 0.5), Math.sin(a) * f * R2);
    const t = a + (r() - 0.5) * 3;
    const d = V(Math.cos(t), 0.35 + r() * 0.7, Math.sin(t));
    const s = lo ? 2 : 1;
    G.leaf(p, d, 0.066 * s * (0.7 + r() * 0.6), 0.044 * s, lo ? 1 : 2, 0.6, pick(r, [[0.056, 0.118, 0.025], [0.078, 0.15, 0.034], [0.044, 0.094, 0.02], [0.1, 0.172, 0.042]]), [0.75, 1.15], lo ? t => (t ? 0.5 : 0.8) : t => (t > 0.99 ? 0 : t ? 1 : 0.35));
  }
  return G.geo;
}

const KINDS = {
  // the big one on Quay Street, olive green
  flax: lo => flax(lo, { seed: 31, fans: 8, each: 9, h: 1.12, w: 0.046, droop: 1.15, cols: [[0.1, 0.145, 0.04], [0.12, 0.165, 0.048], [0.082, 0.122, 0.036], [0.145, 0.178, 0.06]], dead: 5 }),
  // mountain flax: smaller, brighter and softer
  flaxlow: lo => flax(lo, { seed: 33, fans: 8, each: 9, h: 0.72, w: 0.031, droop: 1.75, cols: [[0.12, 0.185, 0.044], [0.145, 0.205, 0.055], [0.1, 0.16, 0.038]], dead: 3 }),
  rengarenga: lo => rosette(lo, { seed: 37, n: 46, h: 0.56, w: 0.056, droop: 1.9, cols: [[0.085, 0.15, 0.036], [0.1, 0.17, 0.043], [0.07, 0.125, 0.03]] }),
  oioi: reeds,
  creeper,
};
export const flaxProps = P => {
  for (const k in KINDS) {
    P['plant_' + k] = KINDS[k](false);
    P['plant_' + k + '_lo'] = KINDS[k](true);
  }
};
