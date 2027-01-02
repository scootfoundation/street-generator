// Bridges that carry another road or a path over the street. The land beside the street rises to meet them (see ground.js), and here is the
// deck itself, with its parapets and piers. The map says where a bridge is and not how high, so it clears the street by what is usual.
// In metres. No renderer in here.
import { hash } from '../noise.js';
import { underneath } from './on-bridge.js';
import { inside, poly, ribbons, rings } from '../real/geom.js';

export const CLEAR = 5.3, // under the deck. A guess from what is usual over a motorway, not from a standard
  DEEP = 1.1, // the deck from top to bottom
  TOP = CLEAR + DEEP;
const SPAN = 32; // between the columns of a viaduct
const BANK = 9, // the slope from the edge of the street up to the end of the bridge
  FLAT = 6, // the land keeps its full height this far round the deck
  FADE = 130; // and comes down to where it was over this much more
const STEEP = 0.07; // a ramp climbs no faster than this
const CONC = [0.78, 0.77, 0.74],
  STEEL = [0.6, 0.63, 0.66],
  KERB = [0.34, 0.35, 0.36];
const UP = [0, 1, 0];
export const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** the bridges over street R, worked out once: [{ r: the road on it, p: its line, made longer to reach the top of both banks, s }] */
export function overbridges(R) {
  if (R.over) return R.over;
  const all = (R.geo?.roads || []).filter(r => r.bridge),
    reach = R.bl + BANK + 1,
    out = [];
  for (const r of all) delete r.over;
  const U = underneath(R); // where the street is a bridge, others there are level with it unless the map has them higher still
  for (const r of U?.beside || []) r.over = 1;
  const level = (r, s) => U && r.bridge < 2 && s > U.a - 12 && s < U.b + 12;
  const lat = p => R.path.nearest(...p);
  const meets = new Map(),
    key = p => p.map(v => v.toFixed(1)).join();
  for (const r of all) for (const p of [r.p[0], r.p.at(-1)]) meets.set(key(p), (meets.get(key(p)) || 0) + 1);
  const on = all.filter(r =>
    dense(r.p).some((p, i, A) => {
      const q = lat(p),
        b = A[i ? i - 1 : 1],
        f = R.path.at(q.s),
        along =
          Math.abs((p[0] - b[0]) * f.tx + (p[1] - b[1]) * f.tz) / (Math.hypot(p[0] - b[0], p[1] - b[1]) || 1);
      if (along > 0.85 || level(r, q.s)) return false; // it runs beside the street, on the same bridge
      return (
        Math.abs(q.x) < R.bl && q.d < Math.abs(q.x) + 1 && q.s > -R.ext[0] + 8 && q.s < R.L + R.ext[1] - 8
      );
    }),
  );
  // and what carries on from them: a viaduct is drawn in several pieces
  for (let i = 0; i < on.length; i++)
    for (const r of all)
      if (
        !on.includes(r) &&
        !U?.beside.includes(r) &&
        [r.p[0], r.p.at(-1)].some(p => [on[i].p[0], on[i].p.at(-1)].some(q => key(p) === key(q)))
      )
        on.push(r);
  for (const r of on) {
    let p = r.p.map(q => q.slice());
    const ends = []; // where it meets the land
    for (const end of [0, 1]) {
      if (end) p.reverse();
      if (meets.get(key(p[0])) < 2) {
        const [a, b] = p,
          l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1,
          v = [(a[0] - b[0]) / l, (a[1] - b[1]) / l];
        let n = 0;
        while (n < 60 && Math.abs(lat([a[0] + v[0] * n, a[1] + v[1] * n]).x) < reach) n += 0.5;
        if (n) p.unshift([a[0] + v[0] * n, a[1] + v[1] * n]);
        ends.push(p[0]);
      }
      if (end) p.reverse();
    }
    const mid = dense(p).sort((a, b) => Math.abs(lat(a).x) - Math.abs(lat(b).x))[0];
    out.push({ r, p, ends, s: lat(mid).s });
    r.over = 1; // drawn here and not with the streets around
  }
  return (R.over = out);
}
export const dense = p => {
  const out = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1], p[i]],
      n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
};
export const gap = (p, x, z) => {
  let m = 1e9;
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1], p[i]],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      f = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    m = Math.min(m, Math.hypot(a[0] + dx * f - x, a[1] + dz * f - z));
  }
  return m;
};

/**
 * The land with its rises to the bridges over street R: land(x, z) as it was, off(x, z): metres from the middle of the street, line(s): the
 * street's own height. Returns land itself where there is no bridge
 */
export function risen(R, land, off, line) {
  const B = overbridges(R);
  if (!B.length) return land;
  for (const b of B) {
    // where the land beside the street already stands above it, as by a cutting, the bridge meets it there
    const ends = [b.p[0], b.p.at(-1)].map(q => {
      const n = R.path.nearest(...q);
      return land(...R.path.pos(b.s, Math.sign(n.x) * (R.bl + 48)));
    });
    const own = line(b.s);
    b.y = own + Math.max(TOP, (ends[0] + ends[1]) / 2 - own);
  }
  // a stream or a pond stays down where it is, in a dip that stops short of the ends of the bridge
  const wet = (R.geo?.water || []).filter(w => B.some(b => b.ends.some(e => gap(w.p, ...e) < FLAT + FADE)));
  const dry = (x, z) => {
    if (!wet.length) return 1;
    const d = Math.min(...wet.map(w => (inside(w.p, x, z) ? 0 : gap([...w.p, w.p[0]], x, z)))),
      end = Math.min(1e9, ...B.flatMap(b => b.ends.map(e => Math.hypot(e[0] - x, e[1] - z) - b.r.w / 2)));
    return Math.max(smooth(1, 14, d), 1 - smooth(1, 10, end));
  };
  for (const b of B) b.y = Math.max(...B.filter(q => Math.abs(q.s - b.s) < 40).map(q => q.y)); // side by side, they are level
  const up = (x, z) => {
    let k = 0,
      y = 0;
    for (const b of B) {
      const v =
        1 -
        smooth(
          FLAT,
          FLAT + FADE,
          Math.min(1e9, ...b.ends.map(e => Math.hypot(e[0] - x, e[1] - z))) - b.r.w / 2,
        );
      if (v > k) [k, y] = [v, b.y];
    }
    const h = land(x, z);
    return k ? h + (y - h) * k * smooth(R.bl, R.bl + BANK, off(x, z)) * dry(x, z) : h;
  };
  return ramped(R, B, up, land, off);
}
/** the raised land with the ramps laid through it: level from side to side, no steeper than a car can take, and low where a bridge passes over */
function ramped(R, B, up, land, off) {
  const ramps = (R.geo?.roads || []).filter(r => r.slip > 1 && !r.bridge),
    under = (p, half) =>
      B.some(b => gap(b.p, ...p) < b.r.w / 2 + 3) || Math.abs(R.path.nearest(...p).x) < R.bl + half;
  return levels(
    ramps,
    up,
    (x, z, half) => (under([x, z], half) ? land(x, z) : up(x, z)),
    (x, z, at) => {
      const l = land(x, z);
      return l + (at - l) * smooth(R.bl, R.bl + 3, off(x, z)); // the street itself stays where it is
    },
  );
}
/** the land up(x, z) with ramps laid level through it. want(x, z, half): how high one would like to be, bed: its height once it is there */
export function levels(ramps, up, want, bed = (x, z, at) => at) {
  if (!ramps.length) return up;
  const all = new Map(), // one height for each place, so that ramps drawn in several pieces join
    key = p => p.map(v => v.toFixed(1)).join();
  const lines = ramps.map(r => {
    const half = (r.w || 5) / 2 + 2.5,
      P = dense(r.p),
      H = P.map(p => {
        const k = key(p);
        if (!all.has(k)) all.set(k, { h: want(...p, half) });
        return all.get(k);
      }),
      x = P.map(p => p[0]),
      z = P.map(p => p[1]),
      m = half + BANK;
    return {
      P,
      H,
      half,
      box: [Math.min(...x) - m, Math.min(...z) - m, Math.max(...x) + m, Math.max(...z) + m],
    };
  });
  for (let n = 0, more = true; more && n < 20; n++) {
    more = false;
    for (const { P, H } of lines)
      for (const d of [1, -1])
        for (let i = d > 0 ? 1 : P.length - 2; i >= 0 && i < P.length; i += d) {
          const most = H[i - d].h + STEEP * Math.hypot(P[i][0] - P[i - d][0], P[i][1] - P[i - d][1]);
          if (H[i].h > most + 0.001) {
            H[i].h = most;
            more = true;
          }
        }
  }
  return (x, z) => {
    let best = 1e9,
      at = 0,
      half = 0;
    for (const l of lines) {
      if (x < l.box[0] || z < l.box[1] || x > l.box[2] || z > l.box[3]) continue;
      for (let i = 0; i < l.P.length; i++) {
        const d = Math.hypot(l.P[i][0] - x, l.P[i][1] - z);
        if (d < best) [best, at, half] = [d, l.H[i].h, l.half];
      }
    }
    const h = up(x, z);
    if (best >= half + BANK) return h;
    const b = bed(x, z, at);
    return b + (h - b) * smooth(half, half + BANK, best);
  };
}

/** draws the bridges over street R in scene o, before it is laid over the land */
export function drawOverbridges(o, R) {
  const B = overbridges(R);
  if (!B.length) return;
  for (const b of B) b.area = rings(poly(rings(ribbons([{ p: b.p, w: b.r.w + 0.2 }]))));
  for (const b of B) under(o, b);
  o.fixed(0, () => {
    for (const b of B) deck(o, R, b, B);
  });
}
/** nothing that stands by the street may stick up through a deck */
function under(o, b) {
  take(o, (k, x, z) => gap(b.p, x, z) < b.r.w / 2 + 2.6);
}
/** takes away every copy of a model k that stands at x, z for which hit(k, x, z) holds */
export function take(o, hit) {
  for (const k in o.inst) {
    const q = o.inst[k],
      stay = [];
    for (let i = 0; i < q.cell.length; i++) if (!hit(k, q.m[i * 16 + 12], q.m[i * 16 + 14])) stay.push(i);
    if (stay.length === q.cell.length) continue;
    q.m = stay.flatMap(i => q.m.slice(i * 16, i * 16 + 16));
    q.c = stay.flatMap(i => q.c.slice(i * 3, i * 3 + 3));
    q.cell = stay.map(i => q.cell[i]);
    if (q.fix) q.fix = new Map(stay.flatMap((i, j) => (q.fix.has(i) ? [[j, q.fix.get(i)]] : [])));
  }
}

/** the deck of bridge b. own(x, z): is this spot on the street itself, where the street is the bridge and this one joins it */
export function deck(o, R, b, B, own) {
  const P = dense(b.p),
    car = b.r.k !== 'path',
    half = b.r.w / 2 + (car ? 0 : 0.2),
    y = b.y;
  const gone = own && P.map(p => own(...p));
  // which way is across, at each point
  const N = P.map((p, i) => {
    const a = P[Math.max(0, i - 1)],
      c = P[Math.min(P.length - 1, i + 1)],
      l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l];
  });
  const at = (i, w, h) => [P[i][0] + N[i][0] * w, h, P[i][1] + N[i][1] * w];
  let u = 0;
  const len = P.map((p, i) => (i ? (u += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1])) : 0));
  /** a strip along the bridge between two places across it, [across, up] each */
  const strip = (mat, [w0, h0], [w1, h1], col, skip) => {
    const l = Math.hypot(w1 - w0, h1 - h0),
      up = (w1 - w0) / l,
      out = -(h1 - h0) / l;
    for (let i = 1; i < P.length; i++) {
      if (skip?.[i] || (gone?.[i] && gone[i - 1])) continue;
      const v = [at(i - 1, w0, h0), at(i - 1, w1, h1), at(i, w1, h1), at(i, w0, h0)],
        n = [N[i][0] * out, up, N[i][1] * out];
      solid(o, mat, v, n, [0, len[i - 1], l, len[i - 1], l, len[i], 0, len[i]], col);
    }
  };
  strip('asphalt', [-half, y], [half, y]);
  const edge = {};
  for (const e of [-1, 1]) {
    const m = P.length >> 1,
      beside = at(m, e * (half + 2), 0),
      joined = B.some(q => q !== b && q.area.some(r => inside(r, beside[0], beside[2]))), // the other half of a divided road, or a cycleway
      walk = joined || !car || b.r.fast ? 0.3 : 1.9,
      w = half + walk;
    edge[e] = w;
    // where another road joins or leaves on the bridge, nothing stands between the two
    const open = P.map((_, i) => {
      const [x, , z] = at(i, e * (w + 0.1), 0);
      return (
        own?.(x, z) || B.some(q => q !== b && q.r.k !== 'path' && car && q.area.some(r => inside(r, x, z)))
      );
    });
    const skip = open.map((v, i) => v || open[i - 1]);
    const S = (mat, a, c, col) =>
      e > 0 ? strip(mat, a, c, col, skip) : strip(mat, [-c[0], c[1]], [-a[0], a[1]], col, skip); // both given from the road outwards
    if (car) {
      S('kerb', [half, y + 0.15], [half + 0.17, y + 0.15], KERB);
      S('kerb', [half, y], [half, y + 0.15], KERB);
      S(joined ? 'conc' : 'flags', [half + 0.17, y + 0.15], [w, y + 0.15]);
    } else S('conc', [half, y], [w, y]);
    // the outside of the deck, and a parapet
    const top = joined ? y + 0.15 : y + (car ? 0.95 : 0.25);
    S('precast', [w + 0.25, top], [w + 0.25, y - DEEP], CONC);
    S('precast', [w, top], [w + 0.25, top], CONC);
    S('precast', [w, y], [w, top], CONC);
    if (!joined) railing(o, at, P, e * (w + 0.12), top, car ? 0.3 : 1.15, skip);
  }
  strip('precast', [edge[1] + 0.25, y - DEEP], [-edge[-1] - 0.25, y - DEEP], CONC);
  if (car && b.r.mid)
    for (let i = 2; i + 2 < P.length; i += 5)
      solid(
        o,
        'white',
        [
          at(i, -0.06, y + 0.006),
          at(i, 0.06, y + 0.006),
          at(i + 1, 0.06, y + 0.006),
          at(i + 1, -0.06, y + 0.006),
        ],
        UP,
        [0, 0, 0.12, 0, 0.12, 2, 0, 2],
      );
  if (b.r.fast)
    for (let w = -Math.floor((half - 1.2) / 3.5) * 3.5; w < half - 1; w += 3.5)
      for (let i = 1; i + 2 < P.length; i += 6)
        solid(
          o,
          'white',
          [
            at(i, w - 0.06, y + 0.006),
            at(i, w + 0.06, y + 0.006),
            at(i + 1, w + 0.06, y + 0.006),
            at(i + 1, w - 0.06, y + 0.006),
          ],
          UP,
          [0, 0, 0.12, 0, 0.12, 2, 0, 2],
        );
  if (!own) piers(o, R, { P, N, at, edge, y });
  // and every so often where it is a viaduct
  for (let i = 8, last = -99; i < P.length - 8; i++) {
    const [x, , z] = at(i, 0, 0),
      foot = o.G ? o.G.H(x, z) : 0;
    if (len[i] - last < SPAN || Math.abs(R.path.nearest(x, z).x) < R.bl + 12 || foot > y - DEEP - 2) continue;
    last = len[i];
    const c = [-edge[-1] + 0.3, edge[1] - 0.3],
      n = Math.max(1, Math.ceil((c[1] - c[0]) / 9));
    beam(o, at(i, c[0], 0), at(i, c[1], 0), y - DEEP - 0.9, y - DEEP, 0.6);
    for (let j = 0; j < n; j++) {
      const q = at(i, c[0] + ((c[1] - c[0]) * (j + 0.5)) / n, 0);
      if (!inRoad(R, q)) column(o, q, foot - 0.3, y - DEEP - 0.9, 0.6);
    }
  }
  if (car) traffic(o, R, b, { P, N, at, half, y });
}
/** a quad turned so that it is seen from the side n points to */
export function solid(o, mat, v, n, uv, col) {
  const e = (p, q) => [0, 1, 2].map(j => q[j] - p[j]),
    a = e(v[0], v[2]),
    b = e(v[1], v[3]),
    c =
      (a[1] * b[2] - a[2] * b[1]) * n[0] +
      (a[2] * b[0] - a[0] * b[2]) * n[1] +
      (a[0] * b[1] - a[1] * b[0]) * n[2];
  if (c < 0) {
    v = v.toReversed();
    uv = [3, 2, 1, 0].flatMap(j => [uv[j * 2], uv[j * 2 + 1]]);
  }
  o.quad(mat, ...v, n, uv, col);
}
/** a square bar from a to b, t thick */
export function bar(o, a, b, t, col) {
  const d = [0, 1, 2].map(j => b[j] - a[j]),
    flat = Math.hypot(d[0], d[2]),
    s = flat < 0.01 ? [1, 0, 0] : [-d[2] / flat, 0, d[0] / flat],
    q = flat < 0.01 ? [0, 0, 1] : UP,
    c = (p, i, j) => [0, 1, 2].map(k => p[k] + (s[k] * i + q[k] * j) * (t / 2));
  const l = Math.hypot(...d);
  for (const [i, j, k, m, n] of [
    [-1, 1, 1, 1, q],
    [1, 1, 1, -1, s],
    [1, -1, -1, -1, q.map(v => -v)],
    [-1, -1, -1, 1, s.map(v => -v)],
  ])
    solid(o, 'metal', [c(a, i, j), c(a, k, m), c(b, k, m), c(b, i, j)], n, [0, 0, t, 0, t, l, 0, l], col);
}
function railing(o, at, P, w, y, h, skip) {
  for (let i = 1; i < P.length; i++) {
    if (skip[i]) continue;
    for (const f of h > 0.6 ? [1, 0.75, 0.5, 0.25] : [1])
      bar(o, at(i - 1, w, y + h * f), at(i, w, y + h * f), f === 1 ? 0.07 : 0.03, STEEL);
    bar(o, at(i, w, y), at(i, w, y + h), 0.05, STEEL);
  }
}

/** is there a road on the ground here, other than the motorway itself, that a column would stand in? */
const inRoad = (R, [x, , z]) =>
  R.geo.roads.some(
    r => !r.bridge && (!r.fast || r.slip > 1) && r.k !== 'path' && gap(r.p, x, z) < (r.w || 5) / 2 + 1,
  );

/** rows of columns under a deck: in the middle of the street if there is a median to stand on, and behind each edge of the road */
function piers(o, R, { P, N, at, edge, y }) {
  const A = R.layout(R.path.nearest(...P[P.length >> 1]).s),
    flat = A.filter(q => !q.h),
    med = A.find(q => q.h && q.w > 0.7 && q.x0 > flat[0]?.x0 && q.x1 < flat.at(-1)?.x1),
    want = [flat[0].x0 - 1.6, med && (med.x0 + med.x1) / 2, flat.at(-1).x1 + 1.6].filter(
      v => v !== undefined,
    );
  for (const x of want) {
    // a row that would stand in a ramp goes to the far side of it
    const out = x === want[0] ? -1 : x === want.at(-1) ? 1 : 0,
      rows = Array.from({ length: out ? 24 : 1 }, (_, n) => row(R, { P, N, edge }, x + out * n * 0.5)),
      q = rows.find(v => v && !v.feet.some(p => inRoad(R, p))) || rows[0];
    if (!q) continue;
    const foot = o.G ? o.G.H(q.c[0], q.c[1]) : 0;
    beam(o, q.a, q.b, y - DEEP - 0.9, y - DEEP, 0.45);
    for (const p of q.feet) if (!inRoad(R, p)) column(o, p, foot - 0.3, y - DEEP - 0.9, 0.4);
  }
}
/** where a row of columns stands under a deck, x from the middle of the street. Null if the deck does not reach there */
function row(R, { P, N, edge }, x) {
  const X = P.map(p => R.path.nearest(...p).x - x),
    i = X.findIndex((v, k) => k && v * X[k - 1] <= 0);
  if (i < 1) return null;
  const f = R.path.at(R.path.nearest(...P[i]).s),
    w0 = -edge[-1] + 0.3,
    w1 = edge[1] - 0.3,
    // the row runs along the street, however the bridge crosses it
    k = 1 / Math.max(0.5, Math.abs(N[i][0] * f.tx + N[i][1] * f.tz)),
    sign = N[i][0] * f.tx + N[i][1] * f.tz > 0 ? 1 : -1,
    t = Math.abs(X[i - 1]) / (Math.abs(X[i]) + Math.abs(X[i - 1]) || 1),
    c = [0, 1].map(j => P[i - 1][j] + (P[i][j] - P[i - 1][j]) * t),
    spot = w => [c[0] + f.tx * sign * w * k, 0, c[1] + f.tz * sign * w * k],
    n = Math.max(1, Math.ceil((w1 - w0) / 6));
  return {
    c,
    a: spot(w0),
    b: spot(w1),
    feet: Array.from({ length: n }, (_, j) => spot(w0 + ((w1 - w0) * (j + 0.5)) / n)),
  };
}
export function column(o, [x, , z], y0, y1, r) {
  const M = 14,
    v = i => [Math.cos((i / M) * 2 * Math.PI), Math.sin((i / M) * 2 * Math.PI)];
  for (let i = 0; i < M; i++) {
    const [a, b, n] = [v(i), v(i + 1), v(i + 0.5)];
    solid(
      o,
      'precast',
      [
        [x + a[0] * r, y0, z + a[1] * r],
        [x + b[0] * r, y0, z + b[1] * r],
        [x + b[0] * r, y1, z + b[1] * r],
        [x + a[0] * r, y1, z + a[1] * r],
      ],
      [n[0], 0, n[1]],
      [0, y0, 0.2, y0, 0.2, y1, 0, y1],
      CONC,
    );
  }
}
function beam(o, a, b, y0, y1, t) {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]),
    d = [(b[0] - a[0]) / l, (b[2] - a[2]) / l],
    n = [-d[1], d[0]],
    v = (p, e, y) => [p[0] + n[0] * t * e, y, p[2] + n[1] * t * e];
  for (const e of [-1, 1])
    solid(
      o,
      'precast',
      [v(a, e, y0), v(b, e, y0), v(b, e, y1), v(a, e, y1)],
      [n[0] * e, 0, n[1] * e],
      [0, 0, l, 0, l, y1 - y0, 0, y1 - y0],
      CONC,
    );
  solid(
    o,
    'precast',
    [v(a, -1, y0), v(b, -1, y0), v(b, 1, y0), v(a, 1, y0)],
    [0, -1, 0],
    [0, 0, l, 0, l, t, 0, t],
    CONC,
  );
  for (const [p, e] of [
    [a, -1],
    [b, 1],
  ])
    solid(
      o,
      'precast',
      [v(p, -1, y0), v(p, 1, y0), v(p, 1, y1), v(p, -1, y1)],
      [d[0] * e, 0, d[1] * e],
      [0, 0, t, 0, t, y1 - y0, 0, y1 - y0],
      CONC,
    );
}

/** a few cars on the bridge, standing still like those in the streets around */
function traffic(o, R, b, { P, N, at, half, y }) {
  const left = R.st.drive === 'left' ? -1 : 1, // across, for someone driving along P: N points to their right
    ways = b.r.mid ? [1, -1] : [1];
  for (const d of ways)
    for (let i = 3; i < P.length - 3; i += 5) {
      const r = hash(P[i][0] + d * 7, P[i][1]);
      if (r > 0.5) continue;
      const w = b.r.mid ? left * d * (half / 2) : 0,
        v = at(i, w, y),
        t = [N[i][1] * d, -N[i][0] * d],
        g = 0.25 + ((r * 37) % 1) * 0.65;
      o.at(r < 0.2 ? 'hybrid' : r < 0.35 ? 'suv' : 'sedan', v[0], y, v[2], t[0], t[1], 1, [g, g, g * 1.03]);
    }
}
