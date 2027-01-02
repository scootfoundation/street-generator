// The row of shops itself: five metre fronts of glass under one flat verandah, a plain parapet above or a flat or two over the shops,
// painted plaster or brick in quiet colours, and one board each on the verandah's edge. Where it stands is in locals.js. No renderer in here.
import { brick as bricks, seeded } from '../../matter.js';
import { SELLS, designs } from '../../retail/signs.js';
import { TRADES } from '../../shops.js';
import { addSign, boardColour } from '../../signs.js';
import { H, kit, pick } from '../auckland-kit.js';

const UNIT = 5.2; // metres of front for each shop
const GLASS = 2.5;
const EDGE = 3.0; // underside of the verandah
const BOARD = 0.1406; // height of a board as a share of its width
const WALL = H(['#e4dfd2', '#d9d5ca', '#cfd2cd', '#e0d6c3', '#c9c4b8', '#d3c8b6']);
const BRICK = H(['#8a5a47', '#7b5143', '#94705a']);
const METAL = H(['#8f9493', '#b4b6b2', '#5c6364']);
const FRAME = H(['#c9cbc8', '#3a3f42', '#9ea3a3']);
const PALE = [0.74, 0.73, 0.69];

/** the design for the next shop: one of those this place has seen least. The first of every row is a dairy or a superette */
function nameFor(o, r, first) {
  const all = first ? designs('dairy') : [...designs('local'), ...designs('small').filter(i => /bakery|barber|laundry|bar|food|pharmacy/.test(SELLS[i].trade))],
    seen = (o.storeNames ||= {}),
    least = Math.min(...all.map(i => seen[i] || 0)),
    i = pick(r, all.filter(k => (seen[k] || 0) === least));
  seen[i] = least + 1;
  return i;
}

/** O: the left end of the front, U along it, N out of it; w by d metres; fl: storeys; clear: open ground in front of it */
export function shopRow(o, { O, U, N, w, d, fl, clear }) {
  const K = kit(o, O, U, N, w, d),
    { F, R, L, B, P, quad, inst, box, reveal, slope } = K,
    r = seeded(...O),
    n = Math.max(1, Math.round(w / UNIT)),
    each = w / n,
    laid = r() < 0.4 && bricks({ r, tone: pick(r, BRICK), scan: 'brick_r', age: 'old' }),
    [mat, c] = laid ? [laid.m, laid.c] : ['plaster', pick(r, WALL)],
    metal = pick(r, METAL),
    frame = pick(r, FRAME),
    deep = Math.min(2.6, clear - 0.1),
    top = 3.95 + (fl - 1) * 2.9,
    high = top + (fl > 1 ? 0.35 : 0.75);
  o.boxes.push({ x: O[0], z: O[1], ux: U[0], uz: U[1], w, k: 0, d, h: high, c: c.map(v => v * 0.72 + 0.03) }); // for the bounced light
  for (let i = 0; i < n; i++) {
    const u = i * each,
      a = u + 0.2,
      b = u + each - 0.2,
      m = (a + b) / 2,
      design = nameFor(o, r, !i && n > 1),
      door = r() < 0.5 ? a + 0.6 : b - 0.6,
      y = 0.18;
    quad(mat, F, u, 0, a, EDGE, 0, c);
    quad(mat, F, b, 0, u + each, EDGE, 0, c);
    quad(mat, F, a, y + GLASS, b, EDGE, 0, c);
    reveal(mat, F, a, 0, b, y + GLASS, 0.3, c);
    inst('shop', F, m, y, -0.28, b - a, GLASS, 1, [1, 1, 1], i % 4);
    const t = TRADES.findIndex(q => q[0] === SELLS[design].trade),
      p = P(F, m, y, -0.28);
    if (t >= 0) (o.shopTrades ||= []).push([p[0], p[2], t]);
    box(F, m, 0, -0.28, b - a, 0.5, 0.1, c.map(v => v * 0.8)); // the low wall under the window
    for (let k = 0, parts = Math.round((b - a) / 1.5); k <= parts; k++) box(F, a + ((b - a) * k) / parts, y, -0.27, 0.05, GLASS, 0.07, frame);
    box(F, m, y + 2.05, -0.27, b - a, 0.05, 0.07, frame);
    inst('shopdoor', F, door, y, -0.17, 1, 1, 1, frame);
    if (deep > 0.6) {
      // the edge of the verandah is painted in each shop's own colour, with its board in the middle
      const own = boardColour('retail', 'long', design),
        W = Math.min(each - 0.3, 4.3);
      box(F, u + each / 2, EDGE, deep - 0.06, each - 0.02, W * BOARD + 0.06, 0.06, own);
      addSign(o, 'retail', 'long', design, P(F, u + each / 2, EDGE + W * BOARD * 0.5 + 0.03, deep + 0.03), [F.ux, 0, F.uz], [F.nx, 0, F.nz], W, W * BOARD, 0.02);
      box(F, u + each / 2, EDGE - 0.05, 1.3, 1.3, 0.05, 0.16, PALE); // a light under it
    }
    if (fl > 1) flat(K, { u, each, v: top - 2.9, mat, c, frame, o, r });
  }
  if (deep > 0.6) {
    const e = P(F, 0, EDGE + 0.55, deep),
      f = P(F, w, EDGE + 0.55, deep),
      g = P(F, w, EDGE + 0.62, 0),
      h = P(F, 0, EDGE + 0.62, 0),
      low = ([x, , z]) => [x, EDGE, z];
    o.quad('iron', e, f, g, h, [0, 1, 0], [0, 0, w, 0, w, deep, 0, deep], metal);
    o.quad('trim', low(h), low(g), low(f), low(e), [0, -1, 0], [0, 0, w, 0, w, deep, 0, deep], PALE);
    for (const u of [0.03, w - 0.03]) box(F, u, EDGE, 0, 0.06, 0.58, deep - 0.06, metal);
    for (let i = 0; i <= n; i++) box(F, Math.min(w - 0.12, Math.max(0.12, i * each)), 0.15, deep - 0.3, 0.09, EDGE - 0.15, 0.09, frame);
  }
  quad(mat, F, 0, EDGE, w, fl > 1 ? top - 2.9 : high, 0, c);
  if (fl > 1) quad(mat, F, 0, top, w, high, 0, c);
  box(F, w / 2, high, -0.2, w + 0.06, 0.07, 0.26, metal);
  // the roof falls to the back behind the parapet
  const back = top - 0.5;
  for (const [f, lean] of [[R, 1], [L, -1]]) {
    quad(mat, f, 0, 0, d, back, 0, c);
    const q = (u, v) => P(f, u, v),
      up = lean > 0 ? [high, back] : [back, high];
    o.quad(mat, q(0, back), q(d, back), q(d, up[1]), q(0, up[0]), [f.nx, 0, f.nz], [0, back, d, back, d, up[1], 0, up[0]], c);
  }
  quad(mat, B, 0, 0, w, back, 0, c);
  const y = high - 0.3;
  slope('iron', [[0, 0.2, y], [w, 0.2, y], [w, d, back + 0.02], [0, d, back + 0.02]], metal);
  for (let i = 0; i < n; i++) if (r() < 0.6) {
    const p = K.at((i + 0.3 + r() * 0.4) * each, d * 0.6);
    o.at('hvac', p[0], back + 0.12, p[1], F.nx, F.nz, 0.7, [0.66, 0.67, 0.66]);
  }
}

/** the front of a flat over one shop, from the height v up: one wide window and one narrow */
function flat({ F, quad, inst, reveal, box }, { u, each, v, mat, c, frame, r }) {
  const a = v + 1,
    b = a + 1.25,
    wide = Math.min(2.1, each * 0.45),
    at = [[u + each * 0.33, wide], [u + each * 0.8, 0.9]];
  quad(mat, F, u, v, u + each, a, 0, c);
  quad(mat, F, u, b, u + each, v + 2.9, 0, c);
  let x = u;
  for (const [m, w] of at) {
    quad(mat, F, x, a, m - w / 2, b, 0, c);
    x = m + w / 2;
    reveal(mat, F, m - w / 2, a, x, b, 0.12, c);
    inst('win2', F, m, a, -0.11, w, b - a, 1, frame);
    inst('glass', F, m, a, -0.09, w - 0.06, b - a - 0.06, 1, [1, 1, 1], (r() * 16) | 0);
    box(F, m, a - 0.06, 0, w + 0.1, 0.06, 0.05, frame);
  }
  quad(mat, F, x, a, u + each, b, 0, c);
}
