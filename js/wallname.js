// Names painted straight on the plain wall above a shop's verandah, as builders and grocers did a century ago: letters only, so the
// boards or plaster show between them, and faded with the years. The names are invented.
import { chance } from './strewn.js';

/** [name, second line, font (see FONTS in signs.js), colour] */
const NAMES = [
  ['HAWKE & SONS', 'GROCERS & BAKERS', 'slab', '#4a6175'],
  ['DOMINION DRAPERY', 'LINENS & CLOTH', 'tight', '#7a3a30'],
  ['THE ROYAL DAIRY', 'BUTTER · TEA · EGGS', 'slab', '#3f6350'],
  ['CITY BUTCHERY', 'PRIME MEATS DAILY', 'tight', '#4a4844'],
  ['HARDING & SONS', 'BOOTS & SHOES', 'slab', '#6e4f2c'],
  ['VALLEY STORES', 'TEAS · FRUIT · GRAIN', 'tight', '#35565e'],
];
/** where they are on the poster sheet (see BILLS in inuse.js), starting at pixel row y */
export const namesAt = y => [0, y, 1024, 128, NAMES.length, 1];
export const NAME_COUNT = NAMES.length;
/** every letter used in font k, which the cut-down font files must hold */
export const nameLetters = k => [...new Set(NAMES.filter(n => n[2] === k).flatMap(n => [...n[0], ...n[1]]))].sort().join('');

/** draw name i, w by h: the letters and nothing else */
export function drawName(x, i, w, h, r) {
  const [name, line, font, colour] = NAMES[i];
  x.fillStyle = colour;
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.font = `86px sg-${font}, Overpass, Georgia, serif`;
  x.letterSpacing = '6px';
  x.fillText(name, w / 2, 78, w - 40);
  x.font = `30px sg-${font}, Overpass, Georgia, serif`;
  x.letterSpacing = '9px';
  x.fillText(line, w / 2, 119, w - 200);
  x.letterSpacing = '0px';
  // worn through in flecks that run along the boards
  x.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 420; k++) x.fillRect(r() * w, r() * h, 2 + r() * r() * 22, 1 + r() * 1.6);
  x.globalCompositeOperation = 'source-over';
}

/** paint a name on a wall. key: where the building is, so that all its sides say the same. paste: see inuse.js; at(u, v, n): a point on the wall; u, v: its middle; room: the space across and up */
export function wallName(o, paste, key, at, face, u, v, [wide, high]) {
  const p = at(u, v, 0.012);
  const h = Math.min(high, wide / 8);
  if (h < 0.4) return;
  const pick = (chance(key[0], key[1], 161) * NAMES.length) | 0;
  paste(o, 'name', pick, p, [face.ux, 0, face.uz], [face.nx, 0, face.nz], h * 8, h, { tone: 1.1 });
}
