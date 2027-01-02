// Paint on Auckland's arterial roads: the flush median with its right-turn bays, bus lanes that come and go, no-stopping lines,
// and the cars waiting to turn. Distances are measured on Dominion Road at Valley Road, from Auckland 0.075m Urban Aerial Photos (2024-2025),
// CC BY 4.0, LINZ Data Service and Auckland Council. In metres. No renderer in here.
import { hash } from '../noise.js';
import { island as kerbed } from './auckland-island.js';
import { busStops } from './auckland-marks.js';

/** how a right-turn bay is set out, back from its stop line */
export const BAY = { stop: 6.4, solid: 12, store: 17, taper: 5 };
const QUIET = { before: 46, after: 19, minor: 7 }; // no stopping this far before a signalled junction, after one, and either side of a small street
const GREEN = 12,
  EVERY = 56,
  SLANT = 4.5;
const ISLANDS = [
  [-198, -160],
  [-108, -77],
]; // low kerbed islands in the median, from the middle of Valley Road
/** the whole run between two junctions that the piece from sa to sb belongs to. The scene is built in pieces, cut wherever the cross section changes */
function run(R, sa, sb) {
  const c0 = R.cross.filter(c => c.s + c.hw < sa + 0.1).at(-1),
    c1 = R.cross.find(c => c.s - c.hw > sb - 0.1);
  return { c0, c1, a: c0 ? c0.s + c0.hw : -R.ext[0], b: c1 ? c1.s - c1.hw : R.L + R.ext[1] };
}
/** draws only the part of a line that falls in this piece */
const within =
  (line, sa, sb) =>
  (m, a, b, ...more) => {
    a = Math.max(a, sa);
    b = Math.min(b, sb);
    if (b - a > 0.04) line(m, a, b, ...more);
  };
const ahead = (c0, c1, d) => (d > 0 ? c1 : c0);

/** the right-turn bays of one stretch: e is the stop line, b where storage ends and t where the taper starts; d is the way the traffic in it faces */
function bays(sa, sb, c0, c1) {
  const room = sb - sa - 8,
    out = [];
  for (const d of [1, -1]) {
    const c = ahead(c0, c1, d);
    if (!c || c.minor || c.ghost || room < 24) continue;
    const e = (d > 0 ? sb : sa) - d * BAY.stop,
      k = Math.min(1, room / 2 / (BAY.store + BAY.taper));
    out.push({ d, e, b: e - d * BAY.store * k, t: e - d * (BAY.store + BAY.taper) * k });
  }
  return out;
}
const mid = q => (q.x0 + q.x1) / 2;
const span = (a, b) => [Math.min(a, b), Math.max(a, b)];

/** the strip down the middle: diagonal bars between two solid lines, opening into a bay before each signalled junction */
export function flush({ at, i, sa, sb, line: draw, grid, W, o, R }) {
  const { c0, c1, a: A, b: Z } = run(R, sa, sb),
    line = within(draw, sa, sb),
    here = s => s >= sa && s < sb;
  const e = s => at(s)[i],
    M0 = c0 ? A + BAY.stop : A,
    M1 = c1 ? Z - BAY.stop : Z,
    all = bays(A, Z, c0, c1);
  const inner = d => s => (d > 0 ? e(s).x0 : e(s).x1),
    outer = d => s => (d > 0 ? e(s).x1 : e(s).x0);
  const isles =
      R.st.lots === 'valley' && R.cross.some(c => !c.minor)
        ? ISLANDS.map(q => q.map(v => v + R.cross.find(c => !c.minor).s))
        : [],
    island = s => isles.some(([a, b]) => s > a - 4 && s < b + 1);
  const tangent = s => {
    const f = R.path.at(s);
    return [f.tx, f.tz];
  };
  for (const [a, b] of isles)
    if (b > sa && a < sb)
      kerbed({ o, W, x: s => mid(e(s)), tangent, left: R.st.drive !== 'right' }, a, b, sa, sb);
  for (const d of [1, -1]) {
    // each side's line, left open where cars move across into the bay
    const B = all.find(q => q.d === d),
      x = inner(d);
    if (!B) {
      line('white', M0, M1, x, 0.12);
      continue;
    }
    line('white', ...span(d > 0 ? M0 : M1, B.t), x, 0.12);
    line('white', ...span(B.e - d * BAY.solid, B.e), x, 0.12);
    for (let u = BAY.solid + 2; u < Math.abs(B.b - B.e); u += 4.1)
      line('white', ...span(B.e - d * u, B.e - d * (u + 1.3)), x, 0.12);
    const f = s => (s - B.t) / (B.b - B.t); // the bars' edge slants across to let them in
    line(
      'white',
      ...span(B.t, B.b),
      s => inner(d)(s) + (outer(d)(s) - inner(d)(s)) * Math.min(1, Math.max(0, f(s))),
      0.2,
    );
    if (here(B.e)) grid('white', span(B.e - 0.2, B.e + 0.2), s => [e(s).x0 + 0.1, e(s).x1 - 0.1], 0.007);
    if (here(B.e - d * 10)) turnArrow(o, W, B.e - d * 10, (e(B.e).x0 + e(B.e).x1) / 2, d);
  }
  const shut = s => all.some(q => (s - q.t) * q.d > -1.2); // the bars stop where a bay starts
  for (let s = Math.ceil((M0 + 2) / 7) * 7; s < M1 - 4; s += 7) {
    const l = Math.max(1.6, (e(s).x1 - e(s).x0) * 1.3),
      b = e(s),
      a = e(s + l); // further along on the west side
    if (!here(s) || shut(s) || shut(s + l) || island(s)) continue;
    const p = [
      W(s + l, a.x0 + 0.1, 0.006),
      W(s, b.x1 - 0.1, 0.006),
      W(s + 0.6, b.x1 - 0.1, 0.006),
      W(s + l + 0.6, a.x0 + 0.1, 0.006),
    ];
    o.quad('white', ...p, [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1]);
  }
}
/** the arrow in a right-turn bay: cell 7 of the road paint picture */
function turnArrow(o, W, s, x, d) {
  const v = (a, b) => W(s + b * d * 2.9, x + a * d * 0.85, 0.012);
  o.quad('decal', v(-1, -1), v(1, -1), v(1, 1), v(-1, 1), [0, 1, 0], [0.75, 0, 1, 0, 1, 0.5, 0.75, 0.5]);
}

/** the lane beside the kerb: where its green blocks are, and where nobody may park. d is the way its traffic goes */
export function kerbLane(R, p0, p1, d) {
  const { c0, c1, a: sa, b: sb } = run(R, p0, p1);
  const from = d > 0 ? c0 : c1,
    to = ahead(c0, c1, d),
    s0 = d > 0 ? sa : sb,
    s1 = d > 0 ? sb : sa,
    L = sb - sa,
    big = c => c && !c.minor && !c.ghost;
  const end = big(to) ? QUIET.before : to ? QUIET.minor : 0,
    start = big(from) ? QUIET.after : from ? QUIET.minor : 0,
    green = [];
  if (big(to) && L > 90)
    green.push(span(s1 - d * (BAY.stop + QUIET.before - 6), s1 - d * (BAY.stop + QUIET.before - 6 + GREEN)));
  for (let u = from ? 4 : 20; u + GREEN < L - end - 20; u += EVERY)
    if (L > 30) green.push(span(s0 + d * u, s0 + d * (u + GREEN)));
  const no = [
    [start, s0, s0 + d * Math.min(start, L)],
    [end, s1, s1 - d * Math.min(end, L)],
  ]
    .filter(q => q[0] && L > 14)
    .map(q => span(q[1], q[2]));
  const halts = busStops(R, -d).filter(([a, b]) => b > sa && a < sb),
    clear = green.filter(([a, b]) => !halts.some(q => b > q[0] && a < q[1]));
  return {
    lead: from && L > 30 ? s0 + d * 4 : null,
    green: clear,
    no,
    ends: big(to) && L > 60 ? [s1 - d * BAY.stop, d] : null,
    free: s => ![...clear, ...no, ...halts].some(([a, b]) => s > a - 3.2 && s < b + 3.2),
  };
}
/** a green block; the one after a junction starts on a slant, so that traffic can cross into it. left: the kerb is at x0 */
export function greenBlock(K, grid, e, a, b, d, left, sa, sb) {
  const first = K.lead != null && Math.abs((d > 0 ? a : b) - K.lead) < 0.1,
    cut = s => (first ? Math.max(0, 1 - Math.abs(s - K.lead) / SLANT) : 0);
  const rows = first
    ? [a, b, ...[0.25, 0.5, 0.75, 1].map(f => K.lead + d * SLANT * f)].sort((p, q) => p - q)
    : [a, (a + b) / 2, b];
  const keep = [...new Set([Math.max(a, sa), ...rows, Math.min(b, sb)])]
    .filter(s => s >= sa && s <= sb)
    .sort((p, q) => p - q);
  if (keep.length > 1)
    grid(
      'bike',
      keep,
      s => {
        const x0 = e(s).x0 + 0.12,
          x1 = e(s).x1 - 0.12,
          w = (x1 - x0) * (1 - cut(s));
        return left ? [x0, x0 + w] : [x1 - w, x1];
      },
      0.004,
    );
}
/** broken yellow lines along the kerb where nobody may stop. x gives the kerb at s, side which way the road lies from it */
export function noStopping(K, draw, x, side, sa, sb) {
  const line = within(draw, sa, sb);
  for (const [a, b] of K.no)
    for (let s = a + 1; s + 1 < b; s += 2) line('yellow', s, s + 1, q => x(q) + side * 0.34, 0.12);
}
/** the line between the kerb lane and the traffic lane: solid along the bus lane, short green and white bars where it ends at a junction */
export function kerbLine(draw, R, x, sa, sb, d) {
  const { ends } = kerbLane(R, sa, sb, d),
    { c0, c1, a: A, b: Z } = run(R, sa, sb),
    line = within(draw, sa, sb),
    M0 = c0 ? A + 6.2 : A,
    M1 = c1 ? Z - 6.2 : Z;
  if (!ends) {
    line('white', M0, M1, x, 0.12);
    return;
  }
  const [e] = ends,
    a = e - d * QUIET.before,
    bar = (u, l) => {
      for (const [m, g] of [
        ['bike', -1],
        ['white', 1],
      ])
        line(m, ...span(e - d * u, e - d * (u + l)), s => x(s) + g * d * 0.1, 0.2);
    };
  line('white', ...span(d > 0 ? M0 : M1, a), x, 0.12);
  bar(0, BAY.solid);
  for (let u = BAY.solid + 3.6; u + 1.3 < QUIET.before; u += 4.1) bar(u, 1.3);
}

/** short dashes that carry the lane lines over a junction */
export function through({ T, at, sa, sb, line }) {
  T.forEach((q, i) => {
    const p = T[i + 1];
    if (p && [q.t, p.t].sort().join() === 'lane,peak')
      for (let s = sa + 1; s + 1 < sb; s += 4.2) line('white', s, s + 1, v => at(v)[i].x1, 0.1);
  });
}
/** cars waiting in the right-turn bays when the picture opens */
export function waiting(R) {
  const out = [];
  for (const c of R.cross)
    if (!c.minor && !c.ghost)
      for (const d of [1, -1]) {
        const s0 = c.s - d * (c.hw + BAY.stop + 0.7),
          q = R.layout(s0).find(l => l.t === 'flush');
        if (!q) continue;
        const n = 1 + ((hash(c.s, d) * 2.4) | 0);
        for (let j = 0; j < n; j++) {
          const s = s0 - d * (2.5 + j * 6.4),
            x = (q.x0 + q.x1) / 2,
            r = hash(s, 7);
          if (R.layout(s).some(l => l.t === 'flush'))
            out.push({
              k: r < 0.45 ? 'hybrid' : r < 0.75 ? 'suv' : 'sedan',
              t: 'flush',
              d,
              s,
              s0: s,
              x,
              px: x,
              tx: x,
              v: 0,
              vm: 0,
              len: 5,
              r,
              j: 0,
              still: 1,
            });
        }
      }
  return out;
}
