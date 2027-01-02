// One shop, one name. Which name each Auckland shop trades under, and which signs carry it. No renderer in here.
// From looking along Dominion Road: most shops have one board from wall to wall on the edge of the verandah, fewer than half hang a
// sign under it, a second sign says the same name again, and here and there an edge is only painted.
import { addSign, boardColour, SETS } from '../signs.js';
import { SIGHT, kindOf, tradeOf } from '../shops.js';
import { hash } from '../noise.js';

const REACH = 6.5; // metres from a shop's middle to a sign that is still its own

/** the name on a design: two designs that say the same give the same answer. Undefined where it only says what is sold: BOOKS, or a fish */
export function nameOn(kind, i) {
  if (kind === 'long') return 'long' + i;
  if (kind !== 'hang') return undefined;
  const { same } = SETS.akl.hang[i][5] || {};
  return same === undefined ? 'hang' + i : 'long' + same;
}
const OWN = SETS.akl.hang.findIndex(d => d[5]?.same !== undefined); // the hanging signs before this one are shops of their own

const isFood = (kind, i) => kindOf(Math.max(0, tradeOf('akl', kind, i))) === 'food';
/** a Chinese place to eat */
const chinese = (kind, i) => /[\u4e00-\u9fff]/.test(SETS.akl[kind][i][1].join('')) && isFood(kind, i);

/** the design out of n, starting from the i-th, whose nearest shop of that name is out of sight or else furthest off. only: a test it has to pass */
function freshest(o, kind, n, i, p, only = () => true) {
  const near = Array(n).fill(SIGHT);
  for (const q of o.shopNames) if (q.kind === kind && q.i < n) near[q.i] = Math.min(near[q.i], Math.hypot(q.x - p[0], q.z - p[2]));
  i = ((i % n) + n) % n;
  let best;
  for (let k = 0; k < n; k++) {
    const j = (i + k) % n;
    if (only(j) && (best === undefined || near[j] > near[best])) best = j;
  }
  return best;
}

/** is the shop named after a place by Dominion Road? */
const ofDominion = (kind, i) => /dominion|valley road|mount eden|maungawhau|\beden\b/i.test(JSON.stringify(SETS.akl[kind][i]));

/** names the shop whose front is about p: { kind, i, x, z }, the sign design it is known by. i: where to start looking.
    must: the front board it has to have */
export function nameShop(o, p, i, must) {
  const r = hash(p[0] * 1.3 + 5, p[2] * 1.7);
  const kind = must !== undefined || r < 0.8 ? 'long' : 'hang';
  // Dominion Road is known for its Chinese food: wherever one stands there is some within three doors or so.
  // o.anyShops: a street with no such trade of its own
  const beside = (o.shopNames ||= [], o.anyShops) || o.shopNames.some(q => chinese(q.kind, q.i) && Math.hypot(q.x - p[0], q.z - p[2]) < 16);
  const only = o.anyShops ? j => !ofDominion(kind, j) : beside ? undefined : j => chinese(kind, j);
  const shop = { kind, i: must ?? freshest(o, kind, kind === 'long' ? SETS.akl.long.length : OWN, i, p, only), x: p[0], z: p[2] };
  o.shopNames.push(shop);
  return shop;
}
/** notes that the sign just added belongs to this shop, which tools/check-signs.mjs asks about */
export const owns = (o, shop) => {
  o.boards.at(-1).shop = o.shopNames.indexOf(shop);
};
/** the shop nearest to p, or a new one where there is none */
export function shopAt(o, p, i, reach = REACH) {
  let best;
  for (const q of o.shopNames || []) {
    const d = Math.hypot(q.x - p[0], q.z - p[2]);
    if (d < reach) [best, reach] = [q, d];
  }
  return best || nameShop(o, p, i);
}
/** the shop's name on a sign of a hanging sign's shape, as an index into the 'hang' designs */
export const asHung = shop => (shop.kind === 'hang' ? shop.i : OWN + shop.i);

/** a round or tall sign that says what this shop sells, or undefined */
export function tradeSign(shop, kind, r) {
  const t = tradeOf('akl', shop.kind, shop.i);
  const fit = SETS.akl[kind].flatMap((d, i) => (t >= 0 && tradeOf('akl', kind, i) === t ? [i] : []));
  return fit[(r * fit.length) | 0];
}

/** What a shop has on the edge of its verandah, and if it hangs a sign. The edge is 'wide', wall to wall, or 'small', or 'plain'. */
export function signsFor(shop) {
  const r = hash(shop.x * 2.1, shop.z * 1.9 + 3);
  const edge = shop.wide && shop.kind === 'long' ? 'wide' : shop.kind === 'hang' ? (r < 0.5 ? 'small' : 'plain') : r < 0.86 ? 'wide' : r < 0.93 ? 'small' : 'plain';
  const h = hash(shop.x * 3.3 + 1, shop.z * 2.3);
  // places to eat want to be found after dark, when a hanging sign is what shows
  return { edge, hung: h < (edge === 'plain' ? 0.8 : isFood(shop.kind, shop.i) ? 0.48 : 0.26) };
}

/** the board on the edge of the verandah. at(u, v): a point u metres from the shop's middle and v above the verandah's ceiling; box: a flat
    board behind it, from its middle and foot. w: the shop's width */
export function edgeBoard(o, shop, { at, box, r, n, w }) {
  const { edge } = signsFor(shop);
  const c = k => hash(shop.x * 1.7 + k, shop.z * 2.9);
  const put = (kind, i, p, W, H) => {
    addSign(o, 'akl', kind, i, p, r, n, W, H, 0.05);
    owns(o, shop);
  };
  if (edge === 'small') {
    const W = Math.min(w * 0.5, 1.5 + c(1) * 0.8);
    put('hang', asHung(shop), at((c(2) - 0.5) * (w - W) * 0.7, 0.27), W, W / 2.78);
  }
  if (edge !== 'wide') return;
  // wall to wall for most; a board that stops short leaves the verandah's own paint showing
  const full = c(3) < 0.75;
  const W = full ? w - 0.05 : w * (0.62 + c(4) * 0.2);
  const H = full ? 0.64 + c(5) * 0.16 : Math.min(0.66, W / 7);
  const off = full ? 0 : (c(6) - 0.5) * (w - W) * 0.8;
  if (full) box(W, H + 0.03, boardColour('akl', 'long', shop.i));
  put('long', shop.i, at(off, H / 2 - 0.07), Math.min(W, H * 7.4), H);
}
/** the shop's name on a wall, at most w by h metres, its middle at p. Only for a shop with no board on its verandah: the same
    name twice, one above the other, looks like a mistake */
export function wallBoard(o, shop, p, r, n, w, h, d) {
  if (shop.corner || shop.onWall || signsFor(shop).edge !== 'plain') return;
  shop.onWall = true;
  if (shop.kind === 'long') addSign(o, 'akl', 'long', shop.i, p, r, n, w, h, d);
  else addSign(o, 'akl', 'hang', shop.i, p, r, n, Math.min(w, h * 2.78), Math.min(h, w / 2.78), d);
  owns(o, shop);
}
