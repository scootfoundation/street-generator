// How people get onto a tram stop that stands between two tracks. From the signalised crossing there is no step: a level landing beside
// the crossing, big enough to turn a wheelchair on, then a gentle ramp with a rail on both sides up to the platform. An end that leads
// nowhere is closed off. Sizes follow NZTA's Pedestrian Network Guidance (kerb ramps: 1 in 20 where there is room, at least 1.5 m wide,
// warning paving at least 0.6 m deep over the full width) and Yarra Trams' platform standard (rails on both sides of a ramp, a fence
// across an end that is not an entrance). Numbers and shapes only, no renderer. Used in any place with trams.

export const UP = 0.3; // height of the platform: level with the tram's floor
export const WARN = 0.6; // depth of the warning paving
const SET = 0.3; // and how far it stays back from the edge
const GENTLE = 1 / 20;
const LANDING = 1.8;
const FLUSH = 0.01; // the landing lies this far above the road, too little to feel
const KERB = 0.12; // width of the kerbstone along each side of a ramp, which stops wheels and canes
const RAIL = { h: 1, low: 0.72, r: 0.021 };
const CROSSING = 5.1; // from the side street to the far line of the crossing (see generate.js)
const RISE = (UP - FLUSH) / GENTLE;
/** from the side street to where the platform proper may start */
export const APPROACH = CROSSING + 0.1 + LANDING + RISE;
/** how much is kept behind an end that is closed off */
export const CLOSED = 1;

/** the way in at one end of a platform. s: where the platform proper ends, d: 1 if the crossing is further along, -1 if before it */
export const wayIn = (s, d) => ({ s, d, foot: s + d * RISE, out: s + d * (RISE + LANDING), gradient: GENTLE, landing: LANDING });
export const clearWidth = w => w - 2 * (KERB + 2 * RAIL.r);

/** a stop needs a crossing with signals beside it, so a junction that has a stop next to it gets them */
export function signalsAtStops(cross, layout) {
  for (const c of cross)
    if (c.minor && [-1, 1].some(d => islandAt(layout(c.s + d * (c.hw + 1))))) c.minor = 0;
}
/** the strip for a stop between two tracks, if there is one here */
export const islandAt = l => {
  const i = l.findIndex(q => q.t === 'plat' && q.w >= 2.4);
  return i > 0 && i < l.length - 1 && !l[i - 1].h && !l[i + 1].h ? l[i] : null;
};

/** draws the landing, the ramp and its rails. strip(s): [left, right] edge of the island; c: what a strip gets from generate.js; rod: see lightrail.js */
export function drawWayIn(c, E, strip, rod, stone) {
  const { o, W, grid, place } = c, { s, d, foot, out } = E;
  const high = v => UP + (FLUSH - UP) * Math.min(1, Math.max(0, (v - s) / (foot - s)));
  const way = W(s, 0, 0), to = W(out, 0, 0), L = Math.hypot(to[0] - way[0], to[2] - way[2]), along = [(to[0] - way[0]) / L, 0, (to[2] - way[2]) / L];
  const lo = d < 0, N = 8, rows = [...Array(N + 1)].map((_, i) => s + ((foot - s) * i) / N);
  const sorted = [Math.min(foot, out), Math.max(foot, out)];
  grid('flags', sorted, strip, FLUSH);
  const at = m => [Math.min(out - d * m, out - d * (m + WARN)), Math.max(out - d * m, out - d * (m + WARN))];
  grid('tactileY', at(SET), strip, FLUSH + 0.006);
  for (let i = 0; i < N; i++) {
    const [a, b] = lo ? [rows[i + 1], rows[i]] : [rows[i], rows[i + 1]], [l0, r0] = strip(a), [l1, r1] = strip(b), n = [along[0] * GENTLE, 1, along[2] * GENTLE];
    const up = turned([[a, l0 + KERB], [b, l1 + KERB], [b, r1 - KERB], [a, r0 - KERB]].map(([v, x]) => [...W(v, x, high(v)), x, v]), n);
    o.quad('flags', ...up.map(q => q.slice(0, 3)), n, up.flatMap(q => q.slice(3)));
    for (const k of [-1, 1]) {
      const e0 = k < 0 ? l0 : r0, e1 = k < 0 ? l1 : r1, i0 = e0 - k * KERB, i1 = e1 - k * KERB, up = 0.1;
      const p = W(a, 0, 0), q = W(a, k, 0), side = [q[0] - p[0], 0, q[2] - p[2]], A = Math.abs(b - a);
      const wall = (x0, x1, y0, y1, n) => o.quad('kerb', ...turned([W(a, x0, y0(a)), W(b, x1, y0(b)), W(b, x1, y1(b)), W(a, x0, y1(a))], n), n, [0, 0, A, 0, A, 0.2, 0, 0.2], stone);
      const low = () => -0.02, top = v => high(v) + up;
      wall(e0, e1, low, top, side);
      wall(i0, i1, v => high(v) - 0.01, top, side.map(v => -v));
      o.quad('kerb', ...turned([W(a, e0, top(a)), W(b, e1, top(b)), W(b, i1, top(b)), W(a, i0, top(a))], [0, 1, 0]), [0, 1, 0], [0, 0, A, 0, A, KERB, 0, KERB], stone);
    }
  }
  for (const k of [-1, 1]) { // the foot of each side kerb
    const e = strip(foot)[k < 0 ? 0 : 1];
    o.quad('kerb', ...turned([W(foot, e, -0.02), W(foot, e - k * KERB, -0.02), W(foot, e - k * KERB, FLUSH + 0.1), W(foot, e, FLUSH + 0.1)], along), along, [0, 0, KERB, 0, KERB, 0.12, 0, 0.12], stone);
    // rails at two heights, carried on a little past the ramp at both ends
    const x = v => strip(v)[k < 0 ? 0 : 1] - k * KERB * 0.5, P = [s - d * 0.3, ...rows.filter((_, i) => !(i % 2)), foot + d * 0.3];
    P.forEach((v, i) => {
      if (i && i < P.length - 1) rod(o, W(v, x(v), high(v)), W(v, x(v), high(v) + RAIL.h), RAIL.r, STEEL);
      if (i) for (const h of [RAIL.h, RAIL.low]) rod(o, W(P[i - 1], x(P[i - 1]), high(P[i - 1]) + h), W(v, x(v), high(v) + h), RAIL.r, STEEL);
    });
    for (const v of [P[0], P.at(-1)]) rod(o, W(v, x(v), high(v) + RAIL.low), W(v, x(v), high(v) + RAIL.h), RAIL.r, STEEL);
    place('stopbutton', out - d * (LANDING - 0.3), x(out), FLUSH, d);
  }
}
const STEEL = [0.33, 0.35, 0.36];

/** closes an end that leads nowhere: a fence across it, turned a little way along both edges */
export function closeEnd({ o, W }, s, d, strip, rod) {
  const a = s - d * 0.12, b = s - d * 0.7, [l, r] = strip(a), [L, R] = [l + 0.3, r - 0.3], run = [[b, L], [a, L], [a, R], [b, R]];
  for (let i = 0; i < 3; i++) {
    const [s0, x0] = run[i], [s1, x1] = run[i + 1], m = Math.hypot(s1 - s0, x1 - x0), n = Math.round(m / 0.12), at = (t, y) => W(s0 + (s1 - s0) * t, x0 + (x1 - x0) * t, UP + y);
    for (const y of [0.1, 1.1]) rod(o, at(0, y), at(1, y), 0.02, STEEL);
    for (let k = 0; k <= n; k++) rod(o, at(k / n, k % n ? 0.1 : 0), at(k / n, 1.1), k % n ? 0.008 : 0.024, STEEL);
  }
}
/** the upright face under an end of the platform. lw: [left, right] edge of the slab */
export function endFace({ o, W }, s, d, [l, r], stone) {
  const p = W(s, 0, 0), q = W(s + d, 0, 0), n = [q[0] - p[0], 0, q[2] - p[2]];
  o.quad('kerb', ...turned([W(s, l, -0.02), W(s, r, -0.02), W(s, r, UP), W(s, l, UP)], n), n, [0, 0, r - l, 0, r - l, 0.3, 0, 0.3], stone);
}
/** the corners in the order that makes n the front */
function turned(P, n) {
  const u = [0, 1, 2].map(i => P[1][i] - P[0][i]), v = [0, 1, 2].map(i => P[2][i] - P[0][i]);
  const f = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
  return f > 0 ? P : [P[1], P[0], P[3], P[2]];
}
