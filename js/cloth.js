// Cloth stretched over a frame: market tents and café umbrellas. Seams, a little sag, folds near the corners, and a loose edge.
import * as T from 'three';
import { Bld } from './geoms.js';

const STEEL = '#aeb4b7';
const STRIPES = [
  ['#d9523c', '#f3ecdc'],
  ['#e9ae2e', '#f5eedd'],
  ['#2a8294', '#eef0e6'],
  ['#c9486e', '#f4dcc0'],
];

/**
 * A sheet of cloth seen from both sides. at(u, v) is where its points are, u and v from 0 to 1; colour(u) is a hex colour for
 * each of the nu strips, which are sewn together, so that stripes stay crisp; shade(u, v) darkens folds.
 */
function sheet(B, nu, nv, at, colour, shade = () => 1) {
  const e = 1e-3;
  const normal = (u, v) => {
    const d = (a, b) => new T.Vector3(...at(...a)).sub(new T.Vector3(...at(...b)));
    const n = d([u + e, v], [u - e, v]).cross(d([u, v + e], [u, v - e]));
    return n.lengthSq() > 1e-16 ? n.normalize() : normal(u, v + 0.02);
  };
  const c = new T.Color();
  for (const side of [1, -1]) {
    for (let i = 0; i < nu; i++) {
      const o = B.p.length / 3;
      for (let j = 0; j <= nv; j++)
        for (const u of [i / nu, (i + 1) / nu]) {
          const n = normal(u, j / nv).multiplyScalar(side);
          B.p.push(...at(u, j / nv));
          B.n.push(n.x, n.y, n.z);
          c.set(colour(i)).multiplyScalar(shade(u, j / nv));
          B.c.push(c.r, c.g, c.b);
          B.u.push(0, 0);
        }
      for (let j = 0; j < nv; j++) {
        const [a, b, d, f] = [0, 1, 2, 3].map(k => o + j * 2 + k);
        if (side > 0) B.i.push(a, b, d, b, f, d);
        else B.i.push(a, d, b, b, d, f);
      }
    }
  }
}

/** market tent, 4.2 m square and 3.6 m to the peak: striped cloth between four posts, with a scalloped edge hanging down. k: which colours */
export function tent(k) {
  const B = new Bld();
  const H = 2.1;
  const EAVE = 2.55;
  const PEAK = 3.62;
  const cs = STRIPES[k % STRIPES.length];
  const N = 14; // strips along each side
  for (let s = 0; s < 4; s++) {
    const a = (s * Math.PI) / 2;
    const turn = (x, y, z) => [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)];
    // v runs from the peak down to the edge; the middle of each side hangs a little lower than the hips
    const roof = (u, v) => {
      const across = u * 2 - 1;
      const sag = (1 - across * across) * Math.sin(Math.PI * Math.min(v, 1)) * 0.1;
      const fold = Math.sin(u * 44) * 0.008 * v * across ** 4;
      return turn(across * H * v, PEAK - (PEAK - EAVE) * v ** 0.86 - sag + fold, H * v);
    };
    const colour = i => cs[i % 2];
    sheet(B, N, 7, roof, colour, (u, v) => 1 - 0.1 * (1 - v) ** 2 - 0.05 * Math.abs(Math.sin(u * 22)) * Math.abs(u * 2 - 1) ** 3);
    const edge = (u, v) => {
      const swing = Math.sin(u * 31 + s) * 0.018 * v;
      const scallop = Math.abs(Math.sin(u * N * Math.PI)) * 0.06;
      return turn((u * 2 - 1) * (H + 0.02), EAVE - v * (0.2 + scallop), H + 0.02 + swing);
    };
    // each scallop is half a wave wide, so strips are cut in four
    sheet(B, N * 4, 2, edge, i => cs[(i >> 2) % 2], (u, v) => 0.97 - 0.05 * v);
  }
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const [X, Z] = [x * (H - 0.05), z * (H - 0.05)];
      B.box(X, 1.28, Z, 0.05, 2.54, 0.05, STEEL).box(X, 0.85, Z, 0.064, 1.68, 0.064, '#979da1').box(X, 0.008, Z, 0.17, 0.016, 0.17, '#8a9094');
      B.box(X, 0.1, Z, 0.24, 0.17, 0.24, '#3a3d40'); // a weight at the foot, so that it stays put in the wind
      B.tube([X, EAVE - 0.03, Z], [0, PEAK - 0.06, 0], 0.014, STEEL, 5);
      B.tube([X, 1.95, Z], [X - x * 0.55, EAVE - 0.07, Z], 0.012, STEEL, 5).tube([X, 1.95, Z], [X, EAVE - 0.07, Z - z * 0.55], 0.012, STEEL, 5);
    }
  for (const s of [-1, 1]) {
    B.box(0, EAVE - 0.05, s * (H - 0.05), H * 2 - 0.1, 0.035, 0.025, STEEL);
    B.box(s * (H - 0.05), EAVE - 0.05, 0, 0.025, 0.035, H * 2 - 0.1, STEEL);
  }
  B.add(new T.SphereGeometry(0.045, 10, 6), STEEL, new T.Matrix4().setPosition(0, PEAK + 0.02, 0));
  return B.geo();
}

/** café umbrella, white so that its own colour can be laid over: eight ribs, cloth dipping between them, a hanging edge and a vent cap */
export function brolly() {
  const B = new Bld();
  const RIBS = 8;
  const R = 1.5;
  const between = u => Math.abs(Math.sin(u * RIBS * Math.PI)); // 0 on a rib, 1 halfway to the next
  const roof = (u, v) => {
    const a = -u * 2 * Math.PI;
    const r = R * v * (1 - 0.045 * between(u) * v);
    return [Math.cos(a) * r, 2.75 - 0.52 * v ** 1.15 - 0.055 * between(u) * v, Math.sin(a) * r];
  };
  const seam = (u, v) => 1 - 0.07 * (1 - between(u)) ** 8 - 0.06 * (1 - v) ** 2;
  sheet(B, RIBS * 5, 5, (u, v) => roof(u, 0.03 + v * 0.97), () => '#fff', seam);
  const edge = (u, v) => {
    const [x, y, z] = roof(u, 1);
    return [x * (1 + 0.012 * v), y - v * (0.15 + 0.03 * between(u)), z * (1 + 0.012 * v)];
  };
  sheet(B, RIBS * 5, 1, edge, () => '#f1f1f1', (u, v) => 1 - 0.07 * (1 - between(u)) ** 8);
  const cap = (u, v) => [Math.cos(-u * 6.28319) * (0.02 + 0.29 * v), 2.85 - 0.12 * v, Math.sin(-u * 6.28319) * (0.02 + 0.29 * v)];
  sheet(B, 16, 1, cap, () => '#fff');
  B.tube([0, 0, 0], [0, 2.87, 0], 0.024, '#d9dad6', 8);
  B.add(new T.CylinderGeometry(0.24, 0.28, 0.07, 18), '#6a6e70', new T.Matrix4().setPosition(0, 0.035, 0));
  B.tube([0, 0.05, 0], [0, 0.34, 0], 0.035, '#6a6e70', 8);
  for (let k = 0; k < RIBS; k++) {
    const q = roof(k / RIBS, 0.62);
    const e = roof(k / RIBS, 0.97);
    B.tube([0, 2.02, 0], [q[0], q[1] - 0.015, q[2]], 0.007, '#c9cac6', 4);
    B.tube([0, 2.7, 0], [e[0], e[1] - 0.012, e[2]], 0.007, '#c9cac6', 4);
  }
  return B.geo();
}
