// What stands on the paving of central Auckland: a slim dark light, a stone bench with a timber top, and steel bollards. Models only;
// auckland-city-street.js puts them out. Each faces +z, in metres, foot at y = 0.
import * as T from 'three';
import { Bld } from '../geoms.js';
import { led } from './auckland-poles.js';

const IRON = '#34383a';
const STEEL = '#a9aeaf';
const WOOD = ['#8a6a4b', '#937152', '#846446', '#99795a'];
const M = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);

/** 8 m, straight, with a short level arm over the road. Its foot is as wide as the plain column's, which stickers are made to fit */
function light() {
  const B = new Bld();
  B.tube([0, 0, 0], [0, 2.3, 0], 0.108, IRON, 16);
  B.add(new T.CylinderGeometry(0.068, 0.108, 0.1, 16), IRON, M(0, 2.35, 0));
  B.add(new T.CylinderGeometry(0.19, 0.2, 0.025, 18), '#2a2d2f', M(0, 0.01, 0));
  B.box(-0.1, 0.75, 0, 0.022, 0.42, 0.1, '#3d4143');
  B.tube([0, 2.4, 0], [0, 8, 0], 0.068, IRON, 14, 0.05);
  B.add(new T.SphereGeometry(0.05, 12, 5, 0, 6.3, 0, Math.PI / 2), IRON, M(0, 8, 0));
  B.tube([0, 7.72, 0], [0, 7.8, 0.95], 0.03, IRON, 10);
  B.add(new T.CylinderGeometry(0.066, 0.066, 0.16, 14), '#2a2d2f', M(0, 7.72, 0));
  led(B, 7.81, 0.9, 0.9, '#3d4143');
  return B.geo();
}

/** 2.1 m of basalt, 0.45 m high, set back at the foot, with slats to sit on */
function bench() {
  const B = new Bld();
  B.box(0, 0.045, 0, 1.96, 0.09, 0.36, '#3c3e40');
  for (const [x, c] of [
    [-0.7, '#62666a'],
    [0, '#6b6f72'],
    [0.7, '#5d6165'],
  ])
    B.box(x, 0.235, 0, 0.694, 0.29, 0.48, c);
  B.box(0, 0.392, 0, 2.02, 0.024, 0.4, '#2b2d2e');
  for (let k = 0; k < 5; k++) B.box(0, 0.427, -0.2 + k * 0.1, 2.1, 0.046, 0.085, WOOD[(k * 3) % 4]);
  return B.geo();
}

/** brushed steel with a domed top and a collar */
function bollard() {
  const B = new Bld();
  B.tube([0, 0, 0], [0, 0.92, 0], 0.052, STEEL, 16);
  B.add(new T.SphereGeometry(0.052, 16, 5, 0, 6.3, 0, Math.PI / 2).scale(1, 0.5, 1), STEEL, M(0, 0.92, 0));
  B.add(new T.CylinderGeometry(0.0535, 0.0535, 0.05, 16, 1, true), '#e9ebe8', M(0, 0.8, 0));
  B.add(new T.CylinderGeometry(0.085, 0.09, 0.012, 16), '#8b9092', M(0, 0.006, 0));
  return B.geo();
}

export function cityProps(P) {
  P.lampcity = [{ g: light(), m: 'metal2' }];
  P.benchcity = [{ g: bench(), m: 'plain' }];
  P.bollardcity = [{ g: bollard(), m: 'metal2' }];
}
