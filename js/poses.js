// More ways to stand and walk, made from the poses the people come with. Nobody has a skeleton here, only a list of points for
// every pose, so the arms and head are found by where they are and how they swing, then bent. Metres; facing +z, left is +x.
/** the poses each person comes with, and the ones added here: [first frame, how many] */
export const POSE = { walk: [0, 12], talk: [12, 2], idle: [14, 2], sit: [16, 2], ride: [18, 8], phone: [26, 1], text: [27, 1], cup: [28, 1], look: [29, 1], stroll: [30, 12], push: [42, 12] };
export const FRAMES = 55;
const RIDE = 0.2; // a rider's hands, metres either side of the middle of the handlebar
const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) };
/** P, N: points and normals of every frame, four numbers each, with room for FRAMES frames. V points, h tall. Returns where hands and back are */
export function addPoses(P, N, V, h) {
  const wave = test => { const w = new Float32Array(12); let n = 0; for (let i = 0; i < V; i++) if (test(i)) { n++; for (let f = 0; f < 12; f++) w[f] += P[(f * V + i) * 4 + 2] } const m = w.reduce((a, b) => a + b, 0) / 12; return w.map(q => (q - m) / (n || 1)) }, alike = (a, b) => { let p = 0, q = 0, r = 0; for (let f = 0; f < 12; f++) { p += a[f] * b[f]; q += a[f] ** 2; r += b[f] ** 2 } return p / Math.sqrt(q * r + 1e-9) };
  const own = i => { const w = new Float32Array(12); let m = 0; for (let f = 0; f < 12; f++) m += (w[f] = P[(f * V + i) * 4 + 2]) / 12; return w.map(q => q - m) };
  const at = (f, i, k) => P[(f * V + i) * 4 + k], I = 15, side = [1, -1], low = new Float32Array(V), up = new Float32Array(V), head = new Float32Array(V), sg = new Int8Array(V);
  // how each hand swings through the walk: what belongs to the arm swings with it, and the thigh beside it swings the other way
  const ref = side.map(d => { let far = 0; for (let i = 0; i < V; i++) if (at(I, i, 1) > .4 * h && at(I, i, 1) < .47 * h) far = Math.max(far, d * at(I, i, 0)); return wave(i => d * at(I, i, 0) > far - .035 && at(I, i, 1) > .4 * h && at(I, i, 1) < .47 * h) });
  for (let i = 0; i < V; i++) { const x = at(I, i, 0), y = at(I, i, 1) / h; let a = 9, b = -9; for (let f = 0; f < 12; f++) { const z = at(f, i, 2); a = Math.min(a, z); b = Math.max(b, z) }
    sg[i] = x > 0 ? 0 : 1; head[i] = step(.845, .885, y); const out = Math.abs(x) / h; if (y > .38 && y < .84 && out > .085) { const swing = step(.1, .17, b - a) * (y < .66 && alike(own(i), ref[x > 0 ? 0 : 1]) < .6 ? 0 : 1), arm = y < .6 ? swing : Math.max(swing, step(.098, .116, out)); up[i] = arm * (1 - step(.76, .83, y)); low[i] = arm * (1 - step(.595, .655, y)) } }
  const mid = (f, test) => { const c = [0, 0, 0]; let n = 0; for (let i = 0; i < V; i++) if (test(i)) { for (let k = 0; k < 3; k++) c[k] += at(f, i, k); n++ } return c.map(q => q / (n || 1)) }, Y = i => at(I, i, 1) / h;
  const joint = (f, s) => ({ elbow: mid(f, i => sg[i] === s && up[i] > .5 && Y(i) > .6 && Y(i) < .65), shoulder: mid(f, i => sg[i] === s && Y(i) > .76 && Y(i) < .83 && Math.abs(at(I, i, 0)) > .07 * h) }), hand = (f, s) => mid(f, i => sg[i] === s && low[i] > .9 && Y(i) < .455), neck = f => mid(f, i => Y(i) > .84 && Y(i) < .87), back = f => { const ids = spine; const c = [0, 0, 0]; for (const i of ids) for (let k = 0; k < 3; k++) c[k] += at(f, i, k) / ids.length; return c };
  const spine = [...Array(V).keys()].filter(i => Y(i) > .68 && Y(i) < .76 && Math.abs(at(I, i, 0)) < .05 * h && at(I, i, 2) < 0); if (!spine.length) spine.push(0);
  /** turn point i of frame f about o: first by a round x (forwards and up), then by b round y */
  const turn = (f, i, o, a, b) => { const q = (f * V + i) * 4, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); for (const [A, e, k] of [[P, o, 1], [N, [0, 0, 0], 1]]) { const x = A[q] - e[0], y = A[q + 1] - e[1], z = A[q + 2] - e[2], y1 = y * ca - z * sa, z1 = y * sa + z * ca; A[q] = e[0] + x * cb + z1 * sb; A[q + 1] = e[1] + y1; A[q + 2] = e[2] - x * sb + z1 * cb } };
  const copy = (from, to) => { P.copyWithin(to * V * 4, from * V * 4, (from + 1) * V * 4); N.copyWithin(to * V * 4, from * V * 4, (from + 1) * V * 4) };
  /** arms: for each side [raise the upper arm, bend the elbow, turn inwards] or nothing; nod, yaw: the head */
  const bend = (f, arms, nod, yaw) => { const nk = neck(f); arms.forEach((m, s) => { if (!m) return; const [raise, fold, inward] = m, { elbow, shoulder } = joint(f, s); for (let i = 0; i < V; i++) if (sg[i] === s && up[i] > 0) { if (low[i]) turn(f, i, elbow, -fold * low[i], -side[s] * inward * low[i]); turn(f, i, shoulder, -raise * up[i], 0) } }); for (let i = 0; i < V; i++) if (head[i]) turn(f, i, nk, nod * head[i], yaw * head[i]) };
  const set = (f, arms, nod, yaw, from = 15) => { copy(from, f); bend(f, arms, nod, yaw) };
  // riding: the left hand comes a few centimetres short of the grip, and both arms are held wide. Bring the left to where the right one
  // is, and both in, elbows too
  for (let f = POSE.ride[0]; f < POSE.ride[0] + POSE.ride[1]; f++) {
    const hands = [hand(f, 0), hand(f, 1)];
    for (let i = 0; i < V; i++) {
      const s = sg[i];
      const q = (f * V + i) * 4;
      if (!s && low[i]) for (const k of [1, 2]) P[q + k] += (hands[1][k] - hands[0][k]) * low[i];
      if (up[i]) P[q] += (side[s] * RIDE - hands[s][0]) * (0.45 * up[i] + 0.55 * low[i]);
    }
  }
  set(26, [, [.3, 1.65, .5]], .4, -.16); set(27, [[.22, 1.65, .62], [.22, 1.6, .6]], .48, 0); set(28, [[.12, 1.45, .3]], .05, .3); set(29, [], .16, .5);
  set(54, [[.52, .62, .1], [.52, .62, .1]], .12, 0); // hands on a handle
  // the walk with arms held still: one as in the phone pose, or both on the handle of a pram
  for (const [first, from, arms, nod, yaw] of [[30, 26, [1], .38, -.12], [42, 54, [0, 1], .12, 0]]) { const S = [0, 1].map(s => joint(from, s).shoulder); for (let k = 0; k < 12; k++) { const f = first + k; copy(k, f); const at = [0, 1].map(s => joint(k, s).shoulder), nk = neck(f); for (let i = 0; i < V; i++) { const s = sg[i], w = arms.includes(s) ? up[i] : 0, q = (f * V + i) * 4, p = (from * V + i) * 4; if (w) for (let j = 0; j < 3; j++) { P[q + j] += (P[p + j] - S[s][j] + at[s][j] - P[q + j]) * w; N[q + j] += (N[p + j] - N[q + j]) * w } if (head[i]) turn(f, i, nk, nod * head[i], yaw * head[i]) } } }
  return [...Array(FRAMES).keys()].map(f => ({ hand: [hand(f, 0), hand(f, 1)], back: back(f), head: mid(f, i => Y(i) > .93) }));
}
