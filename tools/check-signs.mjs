// Shop signs along Dominion Road: how close together two copies of one design stand, and whether one hanging sign hides another.
import { generate } from '../js/generate.js';
import { resolve, sample } from '../js/model.js';
import { SETS, lettersOf } from '../js/signs.js';
import { nameLetters } from '../js/wallname.js';
import { TRADES, roomOf, tradeOf } from '../js/shops.js';
import { hasLanterns } from '../js/places/auckland-lanterns.js';
import { nameOn } from '../js/places/auckland-shopnames.js';
import { signLight } from '../js/signlight.js';
import { CHALK, chalkFor } from '../js/chalk.js';

const APART = { long: 24, hang: 12 }; // metres between two copies of a design, at least
let bad = 0;
const fail = s => {
  bad++;
  console.log(s);
};
for (const version of ['before', 'after']) {
  const st = sample('dominion');
  st.active = version;
  const o = generate(resolve(st));
  const close = { long: 0, hang: 0 };
  const count = { long: 0, hang: 0 };
  let hidden = 0;
  for (const [n, a] of o.boards.entries()) {
    if (!(a.kind in APART)) continue;
    count[a.kind]++;
    for (const b of o.boards.slice(0, n)) {
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (a.kind === b.kind && a.i === b.i && a.shop !== b.shop && d < APART[a.kind]) close[a.kind]++;
      if (a.hung && b.hung && d < 2.5) hidden++;
    }
  }
  // every sign once glowed after dark, when in Auckland it is mostly the ones under the verandahs
  const under = o.boards.filter(b => b.hung),
    edge = o.boards.filter(b => b.place === 'akl' && b.kind === 'long');
  if (!under.length || under.some(b => !signLight(b))) fail(`${version}: a sign under a verandah is dark at night`);
  const glow = edge.filter(signLight).length / edge.length;
  if (glow < 0.04 || glow > 0.3) fail(`${version}: ${Math.round(glow * 100)}% of the boards along the verandahs glow at night`);
  // every sign on a shop once had a business name of its own, 572 of them on 275 fronts
  const names = new Map();
  for (const b of o.boards) {
    const name = nameOn(b.kind, b.i);
    if (b.shop === undefined) fail(`${version}: a ${b.kind} sign belongs to no shop`);
    else if (name && (names.get(b.shop) ?? name) !== name) fail(`${version}: a shop with two names, ${name} and ${names.get(b.shop)}`);
    else if (name) names.set(b.shop, name);
  }
  // and some had it twice, on the verandah and on the wall above
  const fronts = o.boards.filter(b => !b.hung && nameOn(b.kind, b.i));
  for (const [n, a] of fronts.entries())
    if (fronts.slice(0, n).some(b => b.shop === a.shop && b.nx * a.nx + b.nz * a.nz > 0.9)) fail(`${version}: a shop has its name twice on one front`);
  // a record shop had the next shop's laundry sign at its window, or so it looked: each room has to match its own shop's name
  const S = o.inst.shop;
  for (const q of o.shopNames)
    for (const [x, , z] of q.rooms || []) {
      const i = S.cell.findIndex((_, k) => Math.hypot(S.m[k * 16 + 12] - x, S.m[k * 16 + 14] - z) < 0.1);
      const sells = tradeOf('akl', q.kind, q.i);
      const inside = roomOf(S.cell[i]).t;
      if (sells >= 0 && inside !== sells && TRADES[inside][0] !== 'closed') fail(`${version}: ${SETS.akl[q.kind][q.i][1][0]} has the inside of another shop, ${TRADES[inside][0]}`);
    }
  // Dominion Road is known for its Chinese food
  const cn = o.shopNames.filter(q => /[\u4e00-\u9fff]/.test(SETS.akl[q.kind][q.i][1].join(''))).length / o.shopNames.length;
  if (cn < 0.38 || cn > 0.55) fail(`${version}: ${Math.round(cn * 100)}% of the names are Chinese, not about 45%`);
  const each = o.boards.length / o.shopNames.length;
  const wide = new Set(o.boards.filter(b => b.kind === 'long').map(b => b.shop)).size / o.shopNames.length;
  if (each < 1 || each > 1.7) fail(`${version}: ${each.toFixed(2)} signs to a shop`);
  if (wide < 0.5 || wide > 0.85) fail(`${version}: ${Math.round(wide * 100)}% of shops have a long board`);
  console.log(version, 'shops', o.shopNames.length, 'signs to a shop', each.toFixed(2));
  // lanterns once hung in front of a bicycle shop, across its sign
  const L = o.inst.lantern.m;
  let wrong = 0;
  for (let i = 12; i < L.length; i += 16) {
    const off = b => Math.hypot(b.x - L[i], b.z - L[i + 2]);
    const row = o.boards.filter(b => b.kind === 'long').sort((a, b) => off(a) - off(b));
    const own = row.slice(0, 2).some(b => off(b) < 3.5 && hasLanterns(b.i)); // the last in a row can be nearer the sign next door
    if (!own || o.boards.some(b => b.hung && off(b) < 0.9)) wrong++;
  }
  console.log(version, 'lanterns', L.length / 16, 'in the wrong place', wrong);
  if (wrong) fail(`${version}: ${wrong} lanterns outside a shop that is no Chinese restaurant, or across a hanging sign`);
  console.log(version, 'boards', count, 'copies too close', close, 'hidden', hidden);
  if (hidden) fail(`${version}: ${hidden} hanging signs right behind another`);
  for (const k in close) if (close[k] > count[k] * 0.04) fail(`${version}: ${close[k]} ${k} signs near a copy of themselves`);
}
for (const kind of ['long', 'hang'])
  SETS.akl[kind].forEach((s, i) => {
    if (tradeOf('akl', kind, i) < 0) fail(`no kind of shop in js/shops.js knows the sign "${s[1].join(' ')}"`);
  });
// a dairy that sells hot pies once had a bakery's window
SETS.akl.long.forEach((s, i) => {
  const words = s[1].join(' ');
  const trade = TRADES[tradeOf('akl', 'long', i)]?.[0];
  if (/\bdairy\b/i.test(words) && trade !== 'dairy') fail(`"${words}" has the inside of a ${trade}`);
});
// the font files hold only the letters that shop signs use
for (const font of ['slab', 'tight']) {
  const missing = [...nameLetters(font)].filter(c => !lettersOf(font).includes(c));
  if (missing.length) fail(`the names in js/wallname.js need letters the ${font} font lacks: ${missing.join(' ')}`);
}
// meter boxes were once fixed across the windows of corner shops
for (const name of ['dominion', 'first'])
  for (const version of ['before', 'after']) {
    const o = generate(resolve(name === 'first' ? sample() : sample(name), version));
    const S = o.inst.shop.m;
    const B = o.inst.box.m;
    let over = 0;
    for (let j = 0; j < B.length; j += 16) {
      const [w, h] = [Math.hypot(B[j], B[j + 2]), B[j + 5]];
      if (w < 0.3 || w > 0.45 || h < 0.4 || h > 0.6) continue;
      for (let i = 0; i < S.length; i += 16) {
        const [dx, dz] = [B[j + 12] - S[i + 12], B[j + 14] - S[i + 14]];
        const W = Math.hypot(S[i], S[i + 2]);
        const y = B[j + 13] - S[i + 13];
        if (y > 0.3 && y < 2 && Math.abs(dx * S[i] + dz * S[i + 2]) / W < W / 2 && Math.abs(dx * S[i + 2] - dz * S[i]) / W < 0.8) over++;
      }
    }
    if (over) fail(`${name} ${version}: ${over} meter boxes over shop windows`);
  }
// a chalk board with no shop near it once came out blank
for (const kind of ['', ...TRADES.map(t => t[0])]) if (!CHALK[chalkFor(kind, 0.99)]) fail(`nothing to chalk on a board beside "${kind || 'no shop'}"`);
process.exit(bad ? 1 : 0);
