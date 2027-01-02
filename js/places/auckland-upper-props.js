// Shapes for what stands above the verandahs (see auckland-upper.js): the outdoor half of a heat pump, and a satellite dish.
import * as T from 'three';
import { Bld } from '../geoms.js';
const at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z), K = '#0e0f10';

/** 0.84 m wide on two rails, the fan behind rings on the left and a service panel on the right. Front to +z */
function heatpump() {
  const B = new Bld();
  for (const x of [-0.28, 0.28]) B.box(x, 0.035, 0, 0.06, 0.07, 0.42, '#3a3c3d');
  B.box(0, 0.38, 0, 0.84, 0.62, 0.3, '#fff').box(0, 0.7, 0, 0.87, 0.025, 0.33, '#f0f0ee');
  B.add(new T.CircleGeometry(0.255, 28), K, at(-0.1, 0.38, 0.1515));
  for (const r of [0.06, 0.12, 0.18, 0.24]) B.add(new T.TorusGeometry(r, 0.006, 4, 28), '#d6d6d2', at(-0.1, 0.38, 0.165));
  for (let i = 0; i < 4; i++) B.add(new T.BoxGeometry(0.52, 0.01, 0.008), '#d6d6d2', at(-0.1, 0.38, 0.163).multiply(new T.Matrix4().makeRotationZ((i * Math.PI) / 4)));
  B.box(0.29, 0.38, 0.152, 0.004, 0.58, 0.004, '#8d8f8e').box(0.36, 0.6, 0.153, 0.07, 0.03, 0.004, '#9b2f2a');
  for (let i = 0; i < 9; i++) B.box(0.422, 0.16 + i * 0.055, 0, 0.006, 0.016, 0.24, '#85888a');
  return B.geo();
}
/** 0.65 m across on an arm from the top of its mast, tipped up. Looks to +z */
function skydish() {
  const B = new Bld(), tilt = new T.Matrix4().makeRotationX(-0.75), put = (g, c, x, y, z, r = 0) => B.add(g, c, tilt.clone().multiply(at(x, y, z)).multiply(new T.Matrix4().makeRotationX(r)));
  const cap = new T.SphereGeometry(0.62, 24, 5, 0, 7, 0, 0.55), back = cap.clone();
  back.setIndex([...cap.index.array].reverse());
  back.attributes.normal.array.forEach((v, i, a) => (a[i] = -v));
  put(cap, '#c9c9c6', 0, 0, 0.7, -Math.PI / 2);
  put(back, '#fff', 0, 0, 0.7, -Math.PI / 2);
  put(new T.BoxGeometry(0.022, 0.022, 0.46), '#8f9293', 0, -0.2, 0.3);
  put(new T.CylinderGeometry(0.03, 0.04, 0.12, 10), '#d8d8d4', 0, -0.16, 0.53, Math.PI / 2);
  return B.geo();
}
export const upperProps = P => {
  P.heatpump = [{ g: heatpump(), m: 'tint' }];
  P.skydish = [{ g: skydish(), m: 'tint' }];
};
