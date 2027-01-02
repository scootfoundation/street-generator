// The back half of the pickup (see cars.js): the window behind the seats, a slatted cover over the bed, the tailgate and the tow bar.
import * as T from 'three';
import { GLYPH } from './cars.js';

const BLACK = '#121416';
const LINE = '#08090a';
const NAME = 'RATA'; // an invented model, after the tree

/** k: the builder of one car, from make() in cars.js. Distances in metres, +z ahead, -2.74 the tail */
export function pickupBack(k) {
  const { plain, gloss } = k.out;
  const both = pts => [...pts, ...pts.slice().reverse().map(([x, y]) => [-x, y])];
  const back = (pts, m, col, lift) => k.lay('back', 1, pts, m, col, lift);

  // a window you can see through to the seats, in a rubber frame
  if (k.lo) gloss.box(0, 1.535, -0.925, 1.24, 0.27, 0.05, '#39434a', 0.27).box(0, 0.54, -2.785, 1.64, 0.12, 0.13, '#70767a');
  else k.glaze('cab', 1, k.fillet(both([[0.67, 1.4], [0.6, 1.67]]), 0.05), k.fillet(both([[0.73, 1.36], [0.645, 1.71]]), 0.07));

  // the cover: a frame, and slats with gaps between them
  k.half('top', [[0, -1.1], [0.86, -1.1], [0.86, -2.6], [0, -2.6]], 'plain', '#0d0e0f', 0.006);
  if (k.lo) {
    k.half('top', [[0, -1.14], [0.81, -1.14], [0.81, -2.56], [0, -2.56]], 'plain', '#2a2c2e', 0.01);
    return;
  }
  const SLATS = 12;
  for (let i = 0; i < SLATS; i++) {
    const z = -1.14 - (i * 1.42) / SLATS;
    const e = z - 1.42 / SLATS + 0.014;
    k.half('top', [[0, z], [0.81, z], [0.81, e], [0, e]], 'plain', i % 2 ? '#303336' : '#2b2e31', 0.014);
  }
  for (const s of [-1, 1]) {
    plain.box(s * 0.9, 1.25, -1.84, 0.085, 0.022, 1.48, '#1b1d1f');
    for (const z of [-1.2, -1.85, -2.5]) gloss.box(s * 0.9, 1.266, z, 0.05, 0.02, 0.09, '#3a3e41');
  }

  // tailgate: shut lines all round, a pressed panel, a handle and the name
  for (const s of [-1, 1]) back(k.ribbon([[s * 0.85, 1.2], [s * 0.85, 0.72]], 0.013), 'plain', LINE, 0.005);
  back(k.ribbon([[-0.85, 0.73], [0, 0.725], [0.85, 0.73]], 0.014), 'plain', LINE, 0.005);
  back(k.ribbon([[-0.85, 1.185], [0, 1.185], [0.85, 1.185]], 0.012), 'plain', LINE, 0.005);
  for (const [y, c] of [[1.115, '#07080a'], [0.875, '#07080a']]) back(k.ribbon([[-0.72, y], [0, y], [0.72, y]], 0.007), 'plain', c, 0.005);
  back(k.fillet(both([[0.15, 1.17], [0.15, 1.085]]), 0.02), 'plain', BLACK, 0.008);
  gloss.box(0, 1.135, -2.745, 0.2, 0.028, 0.03, '#3a3e41');
  plain.add(new T.SphereGeometry(0.011, 8, 6), LINE, new T.Matrix4().setPosition(0, 1.1, -2.742));
  const u = 0.098 / 6;
  [...NAME].forEach((ch, i) => {
    for (const [a, b, c, d] of GLYPH[ch]) {
      const at = (x, y) => [((NAME.length * 7 - 3) / 2 - i * 7 - x) * u * 1.25, 0.945 + y * u]; // seen from behind, right is -x
      back(k.ribbon([at(a, b), at(c, d)], 0.017), 'gloss', '#b9bec1', 0.008);
    }
  });

  // step bumper, pads to stand on, and a tow ball
  gloss.box(0, 0.54, -2.785, 1.64, 0.12, 0.13, '#70767a');
  plain.box(0, 0.606, -2.795, 1.5, 0.014, 0.1, '#17191a');
  plain.box(0, 0.44, -2.77, 1.56, 0.05, 0.1, '#17191a');
  plain.box(0, 0.42, -2.87, 0.07, 0.035, 0.16, '#17191a');
  gloss.add(new T.SphereGeometry(0.026, 12, 8), '#c9cdd0', new T.Matrix4().setPosition(0, 0.485, -2.92));
  plain.box(0, 0.45, -2.92, 0.022, 0.04, 0.022, '#9aa0a2');
}
