// A building beside or behind the street, close enough for its boards and corrugated iron to show: the same wings as the
// distant ones, but with real materials, windows set in frames, gutters and eaves. No renderer.

/** what walls and roofs are made of in each region; see matter.js */
const MAKE = {
  nz: { wall: 'weather', big: 'precast', roof: 'iron' },
  us: { wall: 'weather', big: 'precast', roof: 'roof' },
  gb: { wall: 'plaster', big: 'precast', roof: 'roof' },
  eu: { wall: 'plaster', big: 'plaster', roof: 'roof' },
  asia: { wall: 'plaster', big: 'plaster', roof: 'roof' },
};
const TRIM = [0.72, 0.71, 0.67],
  GUTTER = [0.55, 0.56, 0.56];

/** o: the scene lists. b: a building from the record. wall, roof: its colours. gable: ends of the roof. rnd: 0 to 1, by number */
export function close(o, reg, b, wall, roof, gable, rnd) {
  const mat = MAKE[reg] || MAKE.eu,
    W = b.big ? mat.big : mat.wall,
    main = b.parts.reduce((m, p) => Math.max(m, Math.min(p[2], p[3])), 1),
    corner = (u, v) => [b.x + b.c * u - b.s * v, b.z + b.s * u + b.c * v],
    foot = b.parts.flatMap(([u, v, w, d]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => corner(u + (i * w) / 2, v + (k * d) / 2))),
    hs = o.G ? foot.map(p => o.G.H(...p)) : [0],
    base = hs.reduce((a, h) => a + h, 0) / hs.length,
    low = Math.min(...hs) - base - 0.3,
    covered = (x, z, me) =>
      b.parts.some(([u, v, w, d], i) => {
        const p = (x - b.x) * b.c + (z - b.z) * b.s - u,
          q = -(x - b.x) * b.s + (z - b.z) * b.c - v;
        return i !== me && Math.abs(p) < w / 2 && Math.abs(q) < d / 2;
      });
  const build = () =>
    b.parts.forEach(([u0, v0, w0, d0], i) => {
      const turn = d0 > w0,
        [cx, cz] = corner(u0, v0),
        [c, s, w, d] = turn ? [-b.s, b.c, d0, w0] : [b.c, b.s, w0, d0],
        h = b.eave - i * 0.03,
        P = (u, y, v) => [cx + c * u - s * v, y, cz + s * u + c * v],
        dir = (u, v) => [c * u - s * v, 0, s * u + c * v],
        rise = b.rise < 0.35 ? 0 : Math.max(0.3, (b.rise * d) / main);
      // u along each wall as seen from outside, n outwards
      const sides = [
        [w, d / 2, t => [t, d / 2], [0, 1]],
        [d, w / 2, t => [w / 2, -t], [1, 0]],
        [w, d / 2, t => [-t, -d / 2], [0, -1]],
        [d, w / 2, t => [-w / 2, t], [-1, 0]],
      ];
      sides.forEach(([l, , at, n], k) => {
        const q = (t, y, e = 0) => {
            const [a, v] = at(t);
            return P(a + n[0] * e, y, v + n[1] * e);
          },
          N = dir(...n);
        o.quad(W, q(-l / 2, low), q(l / 2, low), q(l / 2, h), q(-l / 2, h), N, [0, low, l, low, l, h, 0, h], wall);
        if (k % 2 && rise && (gable || b.big)) {
          const m = o.m(W),
            j = m.p.length / 3;
          m.p.push(...q(-l / 2, h), ...q(l / 2, h), ...q(0, h + rise));
          m.n.push(...N, ...N, ...N);
          m.uv.push(0, h, l, h, l / 2, h + rise);
          m.c.push(...wall, ...wall, ...wall);
          m.i.push(j, j + 1, j + 2);
        }
        const floors = Math.max(1, Math.round((h - 0.4) / (b.big ? 3.6 : 2.7))),
          n1 = Math.max(l < 3 ? 0 : 1, Math.round(l / (b.big ? 5.5 : 3.4)));
        for (let f = 0; f < floors; f++)
          for (let j = 0; j < n1; j++) {
            const r = rnd(20 + i * 50 + k * 11 + j + f * 5);
            if (r < (b.big ? 0.5 : 0.22)) continue;
            const t = ((j + 0.5) / n1 - 0.5) * l,
              ww = b.big ? 1.6 + r : 0.9 + (r > 0.7 ? 0.8 : 0),
              wh = b.big ? 1.1 : 1.35,
              y = (f * h) / floors + (b.big ? 1.5 : 0.95),
              p = q(t, y, 0.02);
            if (y + wh > h - 0.2 || covered(p[0] + N[0] * 0.3, p[2] + N[2] * 0.3, i)) continue;
            o.at('win', p[0], p[1], p[2], N[0], N[2], [ww, wh, 1], TRIM);
            const g = q(t, y, 0.05);
            o.at('glass', g[0], g[1], g[2], N[0], N[2], [ww - 0.07, wh - 0.06, 1], [1, 1, 1], (r * 997) % 16 | 0);
          }
      });
      if (!rise) {
        // a flat roof behind a low wall
        const a = w / 2 - 0.15,
          e = d / 2 - 0.15;
        o.quad('roof', P(-a, h - 0.25, e), P(a, h - 0.25, e), P(a, h - 0.25, -e), P(-a, h - 0.25, -e), [0, 1, 0], [0, 0, w, 0, w, d, 0, d], roof);
        for (const [l, , at, n] of sides) {
          const [a1, v1] = at(0),
            p = P(a1 - n[0] * 0.1, h - 0.3, v1 - n[1] * 0.1),
            N = dir(...n);
          o.at('box', p[0], p[1] + 0.2, p[2], N[0], N[2], [l, 0.4, 0.22], wall.map(v => v * 0.9));
        }
        return;
      }
      const over = b.big ? 0.15 : 0.45,
        y0 = h - (rise * over) / (d / 2), // the slope runs on past the wall
        a = w / 2 + over,
        e = d / 2 + over,
        k = gable || b.big ? a : Math.max(0.02, a - e), // half the ridge
        slope = Math.hypot(h + rise - y0, e),
        ny = e / slope,
        nv = (h + rise - y0) / slope,
        top = h + rise;
      for (const g of [1, -1])
        o.quad(mat.roof, P(-a * g, y0, e * g), P(a * g, y0, e * g), P(k * g, top, 0), P(-k * g, top, 0), [dir(0, g)[0] * nv, ny, dir(0, g)[2] * nv], [-a, 0, a, 0, k, slope, -k, slope], roof);
      if (k < a)
        for (const g of [1, -1]) {
          const m = o.m(mat.roof),
            j = m.p.length / 3,
            l = Math.hypot(a - k, top - y0),
            q = dir(g, 0),
            nx = (top - y0) / l,
            up = (a - k) / l;
          m.p.push(...P(a * g, y0, e * g), ...P(a * g, y0, -e * g), ...P(k * g, top, 0));
          for (let t = 0; t < 3; t++) {
            m.n.push(q[0] * nx, up, q[2] * nx);
            m.c.push(...roof);
          }
          m.uv.push(-e, 0, e, 0, 0, l);
          m.i.push(j, j + 1, j + 2);
        }
      for (const g of [1, -1]) {
        const p = P(0, y0 - 0.06, e * g),
          N = dir(0, g);
        o.at('box', p[0], p[1], p[2], N[0], N[2], [2 * a, 0.12, 0.13], GUTTER);
        if (k < a) {
          const q = P(a * g, y0 - 0.06, 0),
            M = dir(g, 0);
          o.at('box', q[0], q[1], q[2], M[0], M[2], [2 * e, 0.12, 0.13], GUTTER);
        }
      }
    });
  o.G ? o.fixed(base, build) : build();
}
