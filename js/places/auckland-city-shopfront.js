// Shopfronts in central Auckland are quieter than on Dominion Road: dark frames, stone or plain piers, and few strong colours.
// Chosen by where the building stands, as in js/shopbase.js. No renderer in here.
import { hash } from '../noise.js';
import { paint } from '../matter.js';
import { H } from './auckland-kit.js';

/** the board over the glass, the door, and the panel under the window */
export const CALM = H(['#222426', '#2c2f31', '#1e2a33', '#3a3f40', '#25332d', '#e4e0d6', '#4a4038', '#202224', '#c9c5ba', '#1b2f45', '#5a2a24', '#33383a']);
const STONE = H(['#2b2d2f', '#3a3b3c', '#77767a', '#b5b0a5', '#4c4844']);
const GLAZE = H(['#17191a', '#e2dccb', '#1d3a2e', '#3d2320']); // the older shops keep some of their tiles
const LINING = H(['#e2e0da', '#d6d3ca', '#3a3d3f', '#a08563']);
const from = (list, h) => list[Math.min(list.length - 1, Math.floor(h * list.length))];

/** at: a number that says where the building stands. Gives what shopBase() does */
export function cityBase(at) {
  const h = (i, k) => hash(at * 3.7 + i * 1.9, k * 5.3 + 2);
  const kind = h(0, 1);
  const pier =
    kind < 0.4 ? { m: 'stone', c: from(STONE, h(0, 2)) } : kind < 0.56 ? { m: 'tile', c: from(GLAZE, h(0, 2)) } : undefined;
  return {
    lining: paint(from(LINING, h(0, 3))),
    shop: (i, wall, panel) => ({
      pier: pier || { m: 'plaster', c: wall },
      panel: pier && h(i, 4) < 0.6 ? pier : { m: 'trim', c: panel },
    }),
  };
}
