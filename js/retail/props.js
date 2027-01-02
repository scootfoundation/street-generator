// Petrol pumps and what stands along a drive-through lane. Each faces +z, in metres, foot at y = 0.
import * as T from 'three';
import { Bld } from '../geoms.js';

const DARK = '#2b3033',
  PALE = '#dcdcd6';

/** a pump with hoses on both faces. The head takes the station's colour */
function pump() {
  const B = new Bld(),
    T = new Bld();
  B.box(0, 0.06, 0, 0.95, 0.12, 0.56, '#8b8f8e').box(0, 0.72, 0, 0.88, 1.2, 0.48, PALE);
  T.box(0, 1.62, 0, 0.92, 0.6, 0.5, '#ffffff').box(0, 1.96, 0, 0.98, 0.08, 0.56, '#ffffff');
  for (const e of [-1, 1]) {
    B.box(0, 1.58, e * 0.255, 0.5, 0.3, 0.02, '#14181a').box(0.3, 1.3, e * 0.25, 0.14, 0.2, 0.03, DARK);
    for (let i = 0; i < 3; i++) {
      const x = -0.28 + i * 0.24;
      B.box(x, 0.98, e * 0.27, 0.1, 0.26, 0.08, ['#3d5b45', '#8a3a30', DARK][i]);
      B.tube([x, 0.9, e * 0.28], [x + 0.05, 0.42, e * 0.36], 0.018, '#17191a', 6).tube([x + 0.05, 0.42, e * 0.36], [x + 0.13, 0.95, e * 0.27], 0.018, '#17191a', 6);
    }
  }
  return [
    { g: B.geo(), m: 'plain' },
    { g: T.geo(), m: 'tint' },
  ];
}
/** the menu beside the lane: three panels under a small roof, and the post one speaks to */
function menu() {
  const B = new Bld();
  for (const x of [-1.15, 1.15]) B.box(x, 0.5, 0, 0.12, 1, 0.12, DARK);
  B.box(0, 1.5, 0, 2.7, 1.35, 0.16, DARK).box(0, 2.24, 0.12, 2.9, 0.08, 0.5, DARK);
  for (const x of [-0.86, 0, 0.86]) {
    B.box(x, 1.5, 0.085, 0.78, 1.18, 0.02, '#e6dfcd').box(x, 1.93, 0.1, 0.66, 0.16, 0.01, '#8d5a34');
    for (let i = 0; i < 4; i++) B.box(x - 0.18, 1.68 - i * 0.2, 0.1, 0.24, 0.13, 0.01, ['#b8763a', '#9b4434', '#c9a25a', '#6d7f4c'][i]).box(x + 0.14, 1.68 - i * 0.2, 0.1, 0.26, 0.03, 0.01, '#4b4743');
  }
  B.box(2, 0.6, 0.1, 0.1, 1.2, 0.1, DARK).box(2, 1.25, 0.12, 0.34, 0.42, 0.14, DARK).box(2, 1.25, 0.195, 0.22, 0.24, 0.01, '#8f9694');
  return [{ g: B.geo(), m: 'plain' }];
}
/** the bar over the way in that says how high a car may be */
function heightbar() {
  const B = new Bld();
  B.tube([-1.9, 0, 0], [-1.9, 2.95, 0], 0.06, DARK, 10).tube([-1.9, 2.85, 0], [1.7, 2.85, 0], 0.045, DARK, 8);
  for (const x of [-1.2, 1.3]) B.tube([x, 2.85, 0], [x, 2.6, 0], 0.008, '#555a5c', 5);
  B.tube([-1.5, 2.55, 0], [1.6, 2.55, 0], 0.07, '#c9a23a', 10);
  for (let i = 0; i < 4; i++) B.tube([-1.2 + i * 0.75, 2.55, 0], [-0.9 + i * 0.75, 2.55, 0], 0.072, '#1d2021', 10);
  return [{ g: B.geo(), m: 'plain' }];
}

/** a tall flag shaped like a feather, on a bent pole in a flat foot */
function flag() {
  const B = new Bld(),
    F = new Bld(),
    pole = [[0, 0], [0, 2.4], [0.04, 3.1], [0.16, 3.6], [0.38, 3.9], [0.62, 3.92]];
  B.box(0, 0.03, 0, 0.5, 0.06, 0.5, DARK);
  for (let i = 1; i < pole.length; i++) B.tube([...pole[i - 1], 0], [...pole[i], 0], 0.016, '#c9cccb', 6);
  const s = new T.Shape([[0.01, 0.75], [0.5, 1], [0.66, 1.9], [0.7, 3], [0.66, 3.9], ...pole.slice(1, 5).reverse()].map(p => new T.Vector2(...p)));
  F.add(new T.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false }), '#ffffff');
  B.box(0.35, 2.35, 0.004, 0.14, 1.9, 0.014, PALE);
  return [
    { g: B.geo(), m: 'plain' },
    { g: F.geo(), m: 'tint' },
  ];
}
/** 2.4 m of low white rail along the front of a car yard */
function rail() {
  const B = new Bld();
  for (const x of [-1.15, 0]) B.box(x, 0.25, 0, 0.1, 0.5, 0.1, PALE);
  B.box(0, 0.5, 0, 2.42, 0.12, 0.07, PALE);
  return [{ g: B.geo(), m: 'plain' }];
}

export function retailProps(P) {
  P.yardflag = flag();
  P.yardrail = rail();
  P.fuelpump = pump();
  P.drivemenu = menu();
  P.heightbar = heightbar();
}
