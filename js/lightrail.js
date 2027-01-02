// Light rail: strip types, what stands on them, and how trams behave. No DOM and no renderer in here
// (the vehicle and stop furniture are modelled in tram.js). Usable in any place, not only Auckland.
import { AKL } from './places/auckland.js';
import { APPROACH, CLOSED, WARN, closeEnd, drawWayIn, endFace, islandAt, wayIn } from './stop-access.js';
export const RAIL_TYPES = {
  track: { name: 'Light rail track', w: 3.4, min: 3.2, h: 0, c: '#8b857c', dir: 1 },
  plat: { name: 'Light rail stop', w: 3, min: 3, h: .15, c: '#d9d4c8' },
};
export const RAIL_SURF = { track: 'track', plat: 'flags' };
export const TRAM = { len: 33, w: 2.65, mods: [['tramCab', 12.3, 1], ['tramMid', 5.5, 1], ['tramBog', 0, 1], ['tramMid', -5.5, -1], ['tramEnd', -12.3, -1]] };
const PLAT = 35, GAP = 180, RAMP = 2.2, NOSE = 8.6 + RAMP, GAUGE = 1.435, WIRE = 5.6, POLE = 30;

/** Where boarding platforms fit: one per long enough run of the stop strip, close to a junction if there is one. */
export function platforms(R) {
  if (R.plats) return R.plats; const o = [];
  for (let i = 0; i < R.breaks.length - 1; i++) {
    const a = R.breaks[i], b = R.breaks[i + 1], l = R.layout((a + b) / 2), q = l.find(q => q.t === 'plat' && q.w >= 2.4); if (!q) continue;
    const isle = !!islandAt(l), at = (v, d) => R.cross.some(c => (!isle || !c.minor) && Math.abs(v - c.s - d * c.hw) < .05), c0 = at(a, 1), c1 = at(b, -1);
    if (isle && !c0 && !c1) continue; // nobody could get to it: it stays a planted island
    const m0 = isle ? c0 ? APPROACH : CLOSED : c0 ? NOSE : RAMP + .8, m1 = isle ? c1 ? APPROACH : CLOSED : c1 ? NOSE : RAMP + .8, len = Math.min(PLAT, b - a - m0 - m1); if (len < 24) continue;
    const s = c0 ? a + m0 + len / 2 : c1 ? b - m1 - len / 2 : (a + b) / 2, a0 = s - len / 2, a1 = s + len / 2;
    o.push({ a, b, s, len, isle, ways: isle ? [c0 && wayIn(a0, -1), c1 && b - a1 < APPROACH + .05 && wayIn(a1, 1)] : [] }); // ways: how people get on, at the start and at the end
  }
  const keep = []; for (const p of o.sort((a, b) => Math.abs(a.s - R.L / 2) - Math.abs(b.s - R.L / 2))) if (keep.every(q => Math.abs(q.s - p.s) > GAP)) keep.push(p); // one stop, not one for every piece of the strip
  return R.plats = keep.sort((a, b) => a.s - b.s);
}

// a thin straight member between two points, as an instance of the unit 'rod' (z from 0 to 1)
export function rod(o, a, b, r, col, k = 'rod') {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, h = Math.hypot(d[0], d[2]), x = h > 1e-4 ? [d[2] / h, 0, -d[0] / h] : [1, 0, 0], f = d.map(v => v / l), y = [f[1] * x[2] - f[2] * x[1], f[2] * x[0] - f[0] * x[2], f[0] * x[1] - f[1] * x[0]];
  o.put(k, [x[0] * r, x[1] * r, x[2] * r, 0, y[0] * r, y[1] * r, y[2] * r, 0, ...d, 0, ...a, 1], col);
}
const STEEL = [.2, .22, .23];

export const RAIL_STRIPS = {
  /** rails, in each piece of street between two breaks, including across junctions */
  trackbed(c) { const { at, i, line, sa, sb } = c, X = s => { const r = at(s)[i]; return (r.x0 + r.x1) / 2 }; for (const e of [-1, 1]) { const x = s => X(s) + e * GAUGE / 2; for (const d of [-1, 1]) line('track', sa, sb, s => x(s) + d * .13125, .1125, .004, [.94, .94, .93], 1); /* a course laid along the rail, which the others are cut to meet */ line('groove', sa, sb, x, .15, .004); line('rail', sa, sb, x, .065, .008) } },
  track(c) {
    const { o, at, i, T, sa, sb, W, near } = c, first = T.findIndex(q => q.t === 'track'), last = T.length - 1 - [...T].reverse().findIndex(q => q.t === 'track');
    const X = (s, k = i) => { const r = at(s)[k]; return (r.x0 + r.x1) / 2 }, n = Math.max(1, Math.ceil((sb - sa) / 8));
    for (let k = 0; k < n; k++) { const a = sa + (sb - sa) * k / n, b = sa + (sb - sa) * (k + 1) / n; rod(o, W(a, X(a), WIRE), W(b, X(b), WIRE), .018, STEEL) }
    if (i !== first) return; // poles and span wires, once per pair of tracks
    for (let s = Math.ceil(sa / POLE) * POLE; s < sb; s += POLE) if (!near(s, 7)) {
      const A = at(s), e = (k, side) => { while (A[k] && !A[k].h) k += side; const q = A[k]; return !q ? 0 : q.h && q.w < 4 && q.t !== 'foot' ? (q.x0 + q.x1) / 2 : side < 0 ? q.x1 - .3 : q.x0 + .3 }, xl = e(first - 1, -1), xr = e(last + 1, 1);
      for (const x of [xl, xr]) { rod(o, W(s, x, 0), W(s, x, 7), .2, STEEL); rod(o, W(s, x, 7), W(s, x, 7.12), .26, STEEL) }
      rod(o, W(s, xl, 6.7), W(s, xr, 6.7), .022, STEEL); rod(o, W(s, xl, 5.95), W(s, xr, 5.95), .018, STEEL); T.forEach((q, k) => { if (q.t === 'track') rod(o, W(s, X(s, k), WIRE), W(s, X(s, k), 6.7), .016, STEEL) });
    }
  },
  plat(c) {
    const { o, at, i, T, sa, sb, W, c0, c1, grid, person, rnd, st, R, place, placeSide, tree } = c, e = s => at(s)[i], P = platforms(R).find(p => p.a === sa), X = (s, f = .5) => { const q = e(s); return q.x0 + (q.x1 - q.x0) * f };
    const a0 = P ? P.s - P.len / 2 : 0, a1 = P ? P.s + P.len / 2 : 0, tr = [T[i - 1]?.t === 'track', T[i + 1]?.t === 'track'];
    { const rows = []; for (let k = 0; k <= 16; k++) rows.push(sa + (sb - sa) * k / 16); grid('track', rows, s => { const q = e(s); return [q.x0, q.x1] }, 0) } // paving around the nose of the island
    for (let s = sa + (c0 ? 11.5 : 3); s < sb - (c1 ? 11.5 : 3); s += 7) if ((!P || s < a0 - 4 || s > a1 + 4) && Math.min(e(s - 3).w, e(s).w, e(s + 3).w) > 2) { if (!c1) tree(s, X(s), .14, .8); c.bed(s - 2.7, s + 2.7, X(s), .8, 1) }
    if (!P) return;
    // slab raised to the vehicle floor, reaching past the kerb to close the gap, with a ramp at each end
    const stone = R.where.nzKit ? AKL.kerb : undefined, over = .33, y = .3, edge = s => { const q = e(s); return [q.x0 - (tr[0] ? over : 0), q.x1 + (tr[1] ? over : 0)] }, rows = [], N = Math.ceil(P.len / 1.5); for (let k = 0; k <= N; k++) rows.push(a0 + (a1 - a0) * k / N);
    grid('flags', rows, edge, y); for (const k of [0, 1]) if (tr[k]) { const sg = k ? -1 : 1; grid('tactileY', rows, s => { const v = edge(s)[k] + sg * .3, w = v + sg * WARN; return [Math.min(v, w), Math.max(v, w)] }, y + .006); grid('kerb', rows, s => { const v = edge(s)[k], w = v + sg * .09; return [Math.min(v, w), Math.max(v, w)] }, y + .006, [.8, .8, .77]) }
    for (const k of [0, 1]) for (let j = 0; j < N; j++) { const A = rows[j], B = rows[j + 1], n = W(A, 1, 0), m = W(A, 0, 0), d = k ? 1 : -1, pa = W(A, edge(A)[k], 0), pb = W(B, edge(B)[k], 0), q = [[pa[0], 0, pa[2]], [pb[0], 0, pb[2]], [pb[0], y, pb[2]], [pa[0], y, pa[2]]]; o.quad('kerb', ...(k ? [q[1], q[0], q[3], q[2]] : q), [(n[0] - m[0]) * d, 0, (n[2] - m[2]) * d], [0, 0, 3, 0, 3, .3, 0, .3], stone) }
    const strip = s => { const q = e(s); return [q.x0, q.x1] };
    if (P.isle) [a0, a1].forEach((s, k) => { const d = k ? 1 : -1; endFace(c, s, d, edge(s), stone); if (P.ways[k]) drawWayIn(c, P.ways[k], strip, rod, stone); else closeEnd(c, s, d, strip, rod) });
    else for (const [s0, s1] of [[a0, a0 - RAMP], [a1, a1 + RAMP]]) { const [l, r] = edge(s0), [l1, r1] = [e(s1).x0, e(s1).x1], lo = Math.min(s0, s1) === s0, v = [W(s0, l, y), W(s0, r, y), W(s1, r1, .155), W(s1, l1, .155)]; o.quad('flags', ...(lo ? v : [v[1], v[0], v[3], v[2]]), [0, 1, 0], lo ? [l, s0, r, s0, r1, s1, l1, s1] : [r, s0, l, s0, l1, s1, r1, s1])
      for (const [x0, x1, g] of [[l, l1, -1], [r, r1, 1]]) { const A = W(s0, x0, -.02), B = W(s1, x1, -.02), C = W(s1, x1, .155), D = W(s0, x0, y), d = Math.hypot(B[0] - A[0], B[2] - A[2]), n = [(A[2] - B[2]) / d, 0, (B[0] - A[0]) / d], q = W(s0, x0 + g, 0), out = (q[0] - A[0]) * n[0] + (q[2] - A[2]) * n[2] > 0; o.quad('kerb', ...(out ? [A, B, C, D] : [B, A, D, C]), out ? n : n.map(v => -v), out ? [0, 0, d, 0, d, .175, 0, y] : [d, 0, 0, 0, 0, y, d, .175], stone) } } // closed sides under the ramp
    // furniture stands in the width the platform keeps over its whole length, so nothing reaches a track where the island narrows or bends
    const put = (k, s, w, l, aside = 0) => { let lo = -1e9, hi = 1e9; for (let d = -l / 2; d <= l / 2 + .01; d += l / 8) { const q = e(s + d); lo = Math.max(lo, q.x0); hi = Math.min(hi, q.x1) } const f = Math.min(1, (hi - lo - .1) / w); if (f > .5) place(k, s, (lo + hi) / 2 + aside, y, 1, [f, 1, 1]) }, z = P.len / PLAT;
    for (const d of [-9, 9]) put('tramshelter', P.s + d * z, 2.5, 8);
    for (const d of [-16, 15.4]) put('tramsign', P.s + d * z, 1, .4, P.isle ? .7 : 0); // to one side, so the way up from the crossing is open
    placeSide('tramtkt', P.s - 2.4, X(P.s), y, 1); placeSide('tramtkt', P.s + 2.6, X(P.s), y, 1); placeSide('bench', P.s, X(P.s), y, 1);
    const n = Math.round(8 + st.busy * 18); for (let k = 0; k < n; k++) { const s = a0 + 1.5 + (a1 - a0 - 3) * (k + rnd() * .8) / n, f = rnd() < .5 ? .1 + rnd() * .14 : .76 + rnd() * .14; person(s, X(s, f), y, (f < .5 ? 1 : -1) * Math.PI / 2 + (rnd() - .5) * 1.4, rnd() < .25 ? 'talk' : 'idle') }
  },
};

/* ---- movement ---- */
/** limit on how far a tram may run on: it stops at each platform, waits, then goes */
export function tramFree(q, free, R, dt) {
  for (const p of platforms(R)) { const d = (p.s - q.s) * q.d; if (q.done === p || d < -1 || d > free) continue; if (d < .25) { q.v = 0; q.dwell = (q.dwell ?? 14) - dt; if (q.dwell < 0) { q.done = p; q.dwell = undefined } return 0 } free = d + .02 }
  const p = q.done; if (p && (q.s - p.s) * q.d < -5) q.done = null; return free;
}
/** what the sign at the stop nearest to s says for trams going up and down the street. Due: it stands there or is about to pull in */
export function nextTrams(sim, s) {
  const P = platforms(sim.R).sort((a, b) => Math.abs(a.s - s) - Math.abs(b.s - s))[0];
  return [1, -1].map(d => {
    const far = P ? sim.veh.filter(q => q.k === 'tram' && q.d === d && !q.hid && q.done !== P).map(q => (P.s - q.s) * d).filter(m => m > -1) : [], m = Math.min(...far);
    return m < 90 ? 'Due' : m < 1e9 ? '1 min' : '4 min'; // they run at about 8 m a second
  });
}
/** opening position: one tram at the stop, and one that has just left it towards the viewer and is clear of the junction before the stop */
export function seedTrams(sim) {
  const t = sim.veh.filter(q => q.k === 'tram'), P = platforms(sim.R)[0]; if (!P) return; sim.veh = sim.veh.filter(q => q.k !== 'tram');
  const X = q => { const l = sim.lane(q, q.s); if (l) q.x = q.tx = (l.x0 + l.x1) / 2; return q }, by = d => t.filter(q => q.d === d).sort((a, b) => a.s - b.s);
  const c = sim.R.cross.filter(c => !c.minor && c.s < P.s).sort((a, b) => b.s - a.s)[0], near = c && P.s - c.s < 50 && c.s - c.hw - 7 - TRAM.len / 2; // 7 m: the crossing, and a little more
  for (const [d, s] of near ? [[-1, near], [1, P.s]] : [[-1, P.s], [1, P.s + 52]]) { const a = by(d); if (a.length) sim.veh.push(X(Object.assign(a[0], { s, v: s === P.s ? 0 : 8, dwell: s === P.s ? 9 : undefined, done: s === P.s ? null : P, gone: 0, hid: 0, wait: 0 }))); if (a[1]) { const e = s + 190; if (e < sim.hi) sim.veh.push(X(Object.assign(a[1], { s: e, v: 8, done: null, gone: 0, hid: 0, wait: 0 }))) } }
}
