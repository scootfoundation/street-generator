// Signs that a street is used: goods and boards outside shops, posters and stickers on poles and blank walls, and the pipes, cables and
// meter boxes that buildings collect. Decided by position alone, after the street is built. No renderer in here; the shapes are in wares.js.
import { CHALK, chalkFor } from './chalk.js';
import { cardsAt, dressDoors } from './doorway.js';
import { NAME_COUNT, namesAt } from './wallname.js';
import { chance } from './strewn.js';
import { lean, LEAN } from './offtrue.js';
import { kindOf } from './shops.js';
import { rod } from './lightrail.js';

const CARDS_AT = 608 + 352 * Math.ceil(CHALK.length / 4); // below the chalk boards, four to a row
/** the poster sheet: a square of SIDE pixels. [first x, first y, width, height, how many, how many in a row] */
export const BILLS = { side: 1024, tall: CARDS_AT + 128 + 128 * NAME_COUNT, poster: [0, 0, 170, 240, 12, 6], sticker: [0, 480, 128, 128, 8, 8], chalk: [0, 608, 256, 352, CHALK.length, 4], card: cardsAt(CARDS_AT), name: namesAt(CARDS_AT + 128) };
/** paste a bill: at = its middle, r = to the reader's right, n = out of the wall, w and h in metres, turn = how crooked, round = radius of the pole it is wrapped on */
export function paste(o, kind, i, at, r, n, w, h, { turn = 0, round = 0, up = [0, 1, 0], tone = 1 } = {}) {
  const [x0, y0, cw, ch, count, row] = BILLS[kind], S = BILLS.side, H = BILLS.tall; i = (i % count + count) % count; const u0 = (x0 + i % row * cw + 2) / S, v1 = 1 - (y0 + (i / row | 0) * ch + 2) / H, du = (cw - 4) / S, dv = (ch - 4) / H, c = Math.cos(turn), s = Math.sin(turn), k = round ? 5 : 1, m = o.m('bills'), q = m.p.length / 3;
  for (let j = 0; j <= k; j++) for (const y of [-.5, .5]) { const t = j / k - .5, a = round ? t * w / round : 0, X = round ? Math.sin(a) * round : t * w * c - y * h * s, Y = round ? y * h + t * w * s : t * w * s + y * h * c, Z = round ? (Math.cos(a) - 1) * round : 0, C = Math.cos(a), D = Math.sin(a); m.p.push(at[0] + r[0] * X + up[0] * Y + n[0] * Z, at[1] + r[1] * X + up[1] * Y + n[1] * Z, at[2] + r[2] * X + up[2] * Y + n[2] * Z); m.n.push(n[0] * C + r[0] * D, n[1] * C + r[1] * D, n[2] * C + r[2] * D); m.uv.push(u0 + (t + .5) * du, v1 - (.5 - y) * dv); m.c.push(tone, tone, tone) }
  for (let j = 0; j < k; j++) { const a = q + j * 2; m.i.push(a, a + 2, a + 3, a, a + 3, a + 1) }
}
/** turn a placed thing round on the spot, as people leave it */
const twist = (m, i, a) => { const c = Math.cos(a), s = Math.sin(a); for (let j = 0; j < 12; j += 4) { const x = m[i + j], z = m[i + j + 2]; m[i + j] = x * c + z * s; m[i + j + 2] = z * c - x * s } };
const GOODS = { market: ['goods_fruit', 'goods_flowers'], dairy: ['goods_flowers', 'goods_crates'], books: ['goods_books'], records: ['goods_books'], clothes: ['goods_rail'], hardware: ['goods_tools'], food: ['goods_crates'], bar: ['goods_crates'] }, BOARD = /^(cafe|food|dairy|bar|barber|books|market)$/, GREY = [.3, .31, .31], DARK = [.02, .02, .022];

export function inUse(o, R) {
  const { path, layout, cross, bl } = R, akl = R.where.nzKit, neat = R.ver === 'after', near = (k, x, z, r) => { const M = o.inst[k]?.m || []; for (let i = 0; i < M.length; i += 16) if (Math.hypot(M[i + 12] - x, M[i + 14] - z) < r) return true; return false }, FULL = Object.keys(o.inst).filter(k => /^(cafe|pot|board|bench|stoop|bin|planter|kiosk|treeguard|goods|hydrant|cabinet|mailbox)/.test(k));
  // what people put down is never quite straight, and parked cars are not either
  for (const [k, a] of [['board', .3], ['bin', .1], ['pot', .5], ['planter', .025], ['bench', .03], ['hybrid', .022], ['sedan', .022], ['suv', .022], ['van', .018], ['pickup', .022]]) { const m = o.inst[k]?.m || []; for (let i = 0; i < m.length; i += 16) twist(m, i, (chance(m[i + 12], m[i + 14], 81) - .5) * 2 * a) }
  // outside the shops
  const S = o.inst.shop, D = o.inst.shopdoor, doors = []; if (D) for (let i = 0; i < D.m.length; i += 16) doors.push([D.m[i + 12], D.m[i + 14]]);
  if (S) for (let i = 0; i < S.cell.length; i++) { const M = S.m.slice(i * 16, i * 16 + 16), w = Math.hypot(M[0], M[2]); if (w < 2.2) continue; const ux = M[0] / w, uz = M[2] / w, l = Math.hypot(M[8], M[10]) || 1, nx = M[8] / l, nz = M[10] / l, X = M[12], Z = M[14], trade = kindOf(S.cell[i]), back = akl ? .42 : .24, at = (a, d) => [X + ux * a + nx * (back + d), Z + uz * a + nz * (back + d)], c = k => chance(X * 1.9, Z * 1.1, k), q = path.nearest(X, Z), A = layout(q.s), F = (q.x < 0 ? A : A.slice().reverse()).find(l => l.t === 'foot'), wide = F ? F.x1 - F.x0 : 0;
    if (Math.abs(Math.abs(q.x) - bl) > 1.5 || q.s < -20 || q.s > R.L + 20 || cross.some(k => Math.abs(q.s - k.s) < k.hw + .5)) continue;
    if (trade === 'closed') { const n = 2 + c(1) * 4 | 0, k = c(2) * 12 | 0, a0 = (c(3) - .5) * (w - n * .46); for (let j = 0; j < n; j++) { const p = at(a0 + (j - (n - 1) / 2) * .44, .02 - back); paste(o, 'poster', c(4) < .6 ? k : k + j, [p[0], 1.42 + (chance(j, X, 82) - .5) * .05, p[1]], [ux, 0, uz], [nx, 0, nz], .42, .6, { turn: (chance(j, Z, 83) - .5) * .05 }) } continue }
    const door = doors.map(p => (p[0] - X) * ux + (p[1] - Z) * uz).filter(a => Math.abs(a) < w / 2 + .3)[0] ?? 0, side = door > 0 ? -1 : 1, free = (p, r) => !FULL.some(k => near(k, ...p, r)) && !(o.room || []).some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < r + .55), put = (k, a, d, turn, h = 1) => { const p = at(a, d), co = Math.cos(turn), si = Math.sin(turn); o.at(k, p[0], .15, p[1], nx * co + ux * si, nz * co + uz * si, h); if (!FULL.includes(k)) FULL.push(k); return p };
    const G = akl && trade === 'dairy' ? ['goods_cone', 'goods_flowers'] : GOODS[trade]; const each = trade === 'market' || G?.[0] === 'goods_cone'; if (G && wide > 2.9 && c(5) < (each ? .95 : trade === 'food' || trade === 'bar' ? .25 : .6)) { const room = w / 2 - .55, k = G[c(6) * G.length | 0], spot = [side * room * .75, side * room, side * room * .4, 0, -side * room * .9],
        many = each || trade === 'books' ? 2 : 1;
      let j = 0;
      for (const a of spot) if (j < many && Math.abs(a - door) > 1.3 && free(at(a, .36), 1)) put(each ? G[j] : k, a, .36, (c(7 + j++) - .5) * .07);
    }
    if (BOARD.test(trade) && wide > 2.7 && c(9) < .55) { const a = door + side * (.9 + c(10) * .5), d = .75 + c(11) * .35; if (free(at(a, d), .75) && !near('board', ...at(a, d), 3.5)) put('board', a, d, Math.PI / 2 + (c(12) - .5) * .7, .92) }
  }
  /** is this spot on a wall in front of a shop's glass? Corner shops have windows down the side street too */
  const shopfrontAt = (x, z) => {
    for (let i = 0; i < (S?.m.length || 0); i += 16) {
      const [ux, uz, dx, dz] = [S.m[i], S.m[i + 2], x - S.m[i + 12], z - S.m[i + 14]];
      const w = Math.hypot(ux, uz);
      if (Math.abs(dx * ux + dz * uz) / w < w / 2 + 0.2 && Math.abs(dx * uz - dz * ux) / w < 0.8) return true;
    }
    return false;
  };
  /** what sort of shop is nearest, if one is within 6 m */
  const nextTo = (x, z) => {
    let kind = '', best = 6;
    for (let i = 0; i < (S?.cell.length || 0); i++) {
      const d = Math.hypot(S.m[i * 16 + 12] - x, S.m[i * 16 + 14] - z);
      if (d < best && !/^(lobby|closed)$/.test(kindOf(S.cell[i]))) [best, kind] = [d, kindOf(S.cell[i])];
    }
    return kind;
  };
  // chalk on every sandwich board, both sides
  { const M = o.inst.board?.m || []; for (let i = 0; i < M.length; i += 16) { const g = (x, y, z, w = 1) => [0, 1, 2].map(j => M[i + j] * x + M[i + 4 + j] * y + M[i + 8 + j] * z + w * M[i + 12 + j]), k = chalkFor(nextTo(M[i + 12], M[i + 14]), chance(M[i + 12], M[i + 14], 84)); for (const s of [1, -1]) paste(o, 'chalk', k, g(0, .52, s * .205), g(s, 0, 0, 0), g(0, .2, s * .98, 0), .5, .8, { up: g(0, .98, -s * .2, 0) }) } }
  dressDoors(o, paste);
  // flowers hung where people will see them: on the lamps of a street that has been done up, and along the front of some verandahs
  if (neat && !R.geo) { const M = (o.inst.lamp || o.inst.lampnz)?.m || []; for (let i = 0; i < M.length; i += 16) { const q = path.nearest(M[i + 12], M[i + 14]), t = path.at(q.s), l = lean(M[i + 12], M[i + 14], LEAN[o.inst.lamp ? 'lamp' : 'lampnz']); for (const s of [-1, 1]) { const y = 3.35, x = M[i + 12] + l[0] * y + t.tx * s * .46, z = M[i + 14] + l[1] * y + t.tz * s * .46; o.at('basket', x, y, z, t.tx, t.tz, 1); rod(o, [x - t.tx * s * .46, y + .42, z - t.tz * s * .46], [x, y + .42, z], .025, DARK) } } }
  if (akl && S) for (let i = 0; i < S.cell.length; i++) { const M = S.m.slice(i * 16, i * 16 + 16), w = Math.hypot(M[0], M[2]), l = Math.hypot(M[8], M[10]) || 1; if (w < 2.2 || !/^(cafe|books|market|clothes|food|barber)$/.test(kindOf(S.cell[i])) || chance(M[12] * 1.9, M[14] * 1.1, 14) > .3 || Math.abs(Math.abs(path.nearest(M[12], M[14]).x) - bl) > 1.5) continue; for (const e of [-.36, .36]) o.at('basket', M[12] + M[0] * e + M[8] / l * 2.6, 2.58, M[14] + M[2] * e + M[10] / l * 2.6, M[8] / l, M[10] / l, .85) }
  // on poles, at the height people reach, mostly turned to those walking by
  for (const [k, r, amount] of [['lamp', .1, neat ? .08 : .22], ['signal', .104, neat ? .1 : .3], ['lampnz', .109, neat ? .08 : .22], ['signalnz', .087, neat ? .1 : .25], ['signalnz0', .087, neat ? .1 : .25], ['powerpole', .145, .5]]) { const M = o.inst[k]?.m || []; for (let i = 0; i < M.length; i += 16) { const x = M[i + 12], z = M[i + 14], c = j => chance(x, z, 90 + j); if (c(0) > amount || R.geo && (Math.abs(path.nearest(x, z).x) > bl || R.area.at(x, z) === 'suburb')) continue; const [lx, lz] = LEAN[k] ? lean(x, z, LEAN[k]) : [0, 0], n = 1 + c(1) * 2.4 | 0; let y = 1.72 + c(2) * .15;
    for (let j = 0; j < n; j++) { const a = c(3) * 6.283 + (chance(x + j, z, 91) - .5) * 1.7, big = k === 'powerpole' && chance(x, z + j, 92) < .5, st = chance(x, z + j, 93) < .15, w = st ? .07 + .05 * chance(j, x, 94) : big ? .297 : .21, h = st ? w : w * 1.414, nx = Math.sin(a), nz = Math.cos(a), R1 = r + .003 + j * .0008; y -= h / 2; paste(o, st ? 'sticker' : 'poster', chance(x + j, z, 95) * 24 | 0, [x + lx * y + nx * R1, y + .15, z + lz * y + nz * R1], [nz, 0, -nx], [nx, 0, nz], w, h, { round: R1, turn: (chance(j, z, 96) - .5) * .04 }); y -= h / 2 + .03 } } }
  for (const [k, z0, half, y0, y1] of [['cabinet', .222, .2, .35, 1.05], ['mailbox', .285, .1, .5, .8]]) { const M = o.inst[k]?.m || []; for (let i = 0; i < M.length; i += 16) { const x = M[i + 12], z = M[i + 14], n = neat ? 0 : chance(x, z, 97) * 1.5 | 0, g = (a, b, c, w = 1) => [0, 1, 2].map(j => M[i + j] * a + M[i + 4 + j] * b + M[i + 8 + j] * c + w * M[i + 12 + j]); for (let j = 0; j < n; j++) { const w = .07 + .07 * chance(x, j, 98); paste(o, 'sticker', chance(z, x + j, 99) * 8 | 0, g((chance(x + j, z, 100) - .5) * 2 * half, y0 + (y1 - y0) * chance(x, z + j, 101), z0 + j * .0006), g(1, 0, 0, 0), g(0, 0, 1, 0), w, w, { turn: (chance(j, x, 102) - .5) * .8 }) } } }
  { const M = o.inst.kiosk?.m || []; for (let i = 0; i < M.length; i += 16) for (const s of [1, -1]) { const g = (a, b, c, w = 1) => [0, 1, 2].map(j => M[i + j] * a + M[i + 4 + j] * b + M[i + 8 + j] * c + w * M[i + 12 + j]), k = [4, 9, 0, 3, 10][chance(M[i + 12], M[i + 14] + s, 103) * 5 | 0]; paste(o, 'poster', k, g(0, 1.93, s * .1405), g(s, 0, 0, 0), g(0, 0, s, 0), .7, .99) } } // the kiosk's screens
  // on the walls
  const L = (o.boxes || []).filter(b => { const q = path.nearest(b.x + b.ux * b.w / 2, b.z + b.uz * b.w / 2); return Math.abs(Math.abs(q.x) - bl) < 2 && q.s > -30 && q.s < R.L + 30 }), inside = (x, z) => L.some(b => { const a = (x - b.x) * b.ux + (z - b.z) * b.uz, e = (x - b.x) * b.uz - (z - b.z) * b.ux; return a > 0 && a < b.w && e > 0 && e < b.d });
  if (!R.geo) for (const b of L) { const X = b.x, Z = b.z, c = k => chance(X * 1.3, Z * 1.7, k), glass = b.c[0] === .16 && b.c[2] === .2, N = [-b.uz, b.ux], U = [b.ux, b.uz], I = [-N[0] + U[0] * (b.k || 0), -N[1] + U[1] * (b.k || 0)], front = (a, n) => [X + U[0] * a + N[0] * n, Z + U[1] * a + N[1] * n], tone = c(111) < .35 ? [.62, .61, .57] : c(111) < .6 ? GREY : b.c.map(v => Math.min(.8, v * 1.1));
    /** a pipe down a wall, with a collar at each joint and a shoe at the foot */
    const pipe = ([x, z], [nx, nz], y0, y1, d) => { rod(o, [x, y0, z], [x, y1, z], d, tone); for (let y = y1 - .1; y > y0; y -= 1.9) rod(o, [x, y - .05, z], [x, y + .05, z], d * 1.28, tone.map(v => v * .9)); if (y0 < .3) rod(o, [x, y0 + .12, z], [x + nx * .14, y0 + .02, z + nz * .14], d, tone) };
    if (!glass && b.h > 5) { const [cl, cr] = b.cut || [0, 0], in0 = akl ? .55 : .13, e = (c(112) < .5 && !cl) || cr ? cl + in0 : b.w - in0; if (c(113) < (akl ? .6 : .42)) { const p = front(e, .07), top = b.h - (akl ? 1.45 : 1.5); if (!akl) pipe(p, N, .15, top, .085); else if (top > 5) pipe(p, N, 3.72, top, .085); if (akl && top > 5) o.put('box', [U[0] * .26, 0, U[1] * .26, 0, 0, .2, 0, 0, N[0] * .18, 0, N[1] * .18, 0, ...(q => [q[0], top, q[1]])(front(e, 0)), 1], tone) } }
    for (const s of [-1, 1]) { if (b.cut?.[s < 0 ? 0 : 1]) continue; /* shopfronts turn that corner */ const A = s < 0 ? 0 : b.w, n = [U[0] * s, U[1] * s], wall = (t, off) => [X + U[0] * A + I[0] * t + n[0] * off, Z + U[1] * A + I[1] * t + n[1] * off], deep = b.d; if (glass || [1, 3, 6].some(t => inside(...wall(Math.min(t, deep - .5), .5)))) continue; if ([.5, 2, 3.5, 5, 6.5].some(t => t < deep && shopfrontAt(...wall(t, 0)))) continue; const r = [-I[0] * -s, 0, -I[1] * -s], nn = [n[0], 0, n[1]], rl = Math.hypot(r[0], r[2]); r[0] /= rl; r[2] /= rl; const C = k => chance(X * 1.3 + s, Z * 1.7, k), box = (t, y, w, h, d, col) => { const p = wall(t, 0); o.put('box', [r[0] * w, 0, r[2] * w, 0, 0, h, 0, 0, n[0] * d, 0, n[1] * d, 0, p[0], y, p[1], 1], col) };
      pipe(wall(.3 + C(120) * .2, .07), n, .15, b.h - .9, .09);
      const my = 1.25, mt = 1.5 + C(121) * 2.5; if (C(122) < .8) { const two = C(123) < .5; for (let j = 0; j <= (two ? 1 : 0); j++) { box(mt + j * .5, my + j * .08, .4, .58 - j * .14, .19, GREY.map(v => v * (1.25 - j * .3))); box(mt + j * .5, my + .3, .2, .16, .196, [.05, .055, .06]) } const p = wall(mt, .03); rod(o, [p[0], my + .5, p[1]], [p[0], 3.5, p[1]], .035, GREY); let a = [p[0], 3.5, p[1]]; for (let j = 1; j <= 6; j++) { const t = mt + (.2 - mt) * j / 6, q = wall(t, .035), e = [q[0], 3.5 - Math.sin(j / 6 * Math.PI * 2 % Math.PI) * .07, q[1]]; rod(o, a, e, .018, DARK); a = e } if (C(124) < .7) for (let j = 1; j <= 5; j++) { const q = wall(mt + (deep * .7 - mt) * j / 5, .035), e = [q[0], 3.5 - (j % 2 ? .12 : 0), q[1]]; rod(o, j > 1 ? a : [p[0], 3.5, p[1]], e, .018, DARK); a = e } }
      if (C(125) < .6) box(4.6 + C(126) * 2, 2.5, .36, .3, .05, [.42, .42, .4]);
      if (C(127) < .4 && deep > 5) { const n0 = 2 + C(128) * 3 | 0, t0 = mt + 1.3, k = C(129) * 12 | 0, same = C(130) < .5; for (let j = 0; j < n0 && t0 + j * .45 < deep - .3; j++) { const up = false, p = wall(t0 + j * .45, .012); for (const e of up ? [0, 1] : [0]) paste(o, 'poster', same ? k : k + j * 5 + e, [p[0], 1.5 + e * .63 + (chance(j, Z, 132) - .5) * .07, p[1]], r, nn, .42, .6, { turn: (chance(j + e, Z, 133) - .5) * .03, tone: .95 }) } } }
  }
}
