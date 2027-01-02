// What stands on the flat roofs of auckland-dense.js: stair and lift huts, sunlight panels and roof lights. Metres, on y = 0.
// The huts are pale, so that the colour of each building can be laid over them.
import { Bld } from '../geoms.js';

const DOOR = '#4c5356';
const SLAT = '#8d9294';

/** the top of a lift: 2.6 by 3.2 m, a coping, louvres on one side and a door on the other */
function liftroom() {
  const B = new Bld();
  B.box(0, 1.25, 0, 2.6, 2.5, 3.2, '#fff');
  B.box(0, 2.55, 0, 2.76, 0.1, 3.36, '#dcdcd8');
  B.box(1.31, 1, -0.7, 0.03, 2, 0.95, DOOR);
  for (let k = 0; k < 7; k++) B.box(-1.32, 1.15 + k * 0.15, 0.3, 0.06, 0.03, 1.5, SLAT, 0, 0, 0.5);
  B.box(0.4, 2.85, 0.8, 0.5, 0.5, 0.5, '#9b9f9f');
  B.tube([-0.8, 2.6, -1.1], [-0.8, 3.5, -1.1], 0.06, '#8a8f90', 8);
  return B.geo();
}

/** the head of a stair: its roof slopes down with the steps */
function stairhut() {
  const B = new Bld();
  const a = Math.atan2(1.7, 3.6);
  for (let k = 0; k < 9; k++) {
    const h = 2.4 - (k * 1.7) / 8.5;
    B.box(0, h / 2, 1.7 - k * 0.4, 1.5, h, 0.401, '#fff');
  }
  B.box(0, 1.72, 0.1, 1.66, 0.07, 4.05, '#7d8385', -a);
  B.box(0, 1, 1.92, 0.9, 2, 0.04, DOOR);
  B.box(0, 2.5, 2.2, 1.5, 0.06, 0.7, '#7d8385');
  return B.geo();
}

/** a row of four panels, 4.2 m long, leaning back from +z */
function solar() {
  const B = new Bld();
  const a = 0.34;
  for (let k = 0; k < 4; k++) {
    const x = -1.575 + k * 1.05;
    B.box(x, 0.52, 0, 1.03, 0.035, 1.68, '#a5aaac', a);
    B.box(x, 0.54, 0.006, 0.98, 0.03, 1.62, '#141b29', a);
    for (const u of [-0.25, 0, 0.25]) B.box(x + u, 0.5565, 0.012, 0.008, 0.003, 1.6, '#56606e', a);
  }
  for (const x of [-1.9, 0, 1.9]) {
    B.tube([x, 0, 0.7], [x, 0.26, 0.7], 0.025, SLAT, 6);
    B.tube([x, 0, -0.7], [x, 0.76, -0.7], 0.025, SLAT, 6);
  }
  return B.geo();
}

/** a glazed roof light with a ridge, 1.6 by 2.4 m */
function rooflight() {
  const B = new Bld();
  B.box(0, 0.17, 0, 1.6, 0.34, 2.4, '#c9cbc8');
  for (const s of [-1, 1]) {
    B.box(s * 0.38, 0.53, 0, 0.86, 0.03, 2.3, '#33414a', 0, 0, -s * 0.5);
    for (let k = 0; k < 4; k++) B.box(s * 0.38, 0.55, -1.13 + k * 0.753, 0.88, 0.035, 0.05, '#d3d5d2', 0, 0, -s * 0.5);
  }
  B.box(0, 0.74, 0, 0.1, 0.05, 2.36, '#d3d5d2');
  return B.geo();
}

/** a timber frame over a place to sit, 3 by 3.6 m */
function pergola() {
  const B = new Bld();
  const c = '#8b7357';
  for (const x of [-1.4, 1.4]) {
    for (const z of [-1.7, 1.7]) B.box(x, 1.2, z, 0.11, 2.4, 0.11, c);
    B.box(x, 2.42, 0, 0.07, 0.18, 3.9, c);
  }
  for (let k = 0; k < 9; k++) B.box(0, 2.56, -1.72 + k * 0.43, 3.3, 0.12, 0.05, '#957c5f');
  B.box(0, 0.04, 0, 3, 0.08, 3.6, '#8f8271');
  return B.geo();
}

export function roofProps(P) {
  P.liftroom = [{ g: liftroom(), m: 'tint' }];
  P.stairhut = [{ g: stairhut(), m: 'tint' }];
  P.solar = [{ g: solar(), m: 'plain' }];
  P.rooflight = [{ g: rooflight(), m: 'plain' }];
  P.pergola = [{ g: pergola(), m: 'plain' }];
}
