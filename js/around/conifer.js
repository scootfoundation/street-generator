// A conifer: a straight trunk with rings of boughs, each bough a curved stem with twigs along both sides, and each twig a
// thin spike with three sides, so that it has thickness from wherever it is seen. About 2 units high and 1 in radius,
// like the other trees in shapes.js. No textures: colour runs from dark by the trunk to light at the tips.
import * as T from 'three';

const noise = k => {
  const v = Math.sin(k * 91.7) * 43758.5;
  return v - Math.floor(v);
};

/** rings: of boughs, up the trunk. boughs: in one ring. twigs: along one side of a bough. thick: half-width of a twig against its length */
export function conifer(rings, boughs, twigs, thick) {
  const pos = [], nor = [], col = [],
    put = (p, n, c) => {
      const l = Math.hypot(...n) || 1;
      pos.push(...p);
      nor.push(n[0] / l, n[1] / l, n[2] / l);
      col.push(...c);
    };
  /** a spike from a to b. out: which way the tree faces here, which light mostly follows */
  const spike = (a, b, r, out, inner, tip) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...d) || 1,
      flat = Math.hypot(d[0], d[2]) || 1e-6,
      u = [-d[2] / flat, 0, d[0] / flat],
      w = [(d[1] * u[2]) / l, (d[2] * u[0] - d[0] * u[2]) / l, (-d[1] * u[0]) / l],
      at = k => {
        const q = (k * Math.PI * 2) / 3 + Math.PI / 2,
          [x, y] = [Math.cos(q), Math.sin(q)];
        return [u[0] * x - w[0] * y, u[1] * x - w[1] * y, u[2] * x - w[2] * y];
      };
    for (let k = 0; k < 3; k++) {
      const [m, n] = [at(k), at(k + 1)],
        P = m.map((v, i) => a[i] + v * r),
        Q = n.map((v, i) => a[i] + v * r),
        face = m.map((v, i) => v + n[i]),
        // the order of the corners decides which side shows: the one away from the middle
        cross = [
          (Q[1] - P[1]) * (b[2] - P[2]) - (Q[2] - P[2]) * (b[1] - P[1]),
          (Q[2] - P[2]) * (b[0] - P[0]) - (Q[0] - P[0]) * (b[2] - P[2]),
          (Q[0] - P[0]) * (b[1] - P[1]) - (Q[1] - P[1]) * (b[0] - P[0]),
        ],
        right = cross[0] * face[0] + cross[1] * face[1] + cross[2] * face[2] > 0,
        N = face.map((v, i) => v * 0.5 + out[i]);
      put(right ? P : Q, N, inner);
      put(right ? Q : P, N, inner);
      put(b, N, tip);
    }
  };
  const GREEN = [0.05, 0.078, 0.036],
    BARK = [0.07, 0.055, 0.042],
    shade = k => GREEN.map(v => v * k);
  spike([0, 0, 0], [0, 2, 0], 0.035, [0, 0, 0], BARK, BARK);
  for (let t = 0, q = 0; t < rings; t++) {
    const f = (t + 0.3) / rings, // share of the way up
      y0 = 0.16 + 1.8 * f,
      R = (1 - f) ** 0.8 * (0.9 + 0.2 * noise(t + 3)) + 0.035;
    for (let k = 0; k < boughs; k++) {
      const a = (k / boughs) * 6.283 + t * 2.1 + (noise(t * 31 + k) - 0.5) * 0.5,
        l = R * (0.84 + noise(t * 17 + k * 3) * 0.3),
        [c, s] = [Math.cos(a), Math.sin(a)],
        tone = 0.75 + 0.5 * noise(t * 13 + k * 7),
        // a bough leaves level, sags with its weight and turns up at the end
        on = e => [c * l * e, y0 + l * (0.1 * e - 0.42 * e * e * (1 - f) + 0.34 * e ** 3), s * l * e],
        out = [c * 0.8, 0.75, s * 0.8];
      for (let j = 0; j < twigs; j++)
        for (const h of [-1, 1]) {
          const e = (j + 0.5 + 0.3 * h * 0.5) / twigs,
            p = on(e * 0.97),
            // longest in the middle of the bough, so each spray has the outline of a feather
            n = l * 0.27 * (0.45 + 1.1 * Math.sin(Math.PI * Math.min(1, 0.22 + e * 0.72))) * (0.8 + 0.4 * noise(q)) * (1 - e * 0.35) + 0.018,
            turn = a + h * (0.95 - e * 0.35 + (noise(q + 5) - 0.5) * 0.3),
            b = [p[0] + Math.cos(turn) * n, p[1] + n * (0.16 + 0.3 * (noise(q + 9) - 0.4)), p[2] + Math.sin(turn) * n],
            light = tone * (0.3 + 0.7 * e) * (0.72 + 0.4 * f);
          spike(p, b, Math.max(n * thick, 0.006), out, shade(light * 0.6), shade(light * 1.25));
          q++;
        }
      spike(on(0.9), on(1.07), 0.012 * (0.4 + R), out, shade(tone * 0.9), shade(tone * 1.3));
    }
  }
  const g = new T.BufferGeometry(),
    n = pos.length / 3;
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
  g.setIndex(Array.from({ length: n }, (_, i) => i));
  return g;
}
