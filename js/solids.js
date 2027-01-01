// Shared building parts made as real geometry: blocks with softened edges, and mouldings that run along a wall.
// Used through a face { ox, oz, ux, uz, nx, nz }: u along the wall, v up, n out from it, all in metres. Texture
// coordinates are metres too, so a material keeps one scale on every part. `o` is the scene (Out), `mat` a material name.
// No renderer in here.

/* one block: 24 corners (three to a corner of the box, one for each side that meets there) and the faces between them */
const AX = [0, 1, 2], SG = [-1, 1], ID = (a, s) => a * 8 + (s[0] > 0) + (s[1] > 0) * 2 + (s[2] > 0) * 4, TRI = (() => {
  const out = [], place = (a, s) => s.map((v, i) => v * (i === a ? 1 : .8)), tri = (...q) => { // q: [axis, signs]; turned to face outwards
    const [A, B, C] = q.map(v => place(...v)), e = B.map((v, i) => v - A[i]), f = C.map((v, i) => v - A[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], d = n[0] * (A[0] + B[0] + C[0]) + n[1] * (A[1] + B[1] + C[1]) + n[2] * (A[2] + B[2] + C[2]), k = q.map(v => ID(...v)); out.push(...(d > 0 ? k : [k[0], k[2], k[1]])) };
  const four = (a, b, c, d) => { tri(a, b, c); tri(a, c, d) }, sg = (a, s, b, t, c, u) => { const r = []; r[a] = s; r[b] = t; r[c] = u; return r };
  for (const a of AX) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const s of SG) { four([a, sg(a, s, b, -1, c, -1)], [a, sg(a, s, b, 1, c, -1)], [a, sg(a, s, b, 1, c, 1)], [a, sg(a, s, b, -1, c, 1)]); for (const t of SG) { const p = sg(a, s, b, t, c, -1), q = sg(a, s, b, t, c, 1); four([a, p], [a, q], [b, q], [b, p]) } } }
  for (const x of SG) for (const y of SG) for (const z of SG) tri([0, [x, y, z]], [1, [x, y, z]], [2, [x, y, z]]); return out;
})();

/** block: u centre, v bottom, n back, like the plain box. bev is the width of the softened edge. Tops carry dirt. */
export function block(o, mat, f, u, v, n, su, sv, sn, c, bev = .014, uo = 0) {
  const m = o.m(mat), base = m.p.length / 3, h = [su / 2, sv / 2, sn / 2], b = Math.min(bev, h[0] * .45, h[1] * .45, h[2] * .45), C = [u, v + h[1], n + h[2]];
  for (const a of AX) for (let k = 0; k < 8; k++) {
    const s = [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1], p = s.map((q, i) => C[i] + q * (h[i] - (i === a ? 0 : b))), d = a === 1 ? s[1] > 0 ? .8 : .86 : s[1] < 0 ? .93 : 1;
    m.p.push(f.ox + f.ux * p[0] + f.nx * p[2], p[1], f.oz + f.uz * p[0] + f.nz * p[2]); m.c.push(c[0] * d, c[1] * d, c[2] * d);
    if (a === 0) { m.n.push(f.ux * s[0], 0, f.uz * s[0]); m.uv.push(p[2] + uo, p[1]) } else if (a === 1) { m.n.push(0, s[1], 0); m.uv.push(p[0] + uo, p[2]) } else { m.n.push(f.nx * s[2], 0, f.nz * s[2]); m.uv.push(p[0] + uo, p[1]) }
  }
  for (const i of TRI) m.i.push(base + i);
}

/** quarter curves for profiles: from a to b as [out, up], hollow or round */
export const curve = (a, b, hollow, n = 5) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * Math.PI / 2, x = hollow ? 1 - Math.cos(t) : Math.sin(t), y = hollow ? Math.sin(t) : 1 - Math.cos(t); return [a[0] + (b[0] - a[0]) * x, a[1] + (b[1] - a[1]) * y] });
/** ready profiles, listed from the wall at the bottom to the wall at the top: [out, up] in metres */
export const PROFILE = {
  cornice: [[0, 0], [.05, 0], [.05, .05], ...curve([.05, .07], [.17, .17], true), [.2, .17], [.2, .2], [.4, .2], [.4, .29], ...curve([.4, .29], [.5, .39], false), [.5, .42], [0, .47]],
  string: [[0, 0], [.03, 0], ...curve([.03, .01], [.1, .08], true, 4), [.13, .08], [.13, .13], [0, .17]],
  sill: [[0, 0], [.05, 0], [.05, .05], [.11, .06], [.11, .105], [0, .13]],
  arch: [[0, 0], [.07, 0], [.07, .045], [.085, .05], ...curve([.085, .05], [.115, .09], true, 4), [.125, .09], [.125, .12], [0, .14]],
  band: [[0, 0], [.035, .01], [.05, .035], [.035, .06], [0, .07]],
};
/** moulding with profile prof swept along a path of [u, v] points on face f, left to right, n out from the wall. The profile's up is
 *  the path's own up, so the same profile makes a level cornice, a raking gable or an arch. Corners are mitred, ends closed. */
export function sweep(o, mat, f, path, n, prof, c, { k = 1, out = k, uo = 0 } = {}) {
  const m = o.m(mat), P = prof.map(([a, b]) => [n + a * out, b * k]), N = P.slice(1).map((p, i) => { const a = p[1] - P[i][1], b = P[i][0] - p[0], l = Math.hypot(a, b) || 1; return [a / l, b / l] });
  const S = path.slice(1).map((p, i) => { const x = p[0] - path[i][0], y = p[1] - path[i][1], l = Math.hypot(x, y) || 1; return [-y / l, x / l, l] }), up = path.map((_, i) => { const a = S[i - 1] || S[i], b = S[i] || a, x = a[0] + b[0], y = a[1] + b[1], q = 2 / (x * x + y * y); return [x * q, y * q] }), at = (i, p) => { const u = path[i][0] + up[i][0] * p[1], v = path[i][1] + up[i][1] * p[1]; return [f.ox + f.ux * u + f.nx * p[0], v, f.oz + f.uz * u + f.nz * p[0]] };
  const put = (p, nn, uv, d) => { m.p.push(...p); m.n.push(...nn); m.uv.push(...uv); m.c.push(c[0] * d, c[1] * d, c[2] * d) }, dir = (w, r) => [f.nx * r[0] + f.ux * w[0] * r[1], w[1] * r[1], f.nz * r[0] + f.uz * w[0] * r[1]], unit = v => { const l = Math.hypot(...v); return v.map(q => q / l) }, soft = (q, r, lim) => !r || q.reduce((a, v, i) => a + v * r[i], 0) < lim ? q : unit(q.map((v, i) => v + r[i]));
  let t = 0; N.forEach((q, i) => {
    const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); if (l < 1e-5) return; const A = soft(q, N[i - 1], .8), B = soft(q, N[i + 1], .8), d = q[1] > .6 ? .8 : q[1] < -.6 ? .86 : 1; let u = path[0][0] + uo;
    for (let j = 0; j < S.length; j++) { const e = m.p.length / 3, a = soft(S[j], S[j - 1], .85), b = soft(S[j], S[j + 1], .85); put(at(j, P[i]), dir(a, A), [u, t], d); put(at(j + 1, P[i]), dir(b, A), [u + S[j][2], t], d); put(at(j + 1, P[i + 1]), dir(b, B), [u + S[j][2], t + l], d); put(at(j, P[i + 1]), dir(a, B), [u, t + l], d); m.i.push(e, e + 1, e + 2, e, e + 2, e + 3); u += S[j][2] } t += l;
  });
  const y = (P[0][1] + P.at(-1)[1]) / 2, last = path.length - 1; for (const [j, s] of [[0, -1], [last, 1]]) { const e = m.p.length / 3, w = S[s < 0 ? 0 : last - 1]; for (const p of [[n, y], ...P]) put(at(j, p), [f.ux * w[1] * s, -w[0] * s, f.uz * w[1] * s], [p[0], p[1]], 1); for (let i = 1; i < P.length; i++) s > 0 ? m.i.push(e, e + i + 1, e + i) : m.i.push(e, e + i, e + i + 1) }
}
/** level moulding from u0 to u1 at height v */
export const moulding = (o, mat, f, u0, u1, v, n, prof, c, opt) => sweep(o, mat, f, [[u0, v], [u1, v]], n, prof, c, opt);
/** points of a half ellipse (rise h) or, with n = 2, a gable, from left to right */
export const archway = (u, v, w, h, n = 14) => Array.from({ length: n + 1 }, (_, i) => n === 2 ? [u + (i - 1) * w / 2, v + (i === 1 ? h : 0)] : [u - Math.cos(i / n * Math.PI) * w / 2, v + Math.sin(i / n * Math.PI) * h]);
/** upright panel with the outline pts (left to right over the top, flat base), from n0 (back) to n1 (front) */
export function panel(o, mat, f, pts, n0, n1, c, uo = 0) {
  const m = o.m(mat), at = (q, n) => [f.ox + f.ux * q[0] + f.nx * n, q[1], f.oz + f.uz * q[0] + f.nz * n], mid = [(pts[0][0] + pts.at(-1)[0]) / 2, pts[0][1]], R = [mid, ...pts];
  for (const [n, s] of [[n1, 1], [n0, -1]]) { const e = m.p.length / 3; for (const q of R) { m.p.push(...at(q, n)); m.n.push(f.nx * s, 0, f.nz * s); m.uv.push(q[0] + uo, q[1]); m.c.push(...c) } for (let i = 1; i < pts.length; i++) s > 0 ? m.i.push(e, e + i + 1, e + i) : m.i.push(e, e + i, e + i + 1) }
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (a[1] - b[1]) / l, y = (b[0] - a[0]) / l; o.quad(mat, at(a, n1), at(b, n1), at(b, n0), at(a, n0), [f.ux * x, y, f.uz * x], [a[0], 0, a[0] + l, 0, a[0] + l, n1 - n0, a[0], n1 - n0], c.map(v => v * .8)) }
}
/** corrugated sheet on face f from u0 to u1, falling from a = [out, up] to b; col(u, t) is the colour u along the wall and t (0 to 1) down the fall */
export function corrugated(o, mat, f, u0, u1, a, b, col, { pitch = .095, amp = .011, rows = 4, uo = 0 } = {}) {
  const m = o.m(mat), base = m.p.length / 3, n = Math.max(4, Math.round((u1 - u0) / pitch) * 4), L = Math.hypot(b[0] - a[0], b[1] - a[1]), s = [(a[1] - b[1]) / L, (b[0] - a[0]) / L], w = 2 * Math.PI / pitch;
  for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, h = Math.sin((u - u0) * w) * amp, g = -Math.cos((u - u0) * w) * amp * w, l = Math.hypot(1, g); for (let j = 0; j <= rows; j++) { const t = j / rows, x = a[0] + (b[0] - a[0]) * t + s[0] * h, y = a[1] + (b[1] - a[1]) * t + s[1] * h; m.p.push(f.ox + f.ux * u + f.nx * x, y, f.oz + f.uz * u + f.nz * x); m.n.push((f.ux * g + f.nx * s[0]) / l, s[1] / l, (f.uz * g + f.nz * s[0]) / l); m.uv.push(u + uo, t * L); m.c.push(...col(u, t)) } }
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const q = base + i * (rows + 1) + j; m.i.push(q, q + 1, q + rows + 2, q, q + rows + 2, q + rows + 1) }
}
