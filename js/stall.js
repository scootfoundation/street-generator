// A market stall's table, 2.6 m long: a short cloth round the edge, slatted crates of fruit and vegetables and a price card on each.
// The name ending _lo is the same thing seen from a distance.
import * as T from 'three';
import { Bld } from './geoms.js';

const at = (x, y, z, sx = 1, sy = sx, sz = sx, turn = 0, tip = 0) =>
  new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(tip, turn, 0)), new T.Vector3(sx, sy, sz));
const shade = (c, k) => new T.Color(c).multiplyScalar(k);

/** a ball pushed in and out: dimple = how deep the hollow at the stalk is, crumple = how leafy */
function lump(w, h, dimple = 0, crumple = 0) {
  const g = new T.SphereGeometry(1, w, h);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.atan2(z, x);
    const k = 1 + crumple * (Math.sin(a * 5 + y * 4) * 0.6 + Math.sin(a * 11 - y * 9) * 0.4) * Math.sqrt(Math.max(0, 1 - y * y));
    p.setXYZ(i, x * k, (y > 0 ? y - dimple * y ** 6 : y) * (1 + crumple * 0.4 * Math.sin(a * 7)), z * k);
  }
  g.computeVertexNormals();
  // the seam where a ball closes, and its poles, take the normals of a true ball
  const n = g.attributes.normal;
  if (!crumple) for (let i = 0; i < p.count; i++) if (i % (w + 1) === 0 || i % (w + 1) === w) n.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i));
  return g;
}

function table(lo) {
  const B = new Bld();
  let seed = 4711;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ball = lo ? lump(6, 4) : lump(10, 7, 0.28);
  const leafy = lo ? lump(6, 4) : lump(16, 9, 0, 0.16);
  const root = new T.CylinderGeometry(1, 0.15, 1, lo ? 4 : 8, 1);
  const WOOD = '#b08a58';

  /** rows of round things heaped in a crate */
  const heap = (x, colours, size, [cols, rows], tall = 1, long = 1) => {
    for (let layer = 0; layer < (lo ? 1 : 2); layer++)
      for (let a = 0; a < cols - layer; a++)
        for (let b = 0; b < rows - layer; b++) {
          const px = x + (a - (cols - layer - 1) / 2) * (0.35 / cols) + (r() - 0.5) * 0.012;
          const pz = (b - (rows - layer - 1) / 2) * (0.72 / rows) + (r() - 0.5) * 0.012;
          const s = size * (0.92 + r() * 0.16);
          B.add(ball, shade(colours[(r() * colours.length) | 0], 0.82 + r() * 0.3), at(px, 0.9 + layer * size * 1.25 - pz * 0.1, pz, s, s * tall, s * long, r() * 6, (r() - 0.5) * 0.6));
        }
  };
  const filling = [
    x => heap(x, ['#b3261c', '#c23a22', '#a32a1e', '#c98a3a'], 0.046, [4, 8]), // apples
    x => heap(x, ['#e0801c', '#e68f24'], 0.05, [4, 7], 0.95), // oranges
    x => { // lettuces
      for (let a = 0; a < 2; a++)
        for (let b = 0; b < 4; b++)
          B.add(leafy, shade(['#5f8f2c', '#7da53c', '#4c7a2a'][(r() * 3) | 0], 0.9 + r() * 0.25), at(x - 0.09 + a * 0.18, 0.93, -0.27 + b * 0.18, 0.1, 0.085, 0.1, r() * 6));
    },
    x => { // carrots in bunches, with their tops
      for (let b = 0; b < 5; b++) {
        const z = -0.28 + b * 0.14;
        for (let j = 0; j < 6; j++)
          B.add(root, shade('#dd6a1c', 0.85 + r() * 0.3), new T.Matrix4().makeRotationZ(Math.PI / 2 + (r() - 0.5) * 0.12).scale(new T.Vector3(0.017, 0.2, 0.017)).setPosition(x + 0.06, 0.9 + (j > 3 ? 0.03 : 0) + b * 0.002, z + ((j % 4) - 1.5) * 0.034));
        for (let j = 0; j < (lo ? 1 : 3); j++) B.add(leafy, shade('#4f8230', 0.8 + r() * 0.4), at(x - 0.09 - j * 0.03, 0.92 + r() * 0.02, z + (r() - 0.5) * 0.05, 0.055, 0.025, 0.05, r() * 6));
      }
    },
    x => heap(x, ['#3a1830', '#4a2040', '#2e1428'], 0.042, [3, 5], 0.95, 1.9), // aubergines
    x => heap(x, ['#e2c23a', '#d8b02e', '#cfc04a'], 0.043, [4, 8], 1, 1.25), // lemons
  ];

  B.box(0, 0.74, 0, 2.6, 0.03, 0.9, '#9a7148');
  // the cloth: a hem that hangs in shallow folds
  const CLOTH = '#31564a';
  B.box(0, 0.758, 0, 2.64, 0.008, 0.94, CLOTH);
  const folds = lo ? 8 : 44;
  for (const [len, side] of [[2.64, 0], [2.64, 2], [0.94, 1], [0.94, 3]]) {
    const g = new T.PlaneGeometry(len, 0.24, Math.max(3, Math.round((folds * len) / 2.64)), 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setZ(i, 0.01 + 0.01 * Math.sin(p.getX(i) * 31 + side * 2) + 0.005 * Math.sin(p.getX(i) * 13));
    g.computeVertexNormals();
    const turn = (side * Math.PI) / 2;
    const out = side % 2 ? 1.32 : 0.47;
    B.add(g, CLOTH, new T.Matrix4().makeRotationY(turn).setPosition(Math.sin(turn) * out, 0.64, Math.cos(turn) * out));
  }
  for (const x of [-1.2, 1.2]) for (const z of [-0.38, 0.38]) B.box(x, 0.36, z, 0.05, 0.72, 0.05, '#7d5a38');

  filling.forEach((fill, i) => {
    const x = -1.07 + i * 0.428;
    B.box(x, 0.775, 0, 0.4, 0.02, 0.8, shade(WOOD, 0.7));
    for (const s of [-1, 1]) {
      for (const y of lo ? [0.84] : [0.805, 0.875]) {
        const h = lo ? 0.13 : 0.055;
        B.box(x, y, s * 0.4, 0.41, h, 0.012, shade(WOOD, 0.9 + r() * 0.2));
        B.box(x + s * 0.2, y, 0, 0.012, h, 0.8, shade(WOOD, 0.9 + r() * 0.2));
      }
      if (!lo) for (const e of [-1, 1]) B.box(x + s * 0.188, 0.84, e * 0.388, 0.02, 0.14, 0.02, shade(WOOD, 0.8));
    }
    fill(x);
    // the price, for those on either side
    B.box(x, 1.03, 0.36, 0.006, 0.2, 0.006, '#8a8f90').box(x, 1.12, 0.36, 0.15, 0.1, 0.005, '#f3efe0');
    for (const e of [-1, 1]) B.box(x - 0.02, 1.135, 0.36 + e * 0.004, 0.07, 0.032, 0.002, '#2a2d30').box(x + 0.01, 1.095, 0.36 + e * 0.004, 0.1, 0.012, 0.002, '#a3321f');
  });
  return B.geo();
}

export const stall = () => ({ stall: [{ g: table(), m: 'plain' }], stall_lo: [{ g: table(true), m: 'plain' }] });
