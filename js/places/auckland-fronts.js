// The upper fronts of Auckland's old shops: names and dates in raised plaster, sunk panels along the parapet, and the casement
// windows with leaded glass above them that took over from sashes in the 1920s. Decided by position alone. No renderer in here.
// Based on Auckland Council's records of interwar shops, such as the Rugby Buildings of 1929 (relief lettering in sunk panels,
// casements with fanlights, leadlights).
import { hash } from '../noise.js';
import { PROFILE, sweep } from '../solids.js';

/** what the front of a building says: [words, font (see FONTS in signs.js), how strongly the letters are painted in: 0 leaves bare plaster] */
export const PLATES = [
  ['1908', 'slab', 0.75],
  ['1911', 'slab', 1],
  ['1914', 'slab', 0.75],
  ['1922', 'caps', 1],
  ['1924', 'deco', 0.75],
  ['1926', 'caps', 0.75],
  ['1910', 'slab', 1],
  ['1928', 'deco', 1],
  ['BRIDGMAN BUILDING', 'caps', 0.3],
  ['WOROTA BUILDING', 'tight', 0.2],
  ['VICTORY BUILDINGS', 'caps', 1],
  ['PENROSE BUILDING', 'deco', 0.35],
  ["OWEN'S BUILDINGS", 'tight', 1],
  ['AUCKLAND MEAT CO', 'tight', 0.5],
  ['1907', 'slab', 0.75],
  ['1912', 'slab', 0.9],
];
/** width over height of a plate, for a date and for a name */
export const SHAPE = { date: 3.6, name: 7 };
export const isDate = i => /^\d+$/.test(PLATES[i][0]);
/** the date for a building whose front has none of its own: after the war if it has casement windows, before it if not. i: 0 to 7 */
export const dateFor = (i, modern) => (modern ? [3, 4, 5, 7] : [0, 1, 2, 6])[i % 4];
/** the letters of font k that plates need, which the cut-down font files must hold */
export const plateLetters = k => PLATES.filter(p => p[1] === k).map(p => p[0]).join('');

/** a moulded frame on face f, round the opening u0, v0 to u1, v1 */
function surround(o, f, u0, v0, u1, v1, colour, k = 1) {
  const mid = (u0 + u1) / 2;
  const path = [
    [mid, v0],
    [u0, v0],
    [u0, v1],
    [u1, v1],
    [u1, v0],
    [mid, v0],
  ];
  sweep(o, 'trim', f, path, 0, PROFILE.band, colour, { k });
}

/** a name or date, no wider than room and no higher than high. v: its bottom. out: how far it stands from the wall. Returns half its width */
export function plate(o, { inst }, f, u, v, room, i, colour, plain, high = 0.62, out = 0.012) {
  const shape = isDate(i) ? SHAPE.date : SHAPE.name;
  const h = Math.min(high, room / shape);
  const w = h * shape;
  const up = v + (high - h) / 2;
  inst('plaque', f, u, up, out, w, h, 1, colour, i);
  if (!plain) surround(o, f, u - w / 2, up, u + w / 2, up + h, colour, 1.1);
  return w / 2;
}

/** sunk panels side by side from u0 to u1, each about `wide` across, a shade deeper than the wall */
export function sunk(o, { quad }, f, u0, u1, v0, v1, mat, wall, trim, wide = 2.6) {
  const n = Math.max(1, Math.round((u1 - u0) / wide));
  const each = (u1 - u0) / n;
  if (each < 0.7 || v1 - v0 < 0.3) return;
  for (let i = 0; i < n; i++) {
    const a = u0 + i * each + 0.14;
    const b = u0 + (i + 1) * each - 0.14;
    quad(mat, f, a, v0, b, v1, 0.006, wall.map(c => c * 0.86));
    surround(o, f, a, v0, b, v1, trim, 0.9);
  }
}

/** does this building have casement windows? Sashes stayed usual before the first world war */
export const casements = (O, style, rich) => style === 'deco' || style === 'mission' || (!rich && style === 'plaster' && hash(O[0] * 0.7, O[1] * 0.3) < 0.45);

/** a casement window as wide as the opening: three lights, each with a leaded one above. Goes where the sashes would, 0.17 m into the wall */
export function casement(o, { inst, mould }, f, u, v, w, h, frame, trim, far) {
  inst('casement', f, u, v, -0.17, w, h, 1, frame);
  if (far) return;
  const design = (hash(f.ox * 0.31, f.oz * 0.17 + 5) * 4) | 0; // one building, one pattern
  inst('leadlight', f, u, v + h * 0.7, -0.14, w - 0.08, h * 0.28, 1, [1, 1, 1], design);
  mould(f, u - w / 2 - 0.12, u + w / 2 + 0.12, v + h + 0.07, 0, 'string', trim);
}
