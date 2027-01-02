// Where leaves and rubbish lie. Decided by position alone, so Today and Proposed agree and nothing else in the street moves.
import { drains } from './edges.js';
export const chance = (a, b = 0, k = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233 + k * 37.719) * 43758.5453; return x - Math.floor(x) };
/** which parked car stands here: some vans and tall cars are pickups, more so in New Zealand */
export const parked = (kind, s, x, nz) => /suv|van/.test(kind) && chance(Math.round(s), Math.round(x), 31) < (nz ? .34 : .14) ? 'pickup' : kind;
/** how many leaves have gathered at this spot, 0 to 1: they drift into some stretches and leave others clean */
export const drifted = (s, side) => .5 + .5 * Math.sin(s * .23 + side * 2.1 + Math.sin(s * .071 + side) * 2);
/** leaves against one kerb from s0 to s1. x(s) = the kerb line, road = +1 if the road is on the +x side; amount = how leafy; channel = width of a
 * concrete channel, whose outer joint also grows weeds */
export function gutterLeaves(put, s0, s1, x, road, amount = 1, channel = 0) {
  for (let i = Math.ceil((s0 + 1.6) / 2.6); i * 2.6 < s1 - 1.6; i++) { const s = i * 2.6, c = chance(i, road, 3), d = drifted(s, road) * amount; if (c < d * .95) put('leafline', s + (c - .5) * .6, x(s), road, .55 + d * .6, .8 + .4 * chance(i, road, 5)); if (chance(i, road, 9) < d * .35) put('leafspot', s + 1, x(s) + road * (.9 + chance(i, road, 11) * 1.6), road, 1, 1);
    for (let j = 0; j < 3; j++) if (chance(i * 3 + j, road, 13) < (.03 + .05 * (1 - d)) * amount) { const q = .6 + .7 * chance(i * 3 + j, road, 15); put('weed', s - .9 + j * .8 + c * .5, x(s) + road * (channel && j === 1 ? channel : .018), road, q, q) } }
  // a grate catches what the water brings: a thick bank on one side of it, a thinner one on the other
  for (const { s, side } of drains(s0 + 1.6, s1 - 1.6)) if (x(s) * side > 0 && road === -side) { const e = chance(Math.round(s), side, 17) < .5 ? 1 : -1; put('leafline', s + e * .78, x(s), road, .3, 1.7); put('leafline', s + e * .6, x(s), road, .2, 2.2); put('leafline', s - e * .62, x(s), road, .2, 1) }
}
