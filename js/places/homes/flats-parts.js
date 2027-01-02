// What flats.js draws with: pieces of wall, things fixed to one, and a low gable roof over a long block. f is a wall as city.js cuts
// them: it starts at ox, oz, runs along ux, uz and looks out along nx, nz. No renderer in here.
export function parts(o) {
  const at = (f, u, v, n = 0) => [f.ox + f.ux * u + f.nx * n, v, f.oz + f.uz * u + f.nz * n];
  const quad = (m, f, u0, v0, u1, v1, n, c) => o.quad(m, at(f, u0, v0, n), at(f, u1, v0, n), at(f, u1, v1, n), at(f, u0, v1, n), [f.nx, 0, f.nz], [u0, v0, u1, v0, u1, v1, u0, v1], c);
  const back = (f, v0, v1, c) => o.quad('plaster', at(f, f.W, v0, -0.2), at(f, 0, v0, -0.2), at(f, 0, v1, -0.2), at(f, f.W, v1, -0.2), [-f.nx, 0, -f.nz], [0, v0, f.W, v0, f.W, v1, 0, v1], c);
  const put = (k, f, u, v, n, su, sv, sn, c, cell) => o.put(k, [f.ux * su, 0, f.uz * su, 0, 0, sv, 0, 0, f.nx * sn, 0, f.nz * sn, 0, ...at(f, u, v, n), 1], c, cell);
  const inst = (k, f, u, v, n, su, sv, c) => put(k, f, u, v, n, su, sv, 1, c);
  const box = (f, u, v, n, su, sv, sn, c) => put('box', f, u, v, n, su, sv, sn, c);
  const glass = (f, u, v, w, h, cell) => put('glass', f, u, v, 0.06, w, h, 0.06, [1, 1, 1], cell);

  /** c: the box of the outline. y: the top of the walls. slope: rise over run */
  function gable(c, y, slope, tint, wall) {
    const turn = c.w < c.d,
      [L, D] = turn ? [c.d, c.w] : [c.w, c.d],
      U = turn ? [-c.s, c.c] : [c.c, c.s],
      V = [-U[1], U[0]],
      e = 0.5,
      p = (a, b, h) => [c.x + U[0] * a + V[0] * b, h, c.z + U[1] * a + V[1] * b],
      half = D / 2,
      ridge = y + half * slope,
      low = y - e * slope,
      n = 1 / Math.hypot(1, slope),
      run = Math.hypot(half + e, ridge - low),
      end = L / 2 + 0.3;
    for (const k of [1, -1]) {
      const q = [p(-end, k * (half + e), low), p(end, k * (half + e), low), p(end, 0, ridge), p(-end, 0, ridge)],
        N = [V[0] * k * slope * n, n, V[1] * k * slope * n],
        uv = [0, 0, 2 * end, 0, 2 * end, run, 0, run];
      o.quad('iron', ...(k > 0 ? q : [q[1], q[0], q[3], q[2]]), N, uv, tint);
      // its underside, and the triangle of wall at each end
      const under = q.map(([x, h, z]) => [x, h - 0.05, z]);
      o.quad('trim', ...(k > 0 ? [under[1], under[0], under[3], under[2]] : under), N.map(v => -v), uv, [0.55, 0.55, 0.52]);
      const x = (k * L) / 2,
        t = [p(x, -half, y), p(x, half, y), p(x, 0, ridge), p(x, 0, ridge)];
      o.quad(wall.m, ...(k > 0 ? [t[1], t[0], t[3], t[2]] : t), [U[0] * k, 0, U[1] * k], [0, 0, D, 0, half, half * slope, half, half * slope], wall.c);
      // the gutter
      const g = { ox: p(-end, 0, 0)[0], oz: p(-end, 0, 0)[2], ux: U[0], uz: U[1], nx: V[0] * k, nz: V[1] * k };
      put('box', g, end, low - 0.07, half + e, 2 * end, 0.12, 0.1, [0.6, 0.6, 0.57]);
    }
  }
  return { quad, back, inst, box, glass, gable };
}
