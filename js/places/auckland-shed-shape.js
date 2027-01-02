// The shape of a shed on any outline: a roof of low gables or saw teeth laid across it, and walls that meet that roof or
// stand above it. Openings are cut out of the walls, so a doorway has depth. Metres. No renderer in here.
import { box, minus, poly, rings, tris } from '../real/geom.js';

const FAR = 2000;

/**
 * The roof as strips across the outline, each one plane.
 * kind: 'gable' (ridges along the building), 'saw' (glazed teeth along it) or 'flat'. span: how wide one gable or tooth may be.
 * Returns { at(x, z), strips, steps, top, t(x, z) }: heights above the eave line, which is at y = 0.
 */
export function roofOver(ring, kind, { span = 30, pitch = 0.07, tooth = 2.3 } = {}) {
  const b = box(ring),
    along = kind === 'saw',
    size = along ? b.w : b.d,
    ax = along ? [b.c, b.s] : [-b.s, b.c],
    t = (x, z) => (x - b.x) * ax[0] + (z - b.z) * ax[1],
    n = kind === 'flat' ? 1 : Math.max(1, Math.round(size / span)),
    w = size / n,
    strips = [];
  for (let i = 0; i < n; i++) {
    const a = -size / 2 + i * w;
    if (kind === 'flat') strips.push([a, a + w, 0.5, 0]);
    else if (along) strips.push([a, a + w, 0, tooth]);
    else {
      const up = (w / 2) * pitch;
      strips.push([a, a + w / 2, 0, up], [a + w / 2, a + w, up, 0]);
    }
  }
  const high = (s, v) => s[2] + ((s[3] - s[2]) * (v - s[0])) / (s[1] - s[0]),
    of = v => strips.find(s => v <= s[1]) || strips.at(-1);
  return {
    box: b,
    ax,
    t,
    strips,
    top: Math.max(...strips.flatMap(s => [s[2], s[3]])),
    at: (x, z) => high(of(t(x, z)), t(x, z)),
    high,
    point: (v, u) => [b.x + ax[0] * v - ax[1] * u, b.z + ax[1] * v + ax[0] * u],
    // where a strip's own line crosses the outline: pairs of distances along it
    chords(v) {
      const out = [];
      for (let i = 0; i < ring.length; i++) {
        const p = ring[i],
          q = ring[(i + 1) % ring.length],
          a = t(...p) - v,
          c = t(...q) - v;
        if (a > 0 === c > 0) continue;
        const f = a / (a - c),
          x = p[0] + (q[0] - p[0]) * f - b.x,
          z = p[1] + (q[1] - p[1]) * f - b.z;
        out.push(-x * ax[1] + z * ax[0]);
      }
      out.sort((m, n) => m - n);
      return out;
    },
  };
}

/** draws the roof at eave height h; the ribs of the sheets run down the slope */
export function layRoof(o, mat, ring, R, h, col) {
  const big = (from, to) => poly([[R.point(from, -FAR), R.point(from, FAR), R.point(to, FAR), R.point(to, -FAR)]]),
    m = o.m(mat);
  for (const s of R.strips) {
    const piece = minus(poly([ring]), big(-FAR, s[0]), big(s[1], FAR)),
      g = tris(piece, 60),
      base = m.p.length / 3,
      k = (s[3] - s[2]) / (s[1] - s[0]),
      l = Math.hypot(1, k);
    for (const [x, z] of g.p) {
      const v = R.t(x, z),
        u = -(x - R.box.x) * R.ax[1] + (z - R.box.z) * R.ax[0];
      m.p.push(x, h + R.high(s, v), z);
      m.n.push((-k * R.ax[0]) / l, 1 / l, (-k * R.ax[1]) / l);
      m.uv.push(u, v * l);
      m.c.push(...col);
    }
    for (let i = 0; i < g.i.length; i += 3) {
      const [p, q, r] = [g.p[g.i[i]], g.p[g.i[i + 1]], g.p[g.i[i + 2]]],
        up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
      m.i.push(base + g.i[i], base + g.i[i + (up ? 1 : 2)], base + g.i[i + (up ? 2 : 1)]);
    }
  }
}

/** how high the wall on face f reaches: [[u, y], ...] from left to right, following roof R from eave height h */
export function underRoof(f, R, h) {
  const v0 = R.t(f.ox, f.oz),
    v1 = R.t(f.ox + f.ux * f.W, f.oz + f.uz * f.W),
    d = v1 - v0,
    out = [],
    add = (u, y) => out.push([u, h + y]),
    order = d >= 0 ? R.strips : R.strips.slice().reverse();
  if (Math.abs(d) < 0.05) {
    const y = R.at(f.ox + (f.ux * f.W) / 2 - f.nx * 0.05, f.oz + (f.uz * f.W) / 2 - f.nz * 0.05);
    return [
      [0, h + y],
      [f.W, h + y],
    ];
  }
  for (const s of order) {
    const a = Math.max(Math.min(v0, v1), s[0]),
      b = Math.min(Math.max(v0, v1), s[1]);
    if (b - a < 1e-4) continue;
    for (const v of d > 0 ? [a, b] : [b, a]) add(((v - v0) / d) * f.W, R.high(s, v));
  }
  out[0][0] = 0;
  out.at(-1)[0] = f.W;
  return out;
}

/**
 * A wall with openings. top: [[u, y], ...]. bands: [{ to, mat, col }] from the ground up, the last one reaching the top;
 * col may be a function of u, for panels painted in turn. holes: [{ u0, u1, v0, v1 }], which must not overlap. cuts: more
 * places to divide it, so that colours change there.
 */
export function wall(o, f, top, bands, holes = [], cuts = [], uo = 0) {
  const at = (u, v) => [f.ox + f.ux * u, v, f.oz + f.uz * u],
    edge = [...new Set([...top.map(p => p[0]), ...holes.flatMap(q => [q.u0, q.u1]), ...cuts].map(u => +u.toFixed(3)))]
      .filter(u => u >= 0 && u <= f.W + 0.001)
      .sort((a, b) => a - b);
  const reach = (a, b) => {
    // the top between two neighbouring edges
    const m = (a + b) / 2;
    for (let i = 1; i < top.length; i++) {
      const [p, q] = [top[i - 1], top[i]];
      if (q[0] - p[0] < 1e-4 || m < p[0] || m > q[0]) continue;
      const y = u => p[1] + ((q[1] - p[1]) * (u - p[0])) / (q[0] - p[0]);
      return [y(a), y(b)];
    }
    return [top.at(-1)[1], top.at(-1)[1]];
  };
  for (let i = 1; i < edge.length; i++) {
    const a = edge[i - 1],
      b = edge[i];
    if (b - a < 0.002) continue;
    const [ya, yb] = reach(a, b),
      cut = holes.filter(q => q.u0 < b - 0.001 && q.u1 > a + 0.001).sort((p, q) => p.v0 - q.v0);
    let from = -0.3;
    bands.forEach((c, k) => {
      const last = k === bands.length - 1,
        to = last ? Infinity : c.to,
        col = typeof c.col === 'function' ? c.col((a + b) / 2) : c.col,
        put = (v0, v1) => {
          const p = v1 === Infinity ? ya : v1,
            q = v1 === Infinity ? yb : v1;
          if (Math.max(p, q) - v0 < 0.004) return;
          const s = c.turn ? [v0, a, v0, b, q, b, p, a] : [a + uo, v0, b + uo, v0, b + uo, q, a + uo, p];
          o.quad(c.mat, at(a, v0), at(b, v0), at(b, q), at(a, p), [f.nx, 0, f.nz], s, col);
        };
      let v = from;
      for (const q of cut) {
        if (q.v1 <= v || q.v0 >= to) continue;
        if (q.v0 > v) put(v, q.v0);
        v = Math.max(v, q.v1);
      }
      if (v < to) put(v, to);
      from = to;
    });
  }
}
