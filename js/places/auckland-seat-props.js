// Shapes for auckland-seats.js: a hardwood seat on galvanised legs, a half wine barrel, a square steel tub and a clay pot.
import * as T from 'three';
import { Bld } from '../geoms.js';

const WOOD = ['#8d6a49', '#96724f', '#876547', '#9b7a58'];
const STEEL = '#7f8587';
const SOIL = '#3a2d21';
const M = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);

/** 1.8 m long, 0.45 m high, looks to +z */
function seat() {
  const B = new Bld();
  const wood = k => WOOD[k % 4];
  // five slats to sit on, the front one dipping, and three to lean on
  for (const [k, z, y, tip] of [
    [0, 0.235, 0.436, 0.3],
    [1, 0.135, 0.45, 0.03],
    [2, 0.035, 0.448, -0.04],
    [3, -0.065, 0.442, -0.06],
    [4, -0.165, 0.434, -0.08],
  ])
    B.box(0, y, z, 1.8, 0.034, 0.088, wood(k), tip);
  for (let k = 0; k < 3; k++) B.box(0, 0.58 + k * 0.125, -0.245 - k * 0.034, 1.8, 0.1, 0.03, wood(k + 1), -0.26);
  for (const x of [-0.72, 0, 0.72]) {
    B.tube([x, 0, 0.2], [x, 0.41, 0.17], 0.02, STEEL, 8);
    B.tube([x, 0, -0.27], [x, 0.41, -0.2], 0.02, STEEL, 8);
    B.tube([x, 0.41, 0.24], [x, 0.41, -0.2], 0.018, STEEL, 8);
    B.tube([x, 0.41, -0.2], [x, 0.9, -0.345], 0.018, STEEL, 8);
    for (const z of [0.2, -0.27]) B.add(new T.CylinderGeometry(0.045, 0.045, 0.012, 10), STEEL, M(x, 0.006, z));
  }
  for (const x of [-0.84, 0.84]) {
    B.tube([x, 0.42, 0.18], [x, 0.66, 0.2], 0.016, STEEL, 8);
    B.tube([x, 0.66, 0.2], [x, 0.68, -0.27], 0.016, STEEL, 8);
    B.box(x, 0.687, -0.02, 0.055, 0.022, 0.4, wood(0));
  }
  return B.geo();
}

/** half a wine barrel: staves in different tones, held by three hoops */
function tub() {
  const B = new Bld();
  const n = 20;
  const wide = y => 0.33 + 0.075 * Math.sin(0.35 + (y / 0.6) * 1.25);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283;
    const c = ['#6e5740', '#7a6148', '#665039', '#80684e'][(i * 7) % 4];
    for (let j = 0; j < 3; j++) {
      const [y0, y1] = [j * 0.2, (j + 1) * 0.2];
      const at = (b, y, r = 0) => [Math.cos(b) * (wide(y) + r), y, Math.sin(b) * (wide(y) + r)];
      const g = new T.BufferGeometry();
      const [p, q] = [a + 0.008, a + 6.283 / n - 0.008];
      g.setAttribute('position', new T.Float32BufferAttribute([at(q, y0), at(p, y0), at(p, y1), at(q, y0), at(p, y1), at(q, y1)].flat(), 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(new Array(12).fill(0), 2));
      g.computeVertexNormals();
      B.add(g, c);
    }
  }
  for (const y of [0.07, 0.3, 0.53]) B.add(new T.CylinderGeometry(wide(y + 0.02) + 0.005, wide(y - 0.02) + 0.005, 0.045, 24, 1, true), '#4d4a46', M(0, y, 0));
  B.add(new T.CylinderGeometry(0.325, 0.325, 0.59, 20), '#2b221a', M(0, 0.295, 0)); // dark between the staves
  B.add(new T.RingGeometry(0.34, wide(0.6), 24).rotateX(-Math.PI / 2), '#78624a', M(0, 0.6, 0));
  B.add(new T.CylinderGeometry(0.345, 0.345, 0.02, 20), SOIL, M(0, 0.575, 0));
  return B.geo();
}

/** square, folded from steel plate, on a plinth that stays in shadow */
function box() {
  const B = new Bld();
  const c = '#4c5153';
  B.box(0, 0.03, 0, 0.56, 0.06, 0.56, '#1f2122');
  for (const [x, z, w, d] of [
    [0, 0.325, 0.68, 0.03],
    [0, -0.325, 0.68, 0.03],
    [0.325, 0, 0.03, 0.62],
    [-0.325, 0, 0.03, 0.62],
  ]) {
    B.box(x, 0.33, z, w, 0.56, d, c);
    B.box(x * 0.965, 0.612, z * 0.965, w, 0.014, d + 0.024, '#5b6163');
  }
  B.box(0, 0.57, 0, 0.62, 0.02, 0.62, SOIL);
  return B.geo();
}

/** terracotta, with a thick rim and a bloom of lime near the foot */
function clay() {
  const B = new Bld();
  const line = [[0.24, 0], [0.255, 0.02], [0.335, 0.44], [0.345, 0.46], [0.385, 0.47], [0.395, 0.49], [0.4, 0.58], [0.39, 0.605], [0.365, 0.605], [0.355, 0.57]];
  B.add(new T.LatheGeometry(line.map(p => new T.Vector2(...p)), 28), '#b26a47');
  B.add(new T.CylinderGeometry(0.262, 0.252, 0.05, 28, 1, true), '#bf8a6c', M(0, 0.045, 0));
  B.add(new T.CylinderGeometry(0.357, 0.357, 0.02, 24), SOIL, M(0, 0.57, 0));
  return B.geo();
}

export function seatProps(P) {
  const one = g => [{ g, m: 'plain' }];
  P.benchnz = one(seat());
  P.pottub = one(tub());
  P.potbox = one(box());
  P.potclay = one(clay());
}
