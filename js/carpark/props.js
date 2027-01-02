// What stands in car parks: lights, trolley bays and their trolleys, wheel stops and bollards. Each faces +z, in metres, foot at y = 0.
import { Bld } from '../geoms.js';

const STEEL = '#a3a9ab',
  DARK = '#3b4043', // powder coating, on most car park lights in Auckland
  WIRE = '#b4babc';

/** a light on a pole set in a concrete footing, as cars do hit them: one head over each side */
function light() {
  const B = new Bld();
  B.tube([0, 0, 0], [0, 0.62, 0], 0.27, '#b3a06a', 12).tube([0, 0.62, 0], [0, 8, 0], 0.075, DARK, 10, 0.045);
  B.box(0, 0.635, 0, 0.3, 0.03, 0.3, '#7f8587');
  for (const e of [-1, 1]) {
    B.tube([0, 7.9, 0], [0, 8, e * 0.55], 0.028, DARK, 6).box(0, 8.02, e * 0.82, 0.3, 0.07, 0.62, DARK, e * -0.06);
    B.box(0, 7.978, e * 0.82, 0.22, 0.012, 0.48, '#eef0ec', e * -0.06);
  }
  return [{ g: B.geo(), m: 'plain' }];
}

/** rails round the space of one bay, open to the lane (-z), with a plain board on a post. The board takes the colour it is given */
function bay() {
  const B = new Bld(),
    L = new Bld();
  for (const x of [-1.12, 1.12]) {
    for (const z of [-2.2, -0.1, 2.1]) B.tube([x, 0, z], [x, 0.95, z], 0.024, STEEL, 7);
    for (const y of [0.45, 0.95]) B.tube([x, y, -2.2], [x, y, 2.1], 0.022, STEEL, 6);
  }
  for (const y of [0.45, 0.95]) B.tube([-1.12, y, 2.1], [1.12, y, 2.1], 0.022, STEEL, 6);
  B.tube([1.12, 0.9, -2.2], [1.12, 2.5, -2.2], 0.026, STEEL, 7);
  L.box(1.12, 2.15, -2.2, 0.62, 0.62, 0.03, '#ffffff');
  for (const e of [-1, 1]) L.box(1.12, 2.15, -2.2 + e * 0.018, 0.4, 0.05, 0.005, '#3c4346').box(1.16, 2.02, -2.2 + e * 0.018, 0.3, 0.05, 0.005, '#3c4346');
  return [
    { g: B.geo(), m: 'plain' },
    { g: L.geo(), m: 'tint' },
  ];
}

/** trolleys pushed into each other: one whole, and the front of each one behind it */
function trolleys(n, fine) {
  const B = new Bld(),
    bar = (a, b, r = 0.006) => B.tube(a, b, r, WIRE, fine ? 4 : 3);
  for (let k = 0; k < n; k++) {
    const z = (k - (n - 1) / 2) * 0.27,
      P = (x, y, d) => [x, y, z + d];
    for (const e of [-1, 1]) {
      bar(P(e * 0.2, 0.52, 0.42), P(e * 0.27, 1, -0.42), 0.011);
      bar(P(e * 0.22, 0.95, 0.46), P(e * 0.28, 1, -0.42), 0.011);
      bar(P(e * 0.2, 0.52, 0.42), P(e * 0.22, 0.95, 0.46), 0.011);
      bar(P(e * 0.25, 0.14, -0.38), P(e * 0.27, 1, -0.42), 0.014);
      bar(P(e * 0.25, 0.14, -0.38), P(e * 0.17, 0.14, 0.4), 0.014);
      if (fine) for (const d of [-0.34, 0.34]) B.tube(P(e * (d < 0 ? 0.25 : 0.18) - 0.012, 0.065, d), P(e * (d < 0 ? 0.25 : 0.18) + 0.012, 0.065, d), 0.06, '#26292b', 8);
      for (let i = 1; fine && i < 5; i++) bar(P(e * (0.2 + i * 0.006), 0.52 + i * 0.085, 0.43), P(e * 0.27, 0.62 + i * 0.075, -0.41));
    }
    // the front, and the floor of the basket
    for (let i = 0; i <= (fine ? 6 : 2); i++) {
      const x = -0.2 + (i * 0.4) / (fine ? 6 : 2);
      bar(P(x, 0.52, 0.42), P(x * 1.1, 0.95, 0.46));
      if (fine) bar(P(x, 0.52, 0.42), P(x * 1.25, 0.62, -0.41));
    }
    B.tube(P(-0.27, 1.01, -0.45), P(0.27, 1.01, -0.45), 0.017, '#3f5a50', 6);
  }
  return [{ g: B.geo(), m: 'plain' }];
}

export function carparkProps(P) {
  P.lotlamp = light();
  P.trolleybay = bay();
  P.trolleys = trolleys(7, true);
  P.trolleys_lo = trolleys(7, false);
  P.wheelstop = [{ g: new Bld().box(0, 0.05, 0, 1.7, 0.1, 0.14, '#b3b1a9').geo(), m: 'plain' }];
  P.bollard = [{ g: new Bld().tube([0, 0, 0], [0, 1, 0], 0.055, '#c9a23a', 10).box(0, 1.0, 0, 0.07, 0.02, 0.07, '#c9a23a').geo(), m: 'plain' }];
}
