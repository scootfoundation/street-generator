// How the lower part of an old shop is finished: glazed tiles on the piers and under the window, or paint, and the boards lining the
// verandah above. Chosen by where the shop stands, so nothing else about the street changes with it. No renderer in here.
import { hash } from './noise.js';
import { paint } from './matter.js';

/** glazes used on shopfronts of the 1910s to 1930s (linear): oxblood, bottle green, cream, teal, black, mustard, pale green, brown */
const GLAZE = [
  [0.2, 0.03, 0.03],
  [0.02, 0.1, 0.06],
  [0.66, 0.58, 0.42],
  [0.03, 0.16, 0.19],
  [0.03, 0.03, 0.035],
  [0.5, 0.29, 0.06],
  [0.34, 0.48, 0.38],
  [0.17, 0.08, 0.04],
];
const LINING = [
  [0.72, 0.71, 0.66],
  [0.72, 0.71, 0.66],
  [0.7, 0.66, 0.54],
  [0.55, 0.64, 0.58],
  [0.56, 0.63, 0.67],
];
const pick = (list, h) => list[Math.min(list.length - 1, (h * list.length) | 0)];

/**
 * at: a number that says where the building stands. Returns shop(i, wall, panel) and the verandah's lining.
 * wall and panel are the colours the piers and the panel under the window have when they are only painted.
 */
export function shopBase(at, modern) {
  const h = (i, k) => hash(at * 3.7 + i * 1.9, k * 5.3 + 2);
  const piers = !modern && h(0, 1) < 0.45; // tiled piers go along the whole building, in one glaze
  const glaze = pick(GLAZE, h(0, 2));
  return {
    lining: paint(pick(LINING, h(0, 3))),
    shop(i, wall, panel) {
      const own = !modern && h(i, 4) < 0.55;
      return {
        pier: piers ? { m: 'tile', c: glaze } : { m: 'plaster', c: wall },
        panel: piers ? { m: 'tile', c: glaze } : own ? { m: 'tile', c: pick(GLAZE, h(i, 5)) } : { m: 'trim', c: panel },
      };
    },
  };
}
