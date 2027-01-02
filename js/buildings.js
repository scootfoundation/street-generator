// New York building patterns. Each is a small set of rules (bay width, floor height, window, base, cornice, extras).
import { fitRoom } from './rooms.js';
import { kin } from './shops.js';
import { addSign, boardColour } from './signs.js';
import { EXT } from './model.js';
import { inventBlocks } from './around/record.js';
import { neighbourhood } from './around/around.js';
import { brick, under } from './matter.js';
const hex = h => { const n = parseInt(h.slice(1), 16), f = v => { v /= 255; return v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }; return [f(n >> 16), f(n >> 8 & 255), f(n & 255)] };
const H = a => a.map(hex), pickOf = (r, a) => a[Math.min(a.length - 1, r() * a.length | 0)];
const BRICK = H(['#9c5f4a', '#85503f', '#744438', '#a98468', '#a8957e', '#c9bda8', '#64453c', '#917463', '#8a8176', '#77706a']), LIGHT = H(['#e2dccd', '#d5cbb8', '#cdbfa6', '#dcd9d0']), PAINT = H(['#4d5158', '#d9d2c2', '#a3aeb0', '#c7b59b', '#a8503f', '#e2ddd0', '#474c4a', '#c4a566']), STONE = H(['#d9d1c0', '#cbbfa9', '#b9b0a0']), BROWN = H(['#7c5240', '#6c4638', '#8a5f4a', '#a0705a']);
const EURO = H(['#e2cfa8', '#d9bd92', '#e8dcc2', '#cfc2aa', '#dcae8a', '#d3cdc0', '#ece4d2', '#c8a98a', '#b9bfb6', '#d8c0b0']), TRIM = H(['#e9e4d8', '#3b3f3d', '#5a2f28', '#2f4a3f', '#cfc6b2']), DARK = hex('#23262a'), WHITE = [.86, .86, .84], BLACK = [.025, .027, .03], STEEL = [.42, .44, .46], TAR = [.34, .34, .35];
const COAT = H(['#4b4f57', '#565a60', '#3f4349', '#e4ddcd', '#d8cfba', '#ece8de', '#8d9a9c', '#b9a88c']);
const AWN = H(['#7d2a24', '#234a3a', '#22344f', '#2b2b2b', '#33302c', '#d8d2c4', '#8c4a30', '#3f4a4c']);

// kind: w = plot width, fh = floor height, g = ground floor height, bay = window spacing, win = window size
const K = {
  tenement: { w: [7.5, 9], fl: [5, 6], fh: 3.05, g: 3.9, bay: 1.95, win: [.95, 1.75], shop: .9, cols: BRICK, esc: .75, cor: 1, mat: 'brick' },
  corner: { w: [14, 20], fl: [6, 7], fh: 3.1, g: 4, bay: 2.5, win: [1.1, 1.8], shop: 1, cols: [...BRICK, ...PAINT.slice(0, 2)], esc: .8, cor: 1, mat: 'brick' },
  brown: { w: [5.8, 6.6], fl: [3, 4], fh: 3.35, g: 3.5, bay: 2, win: [1.02, 2], shop: 0, cols: BROWN, cor: 1, mat: 'plaster', stoop: 1 },
  loft: { w: [8.5, 15], fl: [5, 7], fh: 4, g: 4.8, bay: 2.1, win: [1.5, 2.7], shop: 1, cols: PAINT, cor: 1.3, mat: 'brick_painted', esc: .35, pil: 1 },
  apart: { w: [20, 30], fl: [9, 15], fh: 3.1, g: 4.3, bay: 2.75, win: [1.25, 1.75], shop: .6, cols: [...BRICK, ...LIGHT], cor: 1.2, mat: 'brick', base: 2, tower: .8 },
  post: { w: [22, 30], fl: [12, 19], fh: 2.9, g: 4, bay: 3.6, win: [2.3, 1.5], shop: .7, cols: [...LIGHT, BRICK[1], BRICK[7]], mat: 'brick', balc: .5, tower: .3 },
  euro: { w: [12, 20], fl: [4, 6], fh: 3.35, g: 4.3, bay: 2.35, win: [1.15, 2.1], shop: .85, cols: EURO, cor: .9, mat: 'plaster', ac: .03 },
  terrace: { w: [5.5, 8], fl: [3, 4], fh: 3.05, g: 3.7, bay: 2.2, win: [1.05, 1.75], shop: .7, cols: BRICK, cor: .45, mat: 'brick', ac: 0 },
  asia: { w: [7, 13], fl: [3, 8], fh: 3.1, g: 3.5, bay: 2.9, win: [1.7, 1.5], shop: .9, cols: LIGHT, mat: 'plaster', balc: .4, ac: .16 },
  modern: { w: [18, 27], fl: [9, 20], fh: 3.4, g: 5, glass: 1, shop: 1, cols: H(['#2c3338', '#585d60', '#c9c9c4', '#8a6f55']), mat: 'metal' },
};
const MIX = {
  avenue: [['tenement', .46], ['corner', .12], ['apart', .2], ['post', .1], ['modern', .12]], walkup: [['tenement', .7], ['corner', .2], ['loft', .1]], brown: [['brown', 1]],
  euro: [['euro', 1]], terrace: [['terrace', .85], ['loft', .15]], asia: [['asia', .9], ['modern', .1]],
  loft: [['loft', .85], ['tenement', .15]], apart: [['apart', .75], ['post', .25]], tower: [['modern', .6], ['post', .25], ['apart', .15]],
};
building.kinds = Object.keys(K); // each has a label in js/suits/buildings.js
building.pick = (cfg, r, corner) => {
  const m = MIX[cfg.mix] || MIX.avenue; let x = r(), k = m.at(-1)[0]; for (const [n, p] of m) { if ((x -= p) < 0) { k = n; break } } if (corner && k === 'tenement') k = 'corner';
  const q = K[k], f = q.fl[0] + Math.round(r() * (q.fl[1] - q.fl[0])); return { k, w: q.w[0] + r() * (q.w[1] - q.w[0]), fl: Math.max(cfg.min, Math.min(cfg.max, f)), shop: r() < q.shop };
};

export function building(o, { O, U, N, w, d, q, rnd, openL, openR, far, faces, roof: lid, on }) {
  // on: the height it starts at, for storeys added above shops that are drawn elsewhere
  const k = q.set ? { ...K[q.k], ...q.set } : K[q.k], Y = .15, face = (ox, oz, ux, uz, nx, nz) => ({ ox, oz, ux, uz, nx, nz });
  const at = (a, b) => [O[0] + U[0] * a - N[0] * b, O[1] + U[1] * a - N[1] * b];
  const F = face(O[0], O[1], U[0], U[1], N[0], N[1]), pr = at(w, 0), R = face(pr[0], pr[1], -N[0], -N[1], U[0], U[1]), pl = at(0, d), Lf = face(pl[0], pl[1], N[0], N[1], -U[0], -U[1]), pb = at(w, d), Bk = face(pb[0], pb[1], -U[0], -U[1], -N[0], -N[1]);
  const P = (f, u, v, n = 0) => [f.ox + f.ux * u + f.nx * n, v, f.oz + f.uz * u + f.nz * n];
  const coat = q.set ? q.set.paint : k.mat === 'brick' && rnd() < (q.k === 'corner' ? .6 : .36), scan = !coat && k.mat === 'brick' && pickOf(rnd, q.set ? ['brick_even', 'brick_soft'] : ['brick', 'brick_r', 'brick_w']); // some brick is painted
  const sh = (.86 + rnd() * .24) * 1, c0 = coat && !q.set ? COAT[q.k === 'corner' ? [0, 3, 1, 4][rnd() * 4 | 0] : rnd() * 8 | 0] : pickOf(rnd, k.cols), B = brick({ tone: c0, scan: scan || 'brick', paint: coat && c0, light: sh, age: q.set ? 'fresh' : 'worn' }), km = coat || scan ? B.m : k.mat, col = B.c, trim = coat || !/^(brick|metal)$/.test(k.mat) ? col.map(v => v < .2 ? v * .8 : Math.min(1, v * 1.08 + .02)) : pickOf(rnd, rnd() < .6 ? STONE : TRIM), frame = rnd() < (coat ? .97 : .7) ? WHITE : rnd() < .6 ? DARK : pickOf(rnd, TRIM), uo = rnd() * 20;
  const quad = (m, f, u0, v0, u1, v1, n = 0, c = col) => { if (u1 - u0 > .005 && v1 - v0 > .005) o.quad(m, P(f, u0, v0, n), P(f, u1, v0, n), P(f, u1, v1, n), P(f, u0, v1, n), [f.nx, 0, f.nz], [u0 + uo, v0, u1 + uo, v0, u1 + uo, v1, u0 + uo, v1], c) };
  const inst = (k, f, u, v, n, su = 1, sv = 1, sn = 1, c, cell) => { const p = P(f, u, v, n); o.put(k, [f.ux * su, 0, f.uz * su, 0, 0, sv, 0, 0, f.nx * sn, 0, f.nz * sn, 0, p[0], p[1], p[2], 1], c, cell) };
  const box = (f, u, v, n, su, sv, sn, c) => inst('box', f, u, v, n, su, sv, sn, c); // u centre, v bottom, n back
  const reveal = (m, f, u0, v0, u1, v1, dp, c) => {
    const n = [f.nx, 0, f.nz], a = (u, v, z) => P(f, u, v, z), cc = c.map(v => v * .9);
    o.quad(m, a(u0, v0, 0), a(u1, v0, 0), a(u1, v0, -dp), a(u0, v0, -dp), [0, 1, 0], [0, 0, u1 - u0, 0, u1 - u0, dp, 0, dp], cc); o.quad(m, a(u0, v1, -dp), a(u1, v1, -dp), a(u1, v1, 0), a(u0, v1, 0), [0, -1, 0], [0, 0, u1 - u0, 0, u1 - u0, dp, 0, dp], cc);
    o.quad(m, a(u0, v0, 0), a(u0, v0, -dp), a(u0, v1, -dp), a(u0, v1, 0), [f.ux, 0, f.uz], [0, v0, dp, v0, dp, v1, 0, v1], cc); o.quad(m, a(u1, v0, -dp), a(u1, v0, 0), a(u1, v1, 0), a(u1, v1, -dp), [-f.ux, 0, -f.uz], [0, v0, dp, v0, dp, v1, 0, v1], cc);
  };
  o.boxes.push({ x: O[0], z: O[1], ux: U[0], uz: U[1], w, d, h: (on ?? Y + k.g) + (q.fl - 1) * k.fh + .9, c: k.glass ? [.16, .18, .2] : col.map(v => v * .72 + .03) });
  const H0 = on ?? Y + k.g, top = H0 + q.fl * k.fh - k.fh, roof = top + .0, par = roof + (k.glass ? 1.1 : .95);

  function windows(f, W, v0, fl, opt = {}) { // a wall with a regular grid of recessed windows
    const n = Math.max(1, Math.round((W - .5) / k.bay)), bw = W / n, [ww, wh] = k.win, sill = Math.max(.35, (k.fh - wh) * .52), dp = .2;
    let v = v0; for (let i = 0; i < fl; i++) {
      const m = opt.base && i < opt.base ? 'stone' : km, c = m === 'stone' ? opt.sc : col, a = v + sill, b = a + wh; far || opt.plain ? quad(m, f, 0, v, W, a, 0, c) : under((a, b, d, e, q) => quad(m, f, a, b, d, e, 0, q), 0, v, W, a, Array.from({ length: n }, (_, j) => [(j + .5) * bw - ww / 2 - .12, (j + .5) * bw + ww / 2 + .12]), c); quad(m, f, 0, b, W, v + k.fh, 0, c); let u = 0;
      for (let j = 0; j < n; j++) {
        const uc = (j + .5) * bw, u0 = uc - ww / 2, u1 = uc + ww / 2; quad(m, f, u, a, u0, b, 0, c); u = u1; reveal(m, f, u0, a, u1, b, dp, c);
        inst(ww > 2 ? 'win2' : 'win', f, uc, a, -dp + .01, ww, wh, 1, frame); inst('glass', f, uc, a, -dp + .035, ww - .08, wh - .08, 1, [1, 1, 1], rnd() * 16 | 0);
        if (!opt.plain) { box(f, uc, a - .11, 0, ww + .24, .11, .1, trim); if (k.win[0] < 1.4) { const st = k.pil || q.k === 'brown' ? 1 : H1(3, 7); if (st > .62) inst('hood', f, uc, b, 0, ww, 1, 1, trim); else if (st > .2) inst('lintel', f, uc, b, 0, ww, 1, 1, trim); else box(f, uc, b, 0, ww + .3, .24, .06, trim) } }
        if (!k.glass && i && rnd() < (opt.ac ?? k.ac ?? .13)) inst('ac', f, uc, a + .01, -.05, 1, 1, 1, WHITE);
      }
      quad(m, f, u, a, W, b, 0, c); v += k.fh;
    } return n;
  }
  const blank = (f, W, v0, v1) => { // side walls: glass for modern blocks, else brick with the odd small window
    if (q.k === 'modern') { const a = P(f, 0, v0), c = P(f, W, v1), U = Math.round(W / 3), V = Math.round((v1 - v0) / 3.2); return o.quad('far2', a, [c[0], v0, c[2]], c, [a[0], v1, a[2]], [f.nx, 0, f.nz], [0, 0, U, 0, U, V, 0, V], col.map(v => .35 + v * .6)) }
    const c = col.map((v, i) => v * .9 + .02); quad(km, f, 0, v0, W, v1, 0, c); if (far || W < 8) return;
    for (let i = 3; i < q.fl - 1; i++) for (const u of [.2, .42, .7, .86]) if (H1(i, u * 50) > .55) { const v = H0 + i * k.fh + .9; inst('win', f, W * u, v, .02, .85, 1.35, 1, frame); inst('glass', f, W * u, v, .03, .78, 1.28, 1, [1, 1, 1], rnd() * 16 | 0); box(f, W * u, v - .1, 0, 1.05, .1, .09, trim) }
  }, hs = rnd() * 99, H1 = (a, b) => { const x = Math.sin(a * 12.9 + b * 7.23 + hs) * 4375.5; return x - Math.floor(x) };
  function curtain(f, W, v0, fl) { // glazed wall
    const n = Math.max(2, Math.round(W / 1.5)), bw = W / n; for (let i = 0; i < fl; i++) { const v = v0 + i * k.fh; quad('metal', f, 0, v, W, v + .62, 0, col); for (let j = 0; j < n; j++) inst('glass', f, (j + .5) * bw, v + .62, -.06, bw, k.fh - .62, 1, [.75, .88, .95], rnd() < .75 ? 1 + (rnd() * 3 | 0) : rnd() * 16 | 0); box(f, W / 2, v + .56, 0, W, .08, .1, col) }
    for (let j = 0; j <= n; j++) box(f, Math.min(W - .04, Math.max(.04, j * bw)), v0, -.05, .07, fl * k.fh, j % 3 ? .11 : .2, col);
  }
  function shop(f, W, from = 0) { // glazed ground floor split into units
    const c = k.pil || q.k === 'corner' || k.glass ? trim : pickOf(rnd, TRIM), n = Math.max(1, Math.round(W / (k.glass ? 7 : 6))), uw = W / n, gh = k.g - 1.15;
    quad('stone', f, 0, Y + gh + .05, W, H0, 0, c);
    for (let i = 0; i < n; i++) {
      const a = i * uw, u0 = a + .28, u1 = a + uw - .28, door = rnd() < .5 ? u0 + .7 : u1 - .7, sg = pickOf(rnd, AWN), cell = rnd() * 16 | 0;
      quad('stone', f, a, Y, u0, Y + gh + .05, 0, c); quad('stone', f, u1, Y, a + uw, Y + gh + .05, 0, c); reveal('stone', f, u0, Y, u1, Y + gh + .05, .4, c);
      const fit = fitRoom(faces, f, u0, u1);
      if (fit) (o.rooms ||= []).push(fit);
      inst('shop', f, (u0 + u1) / 2, Y + .02, -.38, u1 - u0, gh, 1, [1, 1, 1], rnd() * 4 | 0); box(f, (u0 + u1) / 2, Y, -.36, u1 - u0, .42, .1, DARK); box(f, (u0 + u1) / 2, Y + gh - .5, -.36, u1 - u0, .07, .09, DARK);
      for (let x = u0; x <= u1 + .01; x += (u1 - u0) / Math.max(2, Math.round((u1 - u0) / 1.5))) box(f, x, Y, -.36, .06, gh, .09, DARK);
      inst('shopdoor', f, door, Y, -.3, 1, 1, 1, rnd() < .5 ? DARK : sg);
      { const R3 = [f.ux, 0, f.uz], N3 = [f.nx, 0, f.nz], back = [-f.nx, 0, -f.nz], mid = (u0 + u1) / 2, H = .6 + rnd() * .2, W1 = Math.min(u1 - u0 - .1, H * (6.7 + rnd() * .7)), z = rnd(), full = rnd() < .4; if (full) box(f, mid, Y + gh + .12, .01, u1 - u0, .86, .06, boardColour('ny', 'long', cell)); addSign(o, 'ny', 'long', cell, P(f, mid, Y + gh + .55, full ? .1 : .09), R3, N3, W1, H, full ? .03 : .08);
        const u = door < mid ? u1 + .1 : u0 - .1, v = Y + gh + .45, edge = (w, h, kind, n) => { const c = P(f, u, v, .16 + w / 2); addSign(o, 'ny', kind, n, [c[0] + f.ux * .035, c[1], c[2] + f.uz * .035], back, R3, w, h, .07, true); box(f, u, v + h / 2, .02, .03, .03, w + .2, DARK) }; const front = P(f, mid, 0, .1); if (z < .22) edge(1.15, .415, 'hang', kin(o, 'ny', 'hang', rnd() * 20 | 0, front)); else if (z < .36) edge(.68, .68, 'round', kin(o, 'ny', 'round', rnd() * 10 | 0, front));
        if (q.fl > 2 && rnd() < .14 && !k.glass) { const h = 1.9 + rnd() * .8, w = h * .37, c = P(f, u, H0 + .4 + h / 2, .14 + w / 2); addSign(o, 'ny', 'tall', rnd() * 16 | 0, [c[0] + f.ux * .07, c[1], c[2] + f.uz * .07], back, R3, w, h, .14, true); for (const e of [.15, .85]) box(f, u, H0 + .4 + h * e, 0, .05, .05, .16, DARK) } }
      if (rnd() < .5) inst('awning', f, (u0 + u1) / 2, Y + gh - .62, .02, u1 - u0 - .1, 1, 1, sg);
      else if (rnd() < .4) { const c = P(f, (u0 + u1) / 2 + uw * .3, Y + gh + .5, .5); addSign(o, 'ny', 'round', kin(o, 'ny', 'round', cell * 3 + 1, c), c, [-f.nx, 0, -f.nz], [f.ux, 0, f.uz], .7, .7, .07, true); box(f, (u0 + u1) / 2 + uw * .3, Y + gh + .88, .02, .03, .03, .86, DARK) }
    }
  }
  function lobby(f, W) { // apartment entrance with flanking windows
    quad('stone', f, 0, H0 - .6, W, H0, 0, trim); const n = Math.max(1, Math.round(W / 3)), bw = W / n, e = n >> 1; let u = 0;
    for (let i = 0; i < n; i++) { const uc = (i + .5) * bw, dw = i === e ? 1.9 : 1.5, v = i === e ? Y : Y + .9; quad('stone', f, u, Y, uc - dw / 2, H0 - .6, 0, trim); quad('stone', f, uc - dw / 2, Y, uc + dw / 2, v, 0, trim); reveal('stone', f, uc - dw / 2, v, uc + dw / 2, H0 - .6, .25, trim); if (i === e) { inst('shop', f, uc, Y, -.24, dw, H0 - .6 - Y, 1, [1, 1, 1], 1); inst('door', f, uc, Y, -.2, 1.4, 1.05, 1, DARK); if (W > 12) inst('awning', f, uc, Y + 2.5, .02, 2.6, 1, 1.9, pickOf(rnd, AWN)) } else { inst('win', f, uc, v, -.24, dw, H0 - .6 - v, 1, DARK); inst('glass', f, uc, v, -.22, dw - .1, H0 - .6 - v - .1, 1, [1, 1, 1], rnd() * 16 | 0) } u = uc + dw / 2 } quad('stone', f, u, Y, W, H0 - .6, 0, trim);
  }
  function cornice(f, W, s, c = trim) { const v = roof; box(f, W / 2, v - .5 * s, 0, W, .16, .12, c); box(f, W / 2, v + .1, 0, W + .1, .55 * s, .18 * s, c); box(f, W / 2, v + .1 + .55 * s, 0, W + .5 * s, .16, .62 * s, c); box(f, W / 2, v + .26 + .55 * s, 0, W + .6 * s, .12, .74 * s, c); if (!far || W < 12) for (let u = .35; u < W - .1; u += .62) inst('corbel', f, u, v + .12, .12 * s, 1, .55 * s, .46 * s, c) }
  function escape(f, W, n) { // fire escape across two bays
    const bw = W / n, j = Math.max(0, Math.floor((n - 2) / 2)), uc = (j + 1) * bw, pw = Math.min(W - .6, bw + k.win[0] + 1.5); for (let i = 0; i < q.fl - 1; i++) { const v = H0 + i * k.fh + .28; inst('escplat', f, uc, v, .02, pw / 3.4, 1, 1, BLACK); if (rnd() < .22) for (const e of [-.34, -.16]) { const p = P(f, uc + e * pw, v + .3, .84), z = .8 + rnd() * .3; inst('planterbox', f, uc + e * pw, v + .05, .84, 1, 1, 1, [1, 1, 1]); o.at(e < -.2 ? 'plant_trail' : 'plant_fern', p[0], p[1], p[2], f.nx, f.nz, [z, z * 1.1, z], [1, 1, 1]) } if (i < q.fl - 2) inst('escstair', f, uc, v, .5, (i % 2 ? -1 : 1) * pw / 3.4, k.fh / 3, 1, BLACK); else inst('escladder', f, uc + pw * .36, v, .12, 1, (roof - v + 1.3) / 4, 1, BLACK) } inst('escladder', f, uc - pw * .3, on != null ? on + .1 : Y + 2.4, .75, 1, on != null ? .6 : (k.g - 2.1) / 4, 1, BLACK);
  }
  const fl = q.fl - 1, base = k.base ? Math.min(k.base, fl) : 0, opt = { base, sc: trim };
  const street = faces ? faces.filter(f => f.street && f.W > 3.2).map(f => [f, f.W, f.main]) : [[F, w, 1]]; if (openR) street.push([R, d, 0]); if (openL) street.push([Lf, d, 0]);
  for (const [f, W, main] of street) {
    if (k.glass) { if (on == null) shop(f, W); curtain(f, W, H0, fl) } else {
      if (on != null); else if (q.shop) shop(f, W); else if (q.k === 'brown') { const sv = k.g; windows(f, W, Y + .0, 1, { ...opt, ac: 0 }); quad(km, f, 0, Y + k.fh, W, H0, 0, col) } else lobby(f, W);
      const n = windows(f, W, H0, fl, opt); if (k.cor) cornice(f, W, k.cor); else box(f, W / 2, par - .08, -.3, W, .12, .36, trim);
      box(f, W / 2, H0 - .12, 0, W, .22, .16, trim); if (base) box(f, W / 2, H0 + base * k.fh - .1, 0, W, .24, .2, trim); if (k.base && fl > 7) box(f, W / 2, H0 + (fl - 2) * k.fh - .1, 0, W, .2, .14, trim);
      if (k.pil) for (let i = 0; i <= n; i++) box(f, Math.min(W - .17, Math.max(.17, i * W / n)), on ?? Y, 0, .3, roof - (on ?? Y), .14, trim);
      if (k.esc && fl > 1 && rnd() < k.esc) escape(f, W, n); if (k.balc && rnd() < k.balc) for (let i = 1; i < fl; i++) for (const u of [W * .25, W * .75]) inst('balcony', f, u, H0 + i * k.fh + .02, 0, 1, 1, 1, col);
      if (q.k === 'brown' && main) inst('stoop', f, W * .72, Y, 0, 1, 1, 1, col.map(v => v * 1.05));
    }
    if (!k.cor) quad(k.glass ? 'metal' : km, f, 0, roof, W, par, 0, col); else quad(km, f, 0, roof, W, par, -.01, col);
  }
  if (faces) { for (const f of faces) if (!(f.street && f.W > 3.2)) {
    const i0 = f.party && !f.seam && f.from != null && f.W > 4 && !k.glass ? Math.max(0, Math.ceil((f.from - H0) / k.fh)) : fl;
    if (i0 < fl) {
      // a side wall that rises above the building next door: windows from there up
      const was = rnd;
      let n = 0;
      rnd = () => H1(++n, 5);
      quad(km, f, 0, 0, f.W, H0 + i0 * k.fh, 0, col);
      windows(f, f.W, H0 + i0 * k.fh, fl - i0, { plain: 1 });
      quad(km, f, 0, roof, f.W, par, 0, col);
      rnd = was;
    } else if (f.party || f.W < (k.win?.[0] || 1.5) + .7 || k.glass && f.W < 3) quad(k.glass ? 'metal' : km, f, 0, 0, f.W, f.seam ? roof : par, 0, f.party ? col.map(v => v * .9 + .02) : col); else { quad(k.glass ? 'metal' : km, f, 0, 0, f.W, H0, 0, col); k.glass ? curtain(f, f.W, H0, fl) : windows(f, f.W, H0, fl, { plain: 1 }); quad(k.glass ? 'metal' : km, f, 0, roof, f.W, par, 0, col) } } lid(roof, 'roof', pickOf(rnd, [TAR, TAR, [.62, .62, .6]])); for (const f of faces) { const a = (u, v) => P(f, u, v, -.28), cc = col.map(v => v * .8); if (f.W > .6 && !f.seam) { o.quad(km, a(f.W, roof), a(0, roof), a(0, par), a(f.W, par), [-f.nx, 0, -f.nz], [0, 0, f.W, 0, f.W, .9, 0, .9], cc); box(f, f.W / 2, par - .02, -.3, f.W, .07, .34, trim) } } return }
  if (!openR) blank(R, d, 0, par); if (!openL) blank(Lf, d, 0, par);
  if (far) blank(Bk, w, 0, par); else { quad(km === 'metal' ? 'metal' : km, Bk, 0, 0, w, H0, 0, col); k.glass ? curtain(Bk, w, H0, fl) : windows(Bk, w, H0, fl, { plain: 1, ac: .1 }); quad(km, Bk, 0, roof, w, par, 0, col) }
  // roof
  const c4 = [at(0, 0), at(w, 0), at(w, d), at(0, d)].map(p => [p[0], roof, p[1]]), rc = pickOf(rnd, [TAR, TAR, [.62, .62, .6]]); o.quad('roof', c4[0], c4[1], c4[2], c4[3], [0, 1, 0], [0, 0, w, 0, w, d, 0, d], rc);
  for (const [f, W] of [[F, w], [R, d], [Lf, d], [Bk, w]]) { const a = (u, v) => P(f, u, v, -.28), cc = col.map(v => v * .8); o.quad(km, a(W, roof), a(0, roof), a(0, par), a(W, par), [-f.nx, 0, -f.nz], [0, 0, W, 0, W, .9, 0, .9], cc); box(f, W / 2, par - .02, -.3, W, .07, .34, trim) }
  box(F, w * (.3 + rnd() * .4), roof, -d * .55, Math.min(3, w * .4), 2.5, 3.2, col.map(v => v * .9));
  for (let i = 0; i < 1 + w / 7; i++) inst('hvac', F, 1.6 + rnd() * (w - 3.2), roof, -2.5 - rnd() * (d - 5), 1, 1, 1, [.7, .71, .72]);
  if (k.tower && rnd() < k.tower) inst('tank', F, w * (.25 + rnd() * .5), roof, -d * (.3 + rnd() * .3), 1, 1, 1, [1, 1, 1]);
}

/** Simple distant blocks so the street sits in a city. */
export function backdrop(o, R, r) {
  const { path, L, bl } = R, tow = (s, x, w, d, h) => { const p = path.pos(s, x), f = path.at(s), U = [f.tx, f.tz], N = [-f.tz, f.tx]; o.seat({ O: [p[0] - U[0] * w / 2 + N[0] * d / 2, p[1] - U[1] * w / 2 + N[1] * d / 2], U, N, w, d }, () => tower(s, x, w, d, h), true) }, tower = (s, x, w, d, h) => {
    const p = path.pos(s, x), f = path.at(s), U = [f.tx, f.tz], V = [-f.tz, f.tx], c = pickOf(r, [...BRICK, ...LIGHT, ...LIGHT, ...H(['#8b98a3', '#a9b3b8', '#6f7f8c'])]).map(v => v * .9), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [p[0] + U[0] * a * w / 2 + V[0] * b * d / 2, p[1] + U[1] * a * w / 2 + V[1] * b * d / 2]);
    const fk = h > 55 && r() < .45 ? 'far2' : r() < .5 ? 'far' : 'far1';
    o.boxes.push({ x: C[3][0], z: C[3][1], ux: U[0], uz: U[1], w, d, h, c: c.map(v => v * .7) });
    for (let i = 0; i < 4; i++) { const a = C[i], b = C[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l], ou = Math.round(r() * 5); let A = a, B = b; const mx = (a[0] + b[0]) / 2 - p[0], mz = (a[1] + b[1]) / 2 - p[1]; if (n[0] * mx + n[2] * mz < 0) { n[0] *= -1; n[2] *= -1; A = b; B = a } const q = Math.round(l / 3), t = Math.round(h / 3.2); o.quad(fk, [A[0], 0, A[1]], [B[0], 0, B[1]], [B[0], h, B[1]], [A[0], h, A[1]], n, [ou, 0, ou + q, 0, ou + q, t, ou, t], c) }
    const T = C.map(q => [q[0], h, q[1]]); o.quad('roof', T[0], T[1], T[2], T[3], [0, 1, 0], [0, 0, w, 0, w, d, 0, d], TAR);
  };
  for (const side of [-1, 1]) for (let s = -EXT - 40; s < L + EXT + 40; s += 30) {
    const cr = R.cross.some(c => Math.abs(s - c.s) < c.hw + 17); if (!cr) tow(s, side * (bl + 46 + r() * 8), 22 + r() * 6, 22, 14 + r() ** 2 * 45);
    tow(s + 8, side * (bl + 128 + r() * 20), 24, 26, 25 + r() ** 2 * 120); if (r() < .6) tow(s, side * (bl + 200 + r() * 40), 30, 30, 50 + r() ** 2 * 170);
  }
  for (const [s, d] of [[-EXT, -1], [L + EXT, 1]]) for (let i = 0; i < 16; i++) { const x = (i - 7.5) * 26; if (Math.abs(x) > bl) tow(s + d * (18 + r() * 20), x, 26, 24, 30 + r() ** 1.5 * 120); if (i % 2) tow(s + d * (140 + r() * 60), x * 1.5, 32, 32, 60 + r() * 150) }
  const box = (x, z, r) => o.boxes.some(b => { const p = x - b.x, q = z - b.z, u = p * b.ux + q * b.uz, v = p * b.uz - q * b.ux; return u > -r && u < b.w + r && v > -r && v < b.d + r });
  neighbourhood(o, R, inventBlocks(R, 'us', r, (x, z) => box(x, z, 5)), (x, z, size) => {
    const q = path.nearest(x, z), X = Math.abs(q.x); if (q.s < -R.ext[0] || q.s > L + R.ext[1] || X > bl + 97) return false;
    return X < bl + (size ? 2 : 24) || R.cross.some(c => { const a = c.arms[q.x < 0 ? 0 : 1]; return a && Math.abs(q.s - c.s - a.o - a.k * (X - bl)) < a.hw + (size ? 1 : 24) });
  });
}
