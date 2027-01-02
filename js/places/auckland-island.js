// A narrow kerbed island in the painted median: dark kerbstones round a worn concrete top, rounded ends, and a keep-left sign at each.
// No renderer in here; the sign is modelled in auckland-island-props.js.
const HALF = 0.42, KERB = 0.14, HIGH = 0.13, STONE = [0.3, 0.31, 0.32], TOP = [0.43, 0.42, 0.4];

/** draws the part of the island from a to b that falls between sa and sb. x: its middle at s, W: street to world, tangent(s): which way the street runs */
export function island({ o, W, x, tangent, left = true }, a, b, sa, sb) {
  const turn = [0, 15, 32, 50, 70, 90].map(d => (d * Math.PI) / 180), n = Math.ceil((b - a - 2 * HALF) / 3), rows = [];
  // rows along the island: s and half width, at the kerb's outer edge and at its inner one
  const end = (s, way, t) => [HALF, HALF - KERB].map((r, i) => [s + way * (i * KERB + r * (1 - Math.cos(t))), r * Math.sin(t)]);
  for (const t of turn) rows.push(end(a, 1, t));
  const straight = [...Array(Math.max(0, n - 1))].map((_, i) => a + HALF + ((b - a - 2 * HALF) * (i + 1)) / n);
  for (const s of [...straight, sa, sb].filter(s => s > a + HALF + 0.05 && s < b - HALF - 0.05).sort((p, q) => p - q)) rows.push([[s, HALF], [s, HALF - KERB]]);
  for (const t of turn.toReversed()) rows.push(end(b, -1, t));
  const at = ([s, h], g, y) => W(s, x(s) + g * h, y);
  for (let i = 1; i < rows.length; i++) {
    const [P, p] = rows[i - 1], [Q, q] = rows[i], m = (P[0] + Q[0]) / 2;
    if (m < sa || m > sb || Q[0] - P[0] < 0.001) continue;
    for (const g of [-1, 1]) {
      face(o, 'kerb', [at(P, g, -0.02), at(Q, g, -0.02), at(Q, g, HIGH), at(P, g, HIGH)], outward(at(P, g, 0), at(Q, g, 0), W(m, x(m), 0)), [P[0], 0, Q[0], 0, Q[0], 0.15, P[0], 0.15], STONE);
      face(o, 'kerb', [at(P, g, HIGH), at(Q, g, HIGH), at(q, g, HIGH), at(p, g, HIGH)], [0, 1, 0], [P[0], 0, Q[0], 0, q[0], KERB, p[0], KERB], STONE);
    }
    face(o, 'conc', [at(p, -1, HIGH - 0.006), at(q, -1, HIGH - 0.006), at(q, 1, HIGH - 0.006), at(p, 1, HIGH - 0.006)], [0, 1, 0], [p[0], -p[1], q[0], -q[1], q[0], q[1], p[0], p[1]], TOP);
  }
  (o.isles ||= []).push({ a: Math.max(a, sa), b: Math.min(b, sb), x, half: HALF }); // for the checks: what stands in the road here stands on a kerbed island
  // each sign faces the traffic that meets that end
  for (const [s, d] of [[a + 0.6, 1], [b - 0.6, -1]])
    if (s >= sa && s < sb) {
      const p = W(s, x(s), 0), [tx, tz] = tangent(s);
      o.at(left ? 'keepleft' : 'keepright', p[0], HIGH - 0.01, p[2], -tx * d, -tz * d);
    }
}
function outward(p, q, mid) {
  const l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, n = [(q[2] - p[2]) / l, 0, -(q[0] - p[0]) / l], k = n[0] * (p[0] - mid[0]) + n[2] * (p[2] - mid[2]) < 0 ? -1 : 1;
  return [n[0] * k, 0, n[2] * k];
}
/** a four-sided face, wound so that it is seen from the side n points to */
function face(o, mat, v, n, uv, c) {
  const e = (p, q) => [0, 1, 2].map(j => q[j] - p[j]), A = e(v[0], v[2]), B = e(v[1], v[3]);
  const up = (A[1] * B[2] - A[2] * B[1]) * n[0] + (A[2] * B[0] - A[0] * B[2]) * n[1] + (A[0] * B[1] - A[1] * B[0]) * n[2];
  if (up < 0) { v = v.toReversed(); uv = [3, 2, 1, 0].flatMap(j => [uv[j * 2], uv[j * 2 + 1]]) }
  o.quad(mat, ...v, n, uv, c);
}
