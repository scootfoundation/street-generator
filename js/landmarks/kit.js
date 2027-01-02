// What a landmark's own model is made with: round bodies, rings, bars and plates, in metres from the middle of its foot, y up.
// Everything takes { kind, col, lit }:
//   kind  'c' plain, 'g' glass, 'm' metal: the materials mark_... in materials.js
//   col   '#rrggbb', or the three numbers of paint()
//   lit   what it gives off after dark: [red, green, blue], where 1 is a footpath under a street lamp (see glow.js), or a function of height
const channel = v => (v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const paint = h => [1, 3, 5].map(i => channel(parseInt(h.slice(i, i + 2), 16) / 255));
const DARK = [0, 0, 0];

export function kit(out, x0, y0, z0, turn = 0) {
  const ct = Math.cos(turn),
    st = Math.sin(turn),
    mesh = k => (out[k] ||= { p: [], n: [], uv: [], c: [], i: [] });

  /** one flat or gently curved face of 3 or 4 corners. N: one direction, or one for each corner; the face turns to look that way */
  function face(V, N, { kind = 'c', col, lit }) {
    const m = mesh(kind),
      s = m.p.length / 3,
      C = typeof col === 'string' ? paint(col) : col,
      each = Array.isArray(N[0]);
    m.g ||= [];
    while (m.g.length < m.p.length) m.g.push(0); // whatever came before gives off nothing
    V.forEach(([x, y, z], j) => {
      const n = each ? N[j] : N;
      m.p.push(x0 + x * ct - z * st, y0 + y, z0 + x * st + z * ct);
      m.n.push(n[0] * ct - n[2] * st, n[1], n[0] * st + n[2] * ct);
      m.uv.push(0, 0);
      m.c.push(...C);
      m.g.push(...(typeof lit === 'function' ? lit(y) : lit || DARK));
    });
    const [a, b, c] = V,
      u = b.map((v, i) => v - a[i]),
      w = c.map((v, i) => v - a[i]),
      f = each ? N[0] : N,
      front = (u[1] * w[2] - u[2] * w[1]) * f[0] + (u[2] * w[0] - u[0] * w[2]) * f[1] + (u[0] * w[1] - u[1] * w[0]) * f[2] > 0;
    for (let j = 2; j < V.length; j++) m.i.push(s, s + (front ? j - 1 : j), s + (front ? j : j - 1));
  }

  /** a round body. P: [height, radius] from the foot up, or down along the outline where it turns back in; two heights alike make a flat ring */
  function round(P, o) {
    const n = o.sides || 40;
    for (let i = 1; i < P.length; i++) {
      const [ya, ra] = P[i - 1],
        [yb, rb] = P[i],
        l = Math.hypot(yb - ya, rb - ra) || 1,
        out = (yb - ya) / l,
        up = (ra - rb) / l;
      for (let k = 0; k < n; k++) {
        const [a, b] = [k, k + 1].map(j => (j / n) * Math.PI * 2),
          at = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r],
          dir = t => [Math.cos(t) * out, up, Math.sin(t) * out];
        if (ra < 0.01) face([at(a, rb, yb), at(b, rb, yb), at(a, 0, ya)], [dir(a), dir(b), dir(a)], o);
        else if (rb < 0.01) face([at(a, ra, ya), at(b, ra, ya), at(a, 0, yb)], [dir(a), dir(b), dir(a)], o);
        else face([at(a, ra, ya), at(b, ra, ya), at(b, rb, yb), at(a, rb, yb)], [dir(a), dir(b), dir(b), dir(a)], o);
      }
    }
  }

  /** a round bar from p to q, ra thick at p and rb at q (radii) */
  function bar(p, q, ra, rb, o) {
    const d = q.map((v, i) => v - p[i]),
      l = Math.hypot(...d),
      e = d.map(v => v / l),
      u = Math.abs(e[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0],
      cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      x = cross(e, u),
      m = Math.hypot(...x),
      X = x.map(v => v / m),
      Y = cross(e, X),
      n = o.sides || 6;
    for (let k = 0; k < n; k++) {
      const [a, b] = [k, k + 1].map(j => {
        const t = (j / n) * Math.PI * 2;
        return X.map((v, i) => v * Math.cos(t) + Y[i] * Math.sin(t));
      });
      const on = (c, v, r) => c.map((w, i) => w + v[i] * r);
      face([on(p, a, ra), on(p, b, ra), on(q, b, rb), on(q, a, rb)], [a, b, b, a], o);
    }
  }

  /** a box on its own axis: middle of its foot, size [across, up, out], turned so that "out" points at angle t from the middle */
  function box([x, y, z], [w, h, d], t, o) {
    const c = Math.cos(t),
      s = Math.sin(t),
      at = (a, b, e) => [x + c * e - s * a, y + b, z + s * e + c * a],
      [i, j] = [w / 2, d / 2];
    face([at(-i, 0, j), at(i, 0, j), at(i, h, j), at(-i, h, j)], [c, 0, s], o);
    face([at(-i, 0, -j), at(i, 0, -j), at(i, h, -j), at(-i, h, -j)], [-c, 0, -s], o);
    face([at(i, 0, -j), at(i, 0, j), at(i, h, j), at(i, h, -j)], [-s, 0, c], o);
    face([at(-i, 0, -j), at(-i, 0, j), at(-i, h, j), at(-i, h, -j)], [s, 0, -c], o);
    face([at(-i, h, -j), at(i, h, -j), at(i, h, j), at(-i, h, j)], [0, 1, 0], o);
    face([at(-i, 0, -j), at(i, 0, -j), at(i, 0, j), at(-i, 0, j)], [0, -1, 0], o);
  }

  /** an upright plate standing out from the middle at angle t. P: [height, distance out] round its edge. thick: metres */
  function fin(t, P, thick, o) {
    const c = Math.cos(t),
      s = Math.sin(t),
      at = ([y, r], e) => [c * r - s * e, y, s * r + c * e];
    for (const e of [-1, 1]) face(P.map(p => at(p, (e * thick) / 2)), [-s * e, 0, c * e], o);
    const mid = [0, 1].map(k => P.reduce((a, p) => a + p[k], 0) / P.length);
    P.forEach((p, i) => {
      const q = P[(i + 1) % P.length];
      let n = [q[1] - p[1], p[0] - q[0]]; // up, out
      if (n[0] * (p[0] - mid[0]) + n[1] * (p[1] - mid[1]) < 0) n = n.map(v => -v);
      const l = Math.hypot(...n) || 1;
      face([at(p, -thick / 2), at(p, thick / 2), at(q, thick / 2), at(q, -thick / 2)], [(c * n[1]) / l, n[0] / l, (s * n[1]) / l], o);
    });
  }

  /** calls fn(angle, number) n times round the middle */
  const ring = (n, fn, from = 0) => {
    for (let i = 0; i < n; i++) fn(from + (i / n) * Math.PI * 2, i);
  };
  return { face, round, bar, box, fin, ring };
}
