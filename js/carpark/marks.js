// What is painted on the ground of a car park: lines, arrows and the symbols on bays kept for somebody. No renderer.

/** a flat shape on the ground. P: its corners in order, in metres across and along. q: where its middle is and which way is along */
export function shape(o, mat, P, { x, z, c, s }, y, col) {
  const m = o.m(mat),
    b = m.p.length / 3;
  for (const [a, u] of P) {
    const X = x + c * u - s * a,
      Z = z + s * u + c * a;
    m.p.push(X, y, Z);
    m.n.push(0, 1, 0);
    m.uv.push(X, Z);
    m.c.push(...(col || [1, 1, 1]));
  }
  const turn = P.reduce((t, p, i) => t + p[0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * p[1], 0) > 0;
  for (let i = 1; i < P.length - 1; i++) m.i.push(b, b + i + (turn ? 0 : 1), b + i + (turn ? 1 : 0));
}
/** a straight line between two points across and along */
export function bar(o, mat, a, b, w, q, y, col) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    n = [(-(b[1] - a[1]) / l) * (w / 2), ((b[0] - a[0]) / l) * (w / 2)];
  shape(o, mat, [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]], q, y, col);
}

export function arrow(o, q, y) {
  bar(o, 'white_old', [0, -1.5], [0, 0.4], 0.14, q, y);
  shape(o, 'white_old', [[-0.38, 0.4], [0.38, 0.4], [0, 1.5]], q, y);
}
/** the seat with a wheel, read from the lane */
export function wheelchair(o, q, y) {
  const mat = 'yellow',
    ring = (x0, u0, r, a0, a1, w) => {
      const n = Math.ceil(Math.abs(a1 - a0) / 0.4),
        at = (k, e) => {
          const a = a0 + ((a1 - a0) * k) / n;
          return [x0 + Math.cos(a) * (r + e), u0 + Math.sin(a) * (r + e)];
        };
      for (let k = 0; k < n; k++) shape(o, mat, [at(k, -w / 2), at(k + 1, -w / 2), at(k + 1, w / 2), at(k, w / 2)], q, y);
    };
  ring(-0.05, -0.15, 0.33, 2, 6.1, 0.09);
  ring(-0.14, 0.62, 0.05, 0, 6.283, 0.1);
  bar(o, mat, [-0.12, 0.5], [-0.08, 0.06], 0.11, q, y);
  bar(o, mat, [-0.08, 0.06], [0.26, 0.06], 0.1, q, y);
  bar(o, mat, [0.26, 0.06], [0.4, -0.42], 0.1, q, y);
  bar(o, mat, [-0.1, 0.3], [0.2, 0.3], 0.08, q, y);
}
/** somebody and a pram */
export function family(o, q, y) {
  const mat = 'white_old',
    disc = (x, u, r) => shape(o, mat, Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * 0.785) * r, u + Math.sin(i * 0.785) * r]), q, y);
  disc(-0.3, 0.55, 0.1);
  bar(o, mat, [-0.3, 0.42], [-0.3, -0.1], 0.18, q, y);
  bar(o, mat, [-0.35, -0.1], [-0.38, -0.55], 0.08, q, y);
  bar(o, mat, [-0.25, -0.1], [-0.2, -0.55], 0.08, q, y);
  bar(o, mat, [-0.22, 0.25], [0.02, 0.1], 0.07, q, y);
  shape(o, mat, [[0.02, 0.12], [0.5, 0.12], [0.42, -0.2], [0.12, -0.2]], q, y);
  disc(0.14, -0.42, 0.08);
  disc(0.4, -0.42, 0.08);
}
