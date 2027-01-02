// A street that is itself a bridge over a motorway, a railway or a stream. The street stays where it is, and the land falls away beside and under it to let the
// motorway through (see ground.js). Here are the deck's sides, the columns, and the motorway underneath; the railway and the stream are drawn in below-bridge.js. In metres. No renderer in here.
import { armOf } from '../model.js';
import { hash } from '../noise.js';
import { objectOf } from '../objects.js';
import { poly, ribbons, rings } from '../real/geom.js';
import { drawBelow } from './below-bridge.js';
import { bar, column, DEEP, deck, dense, gap, levels, smooth, solid, take, TOP } from './overbridges.js';

const BANK = 13, // the slope beside the motorway
  EDGE = 3, // level ground between its lanes and the slope
  NEAR = 60, // it is at its lowest this far from the street
  FAR = 290; // and back to where the map has it here
const CONC = [0.78, 0.77, 0.74],
  STEEL = [0.6, 0.63, 0.66];
const UP = [0, 1, 0];
const LANE = 3.1; // as the map's roads are drawn

// how what passes under is laid out: level ground beside it, the slope beside that, how much further below the street than a road it lies, and where along it the
// land starts to come up and is back to where the map has it. All guesses from what is usual
const ROAD = { edge: EDGE, bank: BANK, more: 0, near: NEAR, far: FAR };
const KINDS = {
  rail: { edge: 2.5, bank: 11, more: 0, near: NEAR, far: FAR },
  water: { edge: 0.6, bank: 8, more: -2.2, near: 30, far: 130 },
};
const valley = new WeakMap(); // a stream: as KINDS has it, but as wide and as deep as the bridge over it is long
const kind = r => valley.get(r) || KINDS[r.k] || ROAD;

/** what passes under street R, worked out once: { at: [where], low: [roads that are lowered], ramps, a, b: the deck's ends } or null */
export function underneath(R) {
  if (R.under !== undefined) return R.under;
  const roads = (R.geo?.roads || []).concat(R.geo?.below || []),
    decks = R.geo?.decks || [];
  if (!decks.length) return (R.under = null);
  const at = [];
  for (const r of roads) {
    if (!KINDS[r.k] && (!r.fast || r.bridge)) continue;
    const P = dense(r.p),
      Q = P.map(p => R.path.nearest(...p));
    for (let i = 1; i < P.length; i++)
      if (
        Q[i].x * Q[i - 1].x <= 0 &&
        Math.abs(Q[i].x) < 4 &&
        Q[i].d < 4 &&
        Q[i].s > 4 &&
        Q[i].s < R.L - 4 &&
        decks.some(d => gap(d, ...P[i]) < 14)
      ) {
        at.push({ p: P[i], s: Q[i].s, r });
        break;
      }
  }
  if (!at.length) return (R.under = null);
  for (const q of at) {
    if (q.r.k !== 'water') continue;
    const S = decks
      .map(d => d.map(p => R.path.nearest(...p).s))
      .find(v => Math.min(...v) < q.s + 2 && Math.max(...v) > q.s - 2);
    const half = S ? (Math.max(...S) - Math.min(...S)) / 2 : 0,
      K = KINDS.water,
      bank = Math.min(28, Math.max(K.bank, half - q.r.w / 2 - K.edge));
    valley.set(q.r, { ...K, bank, more: Math.min(0, Math.max(K.more, half * 0.16 - 5)) });
  }
  const crosses = new Set(at.map(q => q.r)),
    low = roads.filter(r => (KINDS[r.k] ? true : r.fast && !r.bridge && (!r.link || crosses.has(r)))),
    U = { at, low, ramps: roads.filter(r => r.link && !r.bridge && !crosses.has(r)) };
  const edge = q => q.r.w / 2 + kind(q.r).edge + kind(q.r).bank;
  U.a = Math.max(3, Math.min(...at.map(q => q.s - edge(q))));
  U.b = Math.min(R.L - 3, Math.max(...at.map(q => q.s + edge(q))));
  U.box = [-1, 1].flatMap(e =>
    [U.a - 40, (U.a + U.b) / 2, U.b + 40].map(s =>
      R.path.pos(Math.min(R.L, Math.max(0, s)), e * (R.bl + 20)),
    ),
  );
  // bridges beside this one, such as its cycleway or a ramp, go over on decks of their own
  U.beside = roads
    .filter(r => r.bridge === 1 && dense(r.p).some(p => low.some(q => gap(q.p, ...p) < q.w / 2)))
    .filter(r => {
      const m = R.path.nearest(...r.p[r.p.length >> 1]);
      return Math.abs(m.x) > R.bl - 1 && Math.abs(m.x) < 150;
    });
  for (const r of U.beside) r.over = 1; // drawn here and not with the streets around
  return (R.under = U);
}

/** the land with the motorway's way through it. land(x, z): as it was, line(s): the street's own height */
export function sunk(R, land, line) {
  const U = underneath(R);
  if (!U) return land;
  const box = U.low.map(r =>
    [0, 1].flatMap(j => [Math.min(...r.p.map(p => p[j])), Math.max(...r.p.map(p => p[j]))]),
  );
  const down = (x, z) => {
    let c = 1e9,
      s = 0;
    for (const q of U.at) {
      const d = Math.hypot(q.p[0] - x, q.p[1] - z);
      if (d < c) [c, s] = [d, q.s];
    }
    const h = land(x, z);
    if (c > FAR) return h;
    let most = 0;
    U.low.forEach((r, i) => {
      const b = box[i],
        { edge, bank, more, near, far } = kind(r),
        m = r.w / 2 + edge + bank;
      if (c > far || x < b[0] - m || x > b[1] + m || z < b[2] - m || z > b[3] + m) return;
      const d = gap(r.p, x, z) - r.w / 2;
      if (d > edge + bank) return;
      most = Math.min(
        most,
        Math.min(0, line(s) - TOP - more - h) *
          (1 - smooth(near, far, c)) *
          (1 - smooth(edge, edge + bank, d)),
      );
    });
    return h + most;
  };
  return levels(U.ramps, down, down);
}
/** is this spot on the street itself, near the bridge, where the land is under it? */
export function onDeck(R) {
  const U = underneath(R);
  if (!U) return null;
  const [x0, x1, z0, z1] = [0, 1].flatMap(j => [
    Math.min(...U.box.map(p => p[j])),
    Math.max(...U.box.map(p => p[j])),
  ]);
  return (x, z) => {
    if (x < x0 || x > x1 || z < z0 || z > z1) return false;
    const q = R.path.nearest(x, z);
    return Math.abs(q.x) < R.bl + 0.06;
  };
}

/** draws what holds the street up, and the motorway under it, before the scene is laid over the land */
export function drawUnder(o, R) {
  const U = underneath(R);
  if (!U) return;
  pave(o, R, U);
  slivers(o, R, U);
  o.fixed(0, () => {
    motorway(o, R, U);
    drawBelow(
      o,
      U.low.filter(r => KINDS[r.k]),
      U.at,
    );
    sides(o, R, U);
    columns(o, R, U);
    const B = U.beside.map(r => {
      const p = r.p.map(q => q.slice()),
        m = R.path.nearest(...p[p.length >> 1]);
      return { r, p, s: m.s, y: o.G.H(...R.path.pos(m.s, 0)) };
    });
    for (const b of B) {
      reach(o, b);
      b.area = rings(poly(rings(ribbons([{ p: b.p, w: b.r.w + 0.2 }]))));
    }
    for (const b of B) deck(o, R, b, B, (x, z) => Math.abs(R.path.nearest(x, z).x) < R.bl + 0.4);
  });
}
/** nothing grows on a bridge: what would be grass or a garden is paved, and there are no trees */
function pave(o, R, U) {
  const on = (x, z) => {
    const q = R.path.nearest(x, z);
    return Math.abs(q.x) < R.bl + 0.1 && q.s > U.a && q.s < U.b;
  };
  take(o, (k, x, z) => objectOf(k).rooted && on(x, z));
  for (const k of ['lawn', 'turf', 'soil']) {
    const m = o.mesh[k];
    if (!m) continue;
    const to = o.m('conc'),
      stay = [];
    for (let i = 0; i < m.i.length; i += 3) {
      const t = m.i.slice(i, i + 3),
        q = t.map(v => R.path.nearest(m.p[v * 3], m.p[v * 3 + 2])),
        s = q.map(v => v.s),
        mid = (Math.min(...s) + Math.max(...s)) / 2; // the same for both halves of a square, so the edge is straight
      if (mid < U.a || mid > U.b || q.some(v => Math.abs(v.x) > R.bl + 0.1)) {
        stay.push(...t);
        continue;
      }
      for (const v of t) {
        to.i.push(to.p.length / 3);
        to.p.push(...m.p.slice(v * 3, v * 3 + 3));
        to.n.push(...m.n.slice(v * 3, v * 3 + 3));
        to.uv.push(m.p[v * 3], m.p[v * 3 + 2]);
        to.c.push(1, 1, 1);
      }
    }
    m.i = stay;
  }
}
/** lawns are cut into triangles, some long and thinner than a hand along the deck. Once the land falls those would hang there as a curtain */
function slivers(o, R, U) {
  for (const k of ['lawn', 'turf', 'flags']) {
    const m = o.mesh[k];
    if (!m) continue;
    const stay = [];
    for (let i = 0; i < m.i.length; i += 3) {
      const t = m.i.slice(i, i + 3),
        [a, b, c] = t.map(v => [m.p[v * 3], m.p[v * 3 + 2]]),
        long = Math.max(
          ...[
            [a, b],
            [b, c],
            [c, a],
          ].map(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1])),
        ),
        thin = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / (long || 1);
      const hangs =
        thin < 0.35 &&
        long > 1.5 &&
        [a, b, c]
          .map(p => R.path.nearest(...p))
          .every(q => q.s > U.a - 15 && q.s < U.b + 15 && Math.abs(q.x) > R.bl && Math.abs(q.x) < R.bl + 3);
      if (!hangs) stay.push(...t);
    }
    m.i = stay;
  }
}
/** makes a bridge longer until both of its ends are on land */
function reach(o, b) {
  for (const end of [0, 1]) {
    if (end) b.p.reverse();
    const [a, c] = b.p,
      l = Math.hypot(a[0] - c[0], a[1] - c[1]) || 1,
      v = [(a[0] - c[0]) / l, (a[1] - c[1]) / l];
    let n = 0;
    while (n < 30 && o.G.low(a[0] + v[0] * n, a[1] + v[1] * n) < b.y - 0.35) n++;
    if (n) b.p.unshift([a[0] + v[0] * n, a[1] + v[1] * n]);
    if (end) b.p.reverse();
  }
}

/** the lanes where they pass under the street, and their lines and traffic for as far as they can be seen from it */
function motorway(o, R, U) {
  for (const r of U.low) {
    if (KINDS[r.k]) continue;
    const P = dense(r.p),
      n = Math.max(1, Math.round(r.w / LANE)),
      wide = (r.w - 0.4) / n,
      side = P.map((p, i) => {
        const a = P[Math.max(0, i - 1)],
          c = P[Math.min(P.length - 1, i + 1)],
          l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
        return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l];
      }),
      at = (i, w, up) => {
        const [x, z] = [P[i][0] + side[i][0] * w, P[i][1] + side[i][1] * w];
        return [x, o.G.low(x, z) + up, z];
      };
    const away = P.map(p => Math.min(...U.at.map(q => Math.hypot(q.p[0] - p[0], q.p[1] - p[1]))));
    for (let i = 1; i < P.length; i++) {
      if (away[i] > 190) continue;
      const strip = (mat, w0, w1, up) =>
        solid(o, mat, [at(i - 1, w0, up), at(i - 1, w1, up), at(i, w1, up), at(i, w0, up)], UP, [
          w0,
          i * 2 - 2,
          w1,
          i * 2 - 2,
          w1,
          i * 2,
          w0,
          i * 2,
        ]);
      if (Math.abs(R.path.nearest(...P[i]).x) < R.bl + 14)
        for (let k = 0; k < 4; k++) strip('asphalt', r.w * (k / 4 - 0.5), r.w * ((k + 1) / 4 - 0.5), 0.005);
      for (const e of [-1, 1]) strip('white', e * ((n * wide) / 2) - 0.07, e * ((n * wide) / 2) + 0.07, 0.02);
      if (i % 6 === 0)
        for (let k = 1; k < n; k++)
          strip('white', (k - n / 2) * wide - 0.06, (k - n / 2) * wide + 0.06, 0.02);
      if (i % 9 || i < 2) continue;
      for (let k = 0; k < n; k++) {
        const c = hash(P[i][0] + k * 5, P[i][1]);
        if (c > 0.42) continue;
        const p = at(i, (k - (n - 1) / 2) * wide, 0),
          g = 0.25 + ((c * 37) % 1) * 0.65;
        o.at(c < 0.17 ? 'hybrid' : c < 0.3 ? 'suv' : 'sedan', ...p, side[i][1], -side[i][0], 1, [
          g,
          g,
          g * 1.03,
        ]);
      }
    }
  }
}

/** the outside of the deck, a parapet with a rail on it, and the underside */
function sides(o, R, U) {
  const N = Math.ceil((U.b - U.a) / 2),
    S = Array.from({ length: N + 1 }, (_, i) => U.a + ((U.b - U.a) * i) / N),
    at = (s, x, up) => {
      const [a, b] = R.path.pos(s, x);
      return [a, o.G.H(...R.path.pos(s, 0)) + up, b];
    };
  const out = R.bl + 0.3,
    top = 1.05;
  for (let i = 1; i <= N; i++) {
    const [a, b] = [S[i - 1], S[i]],
      f = R.path.at((a + b) / 2);
    const face = (x0, y0, x1, y1, n) =>
      solid(
        o,
        'precast',
        [at(a, x0, y0), at(a, x1, y1), at(b, x1, y1), at(b, x0, y0)],
        n,
        [0, a, Math.abs(x1 - x0) + Math.abs(y1 - y0), a, Math.abs(x1 - x0) + Math.abs(y1 - y0), b, 0, b],
        CONC,
      );
    face(-out, -DEEP, out, -DEEP, [0, -1, 0]);
    for (const e of [-1, 1]) {
      const open = R.cross.some(c => {
        const q = armOf(c, e);
        return q && a < c.s + q.o + q.hw + 1 && b > c.s + q.o - q.hw - 1;
      });
      const joins = U.beside.some(r => gap(r.p, ...R.path.pos((a + b) / 2, e * (R.bl + 1))) < r.w / 2 + 1.2);
      const n = [-f.tz * e, 0, f.tx * e],
        h = open || joins ? 0 : top;
      face(e * out, h, e * out, -DEEP, n);
      if (open || joins) continue;
      face(e * R.bl, h, e * out, h, UP);
      face(
        e * R.bl,
        0,
        e * R.bl,
        h,
        n.map(v => -v),
      );
      for (const y of [0.3])
        bar(o, at(a, e * (R.bl + 0.15), h + y), at(b, e * (R.bl + 0.15), h + y), 0.07, STEEL);
      bar(o, at(b, e * (R.bl + 0.15), h), at(b, e * (R.bl + 0.15), h + 0.3), 0.05, STEEL);
    }
  }
}

/** columns beside each carriageway, in rows that run along it */
function columns(o, R, U) {
  const done = [];
  for (const { r } of U.at)
    for (const e of r.k === 'water' && r.w < 12 ? [] : [-1, 1]) {
      let last = -99;
      const P = dense(r.p);
      for (let i = 1; i < P.length; i++) {
        const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) || 1,
          x = P[i][0] - ((P[i][1] - P[i - 1][1]) / l) * e * (r.w / 2 + 1.1),
          z = P[i][1] + ((P[i][0] - P[i - 1][0]) / l) * e * (r.w / 2 + 1.1),
          q = R.path.nearest(x, z);
        if (Math.abs(q.x) > R.bl - 1 || q.s < U.a || q.s > U.b || i - last < 3) continue;
        if (done.some(d => Math.hypot(d[0] - x, d[1] - z) < 4)) continue;
        if (U.low.concat(U.ramps).some(v => gap(v.p, x, z) < v.w / 2 + 0.7)) continue;
        last = i;
        done.push([x, z]);
        const y0 = o.G.low(x, z),
          y1 = o.G.H(...R.path.pos(q.s, 0)) - DEEP;
        if (y1 - y0 > 1.5) column(o, [x, 0, z], y0 - 0.3, y1, 0.5);
      }
    }
}
