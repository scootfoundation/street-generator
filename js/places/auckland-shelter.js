// The bus shelter of Auckland: a charcoal steel frame, glass behind and at one end, a thin roof that falls to the back, a timber seat and a
// board for the times. Model only; js/street/bus-stops.js puts it out. It faces +z, in metres, foot at y = 0. Plain: no operator's badge.
import * as T from 'three';
import { Bld } from '../geoms.js';

const STEEL = '#33383b';
const ROOF = '#4a5054';
const WOOD = ['#8d6c4b', '#957454', '#866647'];
export const SHELTER = { long: 4.5, deep: 1.55 };

function frame() {
  const B = new Bld();
  const X = [-2.1, -0.7, 0.7, 2.1];
  for (const x of X) {
    B.box(x, 1.2, -0.62, 0.07, 2.4, 0.07, STEEL);
    B.box(x, 0.008, -0.62, 0.17, 0.016, 0.17, '#292d30');
  }
  for (const x of [X[0], X[3]]) {
    B.box(x, 1.23, 0.42, 0.07, 2.46, 0.07, STEEL);
    B.box(x, 0.008, 0.42, 0.17, 0.016, 0.17, '#292d30');
    B.box(x, 2.37, -0.1, 0.06, 0.08, 1.1, STEEL);
  }
  for (const z of [-0.62, 0.42]) B.box(0, 2.39, z, 4.26, 0.09, 0.06, STEEL);
  for (const y of [0.3, 2.14]) B.box(0, y, -0.62, 4.2, 0.035, 0.04, STEEL);
  for (const y of [0.3, 2.14]) B.box(X[0], y, -0.1, 0.04, 0.035, 1.02, STEEL);
  const tilt = (y, z) => new T.Matrix4().makeRotationX(-0.045).setPosition(0, y, z);
  B.add(new T.BoxGeometry(SHELTER.long, 0.06, SHELTER.deep), ROOF, tilt(2.49, 0));
  B.add(new T.BoxGeometry(SHELTER.long + 0.03, 0.1, 0.03), STEEL, tilt(2.5, SHELTER.deep / 2));
  B.box(0, 2.45, -0.75, 4.5, 0.07, 0.07, '#2b2f31'); // gutter
  B.tube([2.16, 0.05, -0.7], [2.16, 2.43, -0.7], 0.025, '#2b2f31', 8);
  for (let k = 0; k < 4; k++) B.box(-0.55, 0.45, -0.5 + k * 0.1, 2.5, 0.035, 0.085, WOOD[k % 3]);
  for (const x of [-1.55, 0.45]) {
    B.box(x, 0.41, -0.35, 0.05, 0.05, 0.4, STEEL);
    B.box(x, 0.2, -0.35, 0.05, 0.4, 0.06, STEEL);
  }
  for (const x of [-1.78, -0.55, 0.68]) B.box(x, 0.58, -0.35, 0.035, 0.24, 0.34, STEEL); // arms to push up from
  B.box(1.42, 1.42, -0.575, 0.66, 0.96, 0.05, STEEL);
  B.box(1.42, 1.42, -0.548, 0.6, 0.9, 0.006, '#e9ebe8');
  B.box(1.42, 1.79, -0.543, 0.6, 0.15, 0.006, '#1d3a66');
  for (let r = 0; r < 9; r++) for (let c = 0; c < 4; c++) B.box(1.22 + c * 0.135, 1.65 - r * 0.07, -0.543, 0.09, 0.022, 0.004, c ? '#9aa0a5' : '#4a5056');
  return B.geo();
}

function glass() {
  const B = new Bld();
  for (const x of [-1.4, 0, 1.4]) B.box(x, 1.22, -0.62, 1.3, 1.78, 0.012, '#fff');
  B.box(-2.1, 1.22, -0.1, 0.012, 1.78, 0.94, '#fff');
  return B.geo();
}

export function shelterProps(P) {
  P.shelternz = [
    { g: frame(), m: 'plain' },
    { g: glass(), m: 'clear' },
  ];
}
