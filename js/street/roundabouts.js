// Roundabouts on the street: the round road is cut out of what the junction already has, then it gets kerbs, lines to give way at, and an
// island. Traffic and people on foot go round it. Sizes come from the map (js/real/roundabouts.js). In metres. No renderer in here.
import { armOf } from '../model.js';
import { RAISED, bounds, clear, cut, face, ground } from './slip-lanes.js';

const PAINT = /^(white|white_old|yellow|bike|buslane|decal|wear|tar|aklpaint)$/;
const UP = [0, 1, 0];
const DARK = [0.3, 0.31, 0.32];
const PALE = [0.95, 0.95, 0.93];
const N = 72; // straight pieces in a full circle

/** the roundabouts of street R: [{ s, R, r, c: the junction, x, z }] */
export function rounds(R) {
  return (R.rounds ??= R.cross
    .filter(c => c.round && !c.ghost)
    .map(c => {
      const s = c.round.u * R.L,
        [x, z] = R.path.pos(s, 0);
      return { s, x, z, R: c.round.R, r: c.round.r, c };
    }));
}

const ease = f => {
  const c = Math.cos((Math.min(1, Math.max(0, f)) * Math.PI) / 2);
  return c * c;
};
/**
 * where something that keeps to x on the street is when it goes round: { x, turn: metres across for each metre along }.
 * d: which way it goes, or 0 for people on foot, who keep outside the kerb
 */
export function roundX(R, s, x, d) {
  for (const o of rounds(R)) {
    const at = s - o.s,
      far = d ? o.R + 7 : o.R + 5;
    if (Math.abs(at) > far) continue;
    const side = d ? (d > 0 === (R.st.drive === 'left') ? -1 : 1) : x < 0 ? -1 : 1,
      to = d ? Math.min(o.R - 1.6, o.r + 0.6 + Math.max(1.5, x * side)) : o.R + 1.4,
      go = v => {
        const a = x * side;
        if (d) return a + (Math.max(a, to) - a) * ease(Math.abs(v) / far);
        return Math.max(a, Math.sqrt(Math.max(0, to * to - v * v)));
      };
    return { x: side * go(at), turn: (side * (go(at + 0.1) - go(at - 0.1))) / 0.2 };
  }
  return { x, turn: 0 };
}

/** the way of the street f = { tx, tz } turned for something that drifts that many metres across for each metre along */
export function heading(f, turn) {
  if (!turn) return f;
  const l = Math.hypot(1, turn);
  return { tx: (f.tx - f.tz * turn) / l, tz: (f.tz + f.tx * turn) / l };
}

/** cuts and builds the roundabouts of street R in scene o. Everything that stands on the footpath must be in place by now */
export function roundabouts(o, R) {
  for (const q of rounds(R)) {
    const ring = circle(q, q.R),
      hole = { cut: [ring.map(([x, z]) => [x, z])], box: bounds(ring) };
    for (const k in o.mesh) if (RAISED.test(k) || PAINT.test(k)) cut(o.mesh[k], hole, -1);
    const arms = [-1, 1]
      .filter(e => armOf(q.c, e))
      .map(e => ({ v: outward(R, q, 0, e), w: armOf(q.c, e).hw / armOf(q.c, e).m }));
    const inArm = (x, z) =>
      arms.some(
        ({ v, w }) =>
          x * v[0] + z * v[1] > 0 && x * v[0] + z * v[1] < q.R + 9 && Math.abs(x * v[1] - z * v[0]) < w,
      );
    clear(o, { all: 1, at: (x, z) => Math.hypot(x - q.x, z - q.z) < q.R + 0.3 || inArm(x - q.x, z - q.z) });
    disc(o, 'asphalt', q, 0, q.R + 0.02, -0.006);
    outerKerb(o, q, ring);
    for (const e of [-1, 1]) giveWay(o, R, q, e, 0);
    for (const e of [-1, 1]) if (armOf(q.c, e)) giveWay(o, R, q, 0, e);
    island(o, R, q);
    for (const e of [-1, 1]) splitter(o, R, q, e, 0);
    for (const e of [-1, 1]) if (armOf(q.c, e)) splitter(o, R, q, 0, e);
  }
}
const circle = (q, r) =>
  Array.from({ length: N }, (_, i) => [
    q.x + r * Math.cos((i / N) * 2 * Math.PI),
    q.z + r * Math.sin((i / N) * 2 * Math.PI),
  ]);

const at3 = ([x, z], y) => [x, y, z];
/** a flat ring from r0 to r1 at height y, or one that rises to y1 at its outside */
function disc(o, mat, q, r0, r1, y, y1 = y, col) {
  const steps = Math.max(1, Math.ceil((r1 - r0) / 3));
  for (let k = 0; k < steps; k++) {
    const at = f => [r0 + (r1 - r0) * f, y + (y1 - y) * f],
      [a, ya] = at(k / steps),
      [b, yb] = at((k + 1) / steps),
      A = circle(q, a),
      B = circle(q, b);
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N,
        v = [A[i], A[j], B[j], B[i]];
      quadUp(o, mat, [at3(v[0], ya), at3(v[1], ya), at3(v[2], yb), at3(v[3], yb)], col);
    }
  }
}

/** the kerb round the outside, wherever there is paving or grass behind it */
function outerKerb(o, q, ring) {
  const up = ground(o, { x: q.x, z: q.z })([
    'flags',
    'footseal',
    'pavers',
    'conc',
    'slab',
    'plaza',
    'lawn',
    'soil',
    'bluestone',
    'granite',
  ]);
  for (let i = 0; i < N; i++) {
    const a = ring[i],
      b = ring[(i + 1) % N],
      m = [(a[0] + b[0]) / 2 - q.x, (a[1] + b[1]) / 2 - q.z],
      l = Math.hypot(...m),
      n = [m[0] / l, m[1] / l];
    if (!up(q.x + n[0] * (q.R + 0.3), q.z + n[1] * (q.R + 0.3))) continue;
    kerb(o, a, b, n, 0.155, -0.02);
  }
}
/** one straight piece of kerb whose top lies towards n */
function kerb(o, a, b, n, y, y0 = 0, col = DARK) {
  const v = (p, h, e = 0) => [p[0] + n[0] * e, h, p[1] + n[1] * e],
    l = Math.hypot(b[0] - a[0], b[1] - a[1]),
    uv = [0, 0, 0, l, 0.17, l, 0.17, 0];
  face(o, [v(a, y0), v(b, y0), v(b, y), v(a, y)], [-n[0], 0, -n[1]], uv, col);
  face(o, [v(a, y), v(b, y), v(b, y, 0.17), v(a, y, 0.17)], UP, uv, col);
}

/** the direction from the middle of q out along an arm: an end of the street (along), or the side road on one side (across) */
function outward(R, q, along, across) {
  const f = R.path.at(q.s);
  if (along) return [f.tx * along, f.tz * along];
  const { k } = armOf(q.c, across);
  return unit([-f.tz * across + f.tx * k, f.tx * across + f.tz * k]);
}
/** dashes across the lanes that come in, along the edge of the round road. along: from which end of the street, or across: from which side */
function giveWay(o, R, q, along, across) {
  const A = across && armOf(q.c, across),
    out = outward(R, q, along, across),
    left = R.st.drive === 'left' ? 1 : -1,
    // coming in, the lanes are on the driver's left: to the right of someone looking out
    side = [-out[1] * left, out[0] * left],
    half = along ? inner(R, q.s + along * (q.R + 1), along) : A.hw / A.m - 0.3,
    r = q.R - 0.15;
  for (let w = 0.35; w + 0.5 < half; w += 0.95) {
    const v = (t, e) => {
      const u = Math.sqrt(Math.max(0, r * r - t * t)) + e;
      return [q.x + out[0] * u + side[0] * t, 0.006, q.z + out[1] * u + side[1] * t];
    };
    quadUp(o, 'white', [v(w, 0), v(w + 0.5, 0), v(w + 0.5, 0.3), v(w, 0.3)]);
  }
}
const unit = v => v.map(q => q / Math.hypot(...v));
/** how far the lanes coming in reach from the middle of the street at s */
function inner(R, s, e) {
  const l = R.layout(s).filter(q => !q.h && q.t !== 'park'),
    side = e > 0 === (R.st.drive === 'left') ? 1 : -1;
  return Math.max(0, ...l.map(q => side * (side > 0 ? q.x1 : q.x0)));
}
function quadUp(o, mat, v, col) {
  const size = v.reduce((t, p, i) => t + p[2] * v[(i + 1) % 4][0] - p[0] * v[(i + 1) % 4][2], 0); // above nothing: seen from above
  if (size < 0) v = v.toReversed();
  o.quad(
    mat,
    ...v,
    UP,
    v.flatMap(p => [p[0], p[2]]),
    col,
  );
}

/**
 * the small island between the traffic coming in and going out, where the road is not divided already. Cars have begun to swing round by
 * then (roundX), so it is widest at the round road
 */
function splitter(o, R, q, along, across) {
  const A = across && armOf(q.c, across);
  if (along) {
    const at = q.s + along * (q.R + 4);
    if (at < 2 || at > R.L - 2) return;
    const L = R.layout(at),
      two = [1, -1].every(d => L.some(v => v.t === 'lane' && v.d === d));
    if (!two || L.some(v => v.x0 < 0.3 && v.x1 > -0.3 && v.t !== 'lane')) return;
  } else if (A.hw / A.m < 2.9 || A.cw) return;
  const out = outward(R, q, along, across),
    side = [-out[1], out[0]],
    // on the street it follows the line between the lanes, which can miss the middle of the roundabout by a little
    p = (u, t) =>
      along
        ? R.path.pos(q.s + along * u, t)
        : [q.x + out[0] * u + side[0] * t, q.z + out[1] * u + side[1] * t],
    near = q.R + 0.5,
    end = q.R + 6.5,
    half = u => 0.85 - (0.6 * (u - near)) / (end - near),
    outline = [
      p(near, -half(near)),
      p(near + 0.25, 0),
      p(near, half(near)),
      p(end - 0.2, half(end)),
      p(end, 0),
      p(end - 0.2, -half(end)),
    ];
  for (let i = 0; i < outline.length; i++) {
    const [a, b] = [outline[i], outline[(i + 1) % outline.length]],
      mid = p((near + end) / 2, 0),
      n = unit([-(b[1] - a[1]), b[0] - a[0]]),
      inward = (mid[0] - a[0]) * n[0] + (mid[1] - a[1]) * n[1] > 0 ? n : n.map(v => -v);
    kerb(o, a, b, inward, 0.15, -0.02, PALE);
  }
  const [a, b, c, d, e, f] = outline.map(v => at3(v, 0.149));
  quadUp(o, 'conc', [a, b, e, f]);
  quadUp(o, 'conc', [b, c, d, e]);
  const k = R.st.drive === 'left' ? 'keepleft' : null;
  if (k) {
    const [x, z] = p(end - 0.7, 0);
    o.at(k, x, 0.14, z, out[0], out[1]);
  }
}

/** the middle: a low apron that long vehicles can run over, then a kerb, and grass with a tree where there is room */
function island(o, R, q) {
  const small = q.r < 2.6,
    a = small ? 0 : q.r - Math.min(1.5, q.r * 0.25);
  const rim = circle(q, q.r);
  const inward = (v, w) => unit([2 * q.x - v[0] - w[0], 2 * q.z - v[1] - w[1]]);
  for (let i = 0; i < N; i++) {
    const [v, w] = [rim[i], rim[(i + 1) % N]];
    kerb(o, v, w, inward(v, w), 0.05, -0.02, PALE);
  }
  disc(o, 'conc', q, a, q.r - 0.15, small ? 0.13 : 0.09, 0.05);
  if (small) return;
  const edge = circle(q, a);
  for (let i = 0; i < N; i++) {
    const [v, w] = [edge[i], edge[(i + 1) % N]];
    kerb(o, v, w, inward(v, w), 0.22, 0, DARK);
  }
  disc(o, 'lawn', q, 0, a - 0.15, 0.22 + Math.min(0.5, a * 0.07), 0.21);
  if (a < 3) return;
  const f = R.path.at(q.s);
  o.at('titoki', q.x, 0.22 + Math.min(0.5, a * 0.07), q.z, f.tx, f.tz);
}
