// The street side of a block of shops, one part each: the shopfronts, the verandah, the storeys above and the parapet.
// c_ is the block as shops() worked it out. f: the wall it goes on, W: how wide, k: how many shops, cut: true on a corner cut off at an angle.
import { paste } from '../inuse.js';
import { rod } from '../lightrail.js';
import { under } from '../matter.js';
import { kin } from '../shops.js';
import { addSign, boardColour } from '../signs.js';
import { archway, block, corrugated } from '../solids.js';
import { wallName } from '../wallname.js';
import { casement, dateFor, plate, sunk } from './auckland-fronts.js';
import { DARK, SIGN, TILE, pick, unlike } from './auckland-kit.js';
import { lanterns } from './auckland-lanterns.js';

export function ground(c_, f, W, k, cut) {
  const {
    H0,
    P,
    VY,
    Y,
    base,
    board,
    box,
    dep,
    far,
    finish,
    flat,
    inst,
    o,
    q,
    quad,
    reveal,
    rnd,
    st,
    steps,
    taken,
    trim,
    uo,
  } = c_;
  const uw = W / k,
    gh = 2.72;
  let flatTo = -9;
  for (let i = 0; i < k; i++) {
    const u = i * uw,
      u0 = u + 0.22,
      u1 = u + uw - 0.22,
      c = flat ? base : trim,
      tile = pick(rnd, SIGN).map(v => v * 0.7 + 0.03),
      door = rnd() < 0.5 ? u0 + 0.62 : u1 - 0.62,
      cell = q.sig ? q.sig[c_.sgn++ % q.sig.length] : (rnd() * 16) | 0,
      sg = pick(rnd, SIGN);
    const { pier, panel } = finish.shop(i, c, tile),
      tiled = Y + gh + 0.62; // glazed tiles stop level with the top of the shopfront
    for (const [a, b] of [
      [u, u0],
      [u1, u + uw],
    ]) {
      quad(pier.m, f, a, Y, b, tiled, 0, pier.c);
      quad('plaster', f, a, tiled, b, H0, 0, c);
    }
    quad('plaster', f, u0, tiled, u1, H0, 0, c);
    reveal(pier.m, f, u0, Y, u1, tiled, 0.45, pier.c);
    inst('shop', f, (u0 + u1) / 2, Y + 0.02, -0.42, u1 - u0, gh, 1, [1, 1, 1], (rnd() * 4) | 0);
    if (far) box(f, (u0 + u1) / 2, Y, -0.4, u1 - u0, 0.48, 0.14, panel.c);
    else block(o, panel.m, f, (u0 + u1) / 2, Y, -0.4, u1 - u0, 0.48, 0.14, panel.c, 0.014, uo);
    box(
      f,
      (u0 + u1) / 2,
      Y + gh - 0.02,
      -0.42,
      u1 - u0,
      0.64,
      0.1,
      sg.map(v => v * 0.8),
    );
    box(f, (u0 + u1) / 2, Y + 2.15, -0.4, u1 - u0, 0.07, 0.09, DARK);
    for (let j = 0, m = Math.max(2, Math.round((u1 - u0) / 1.4)); j <= m; j++)
      box(f, u0 + ((u1 - u0) * j) / m, Y, -0.4, 0.055, gh, 0.1, DARK);
    inst('shopdoor', f, door, Y, -0.3, 1, 1, 1, rnd() < 0.6 ? DARK : sg);
    // signs: on the edge of the verandah, hanging under it, and sometimes one on the wall above
    steps(f, door, cut);
    if (cut) continue;
    const R3 = [f.ux, 0, f.uz],
      N3 = [f.nx, 0, f.nz],
      sign = (kind, n, at, r, nn, W, H, d, both) => addSign(o, 'akl', kind, n, at, r, nn, W, H, d, both),
      mid = (u0 + u1) / 2;
    if (!far && k > 1 && board && (i < 2 || k === 3)) {
      if (!i) {
        const c = k > 3 ? 2 : k,
          Wd = c * uw - 0.12,
          H = 0.74 + rnd() * 0.1,
          one = Wd < H * 11,
          ctr = (c * uw) / 2;
        if (one) {
          const n = unlike(o, 'long', cell, P(f, ctr, 0, dep));
          box(f, ctr, Y + VY - 0.12, dep, Wd, H + 0.06, 0.05, boardColour('akl', 'long', n));
          sign(
            'long',
            n,
            P(f, ctr, Y + VY - 0.09 + H / 2, dep + 0.09),
            R3,
            N3,
            Math.min(Wd, H * 7.3),
            H,
            0.03,
          );
        } else
          for (let e = 0; e < c; e++) {
            const n = unlike(o, 'long', cell + e * 5, P(f, (e + 0.5) * uw, 0, dep));
            box(
              f,
              (e + 0.5) * uw,
              Y + VY - 0.12,
              dep,
              uw - 0.1,
              H + 0.06,
              0.05,
              boardColour('akl', 'long', n),
            );
            sign(
              'long',
              n,
              P(f, (e + 0.5) * uw, Y + VY - 0.09 + H / 2, dep + 0.09),
              R3,
              N3,
              Math.min(uw - 0.1, H * 7.3),
              H,
              0.03,
            );
          }
      }
    } else {
      const z = rnd(),
        H = 0.5 + rnd() * 0.34,
        W1 = Math.min(uw * 0.97, H * (6.6 + rnd() * 0.8));
      if (z < 0.78)
        sign(
          'long',
          unlike(o, 'long', cell, P(f, mid, 0, dep)),
          P(
            f,
            mid + (rnd() - 0.5) * Math.max(0, uw - W1) * 0.8,
            Y + VY + 0.02 + H / 2 - rnd() * 0.1,
            dep + 0.07,
          ),
          R3,
          N3,
          W1,
          H,
          0.06,
        );
      else if (z < 0.92) {
        const w = Math.min(uw * 0.5, 2.1);
        sign(
          'hang',
          kin(o, 'akl', 'hang', cell * 3 + 1, P(f, mid, 0, dep)),
          P(f, mid + (rnd() - 0.5) * uw * 0.4, Y + VY + 0.3, dep + 0.07),
          R3,
          N3,
          w,
          w / 2.78,
          0.06,
        );
      }
    }
    {
      const side = door < mid ? u1 - 0.7 : u0 + 0.7,
        n = rnd() < 0.5 ? cell : (rnd() * 20) | 0,
        two = rnd() < 0;
      for (let e = 0; e < (two ? 2 : 1); e++) {
        const disc = rnd() < 0.2,
          W1 = disc ? 0.58 + rnd() * 0.16 : Math.min(dep - 0.35, 1.25 + rnd() * 0.75),
          H = disc ? W1 : W1 / 2.78,
          out = Math.min(dep - 0.08 - W1 / 2, two ? 0.9 + e * 1.15 : 1 + rnd() * 0.55),
          drop = 0.1 + rnd() * 0.16,
          uu = side + e * (door < mid ? -1.3 : 1.3),
          top = Y + VY - drop,
          c = P(f, uu, top - H / 2, out),
          w = two && !disc ? Math.min(W1, 1.4) : W1,
          h = disc ? w : w / 2.78;
        c[1] = top - h / 2;
        // two shops that both hang one at the wall between them: the second would hide the first
        if ((o.boards || []).some(b => b.hung && Math.hypot(b.x - c[0], b.z - c[2]) < 2.6)) continue;
        sign(
          disc ? 'round' : 'hang',
          kin(o, 'akl', disc ? 'round' : 'hang', n + e * 7, P(f, mid, 0, dep)),
          [c[0] + f.ux * 0.03, c[1], c[2] + f.uz * 0.03],
          [-f.nx, 0, -f.nz],
          R3,
          w,
          h,
          0.06,
          true,
        );
        o.boards.at(-1).hung = 1;
        for (const g of disc ? [0] : [-0.38, 0.38])
          box(f, uu, top - 0.02, out + g * w - 0.01, 0.018, drop + 0.02, 0.018, [0.06, 0.06, 0.06]);
      }
    }
    if (st !== 'infill' && q.fl > 1 && !far && !q.rich && rnd() < 0.3) {
      const H = 0.44 + rnd() * 0.2;
      flatTo = i;
      taken.push(P(f, mid, 0));
      sign(
        'long',
        unlike(o, 'long', (rnd() * 12) | 0, P(f, mid, 0)),
        P(f, mid, H0 + 0.1 + H / 2, 0.1),
        R3,
        N3,
        Math.min(uw * 0.9, H * 7),
        H,
        0.07,
      );
    }
    if (st !== 'infill' && q.fl > 1 && !far && !q.rich && rnd() < 0.12) {
      const c = P(f, u0 + 0.05, H0 + 0.75, 0.5);
      sign(
        'round',
        (rnd() * 10) | 0,
        [c[0] + f.ux * 0.04, c[1], c[2] + f.uz * 0.04],
        [-f.nx, 0, -f.nz],
        R3,
        0.74,
        0.74,
        0.08,
        true,
      );
      box(f, u0 + 0.05, H0 + 1.13, 0, 0.03, 0.03, 0.55, DARK);
    }
    // red lanterns under the edge of the verandah
    if (!far && rnd() < 0.7) lanterns(o, P(f, mid, 0, dep), u => P(f, mid + u, Y + VY - 0.16, dep - 0.4));
    // tall signs standing out from the upper wall, read along the street
    if (q.fl > 1 && !far && !flat && !q.rich && rnd() < 0.42) {
      const hh = 1.7 + rnd() * 0.75,
        ww = hh * 0.37,
        c = P(f, u + 0.02, H0 + 0.45 + hh / 2, 0.1 + ww / 2);
      taken.push(P(f, u + (flatTo < i - 1 ? 0 : 99), 0));
      if (flatTo < i - 1)
        sign(
          'tall',
          unlike(o, 'tall', (rnd() * 16) | 0, c),
          [c[0] + f.ux * 0.06, c[1], c[2] + f.uz * 0.06],
          [-f.nx, 0, -f.nz],
          R3,
          ww,
          hh,
          0.12,
          true,
        );
      if (flatTo < i - 1)
        for (const e of [0.2, 0.8]) box(f, u + 0.02, H0 + 0.45 + hh * e, 0, 0.04, 0.04, 0.12, DARK);
    }
    if (!far && rnd() < 0.36) {
      const t = P(f, u + uw * 0.5, Y, 0.78);
      o.at('cafe', t[0], t[1], t[2], f.ux, f.uz); // the chairs along the wall
      const h = Math.atan2(f.ux, f.uz);
      for (const g of [-1, 1])
        if (rnd() < 0.75)
          o.people.push({
            x: t[0] + f.ux * g * 0.84,
            y: Y,
            z: t[2] + f.uz * g * 0.84,
            a: h + (g > 0 ? Math.PI : 0),
            pose: 'sit',
            seat: 2,
            r: rnd(),
          });
    }
  }
}

export function verandah(c_, f, W, k) {
  const { H0, P, VY, Y, box, dep, face, far, finish, iron, o, par, rusty, uo, vf } = c_;
  // suspended over the footpath, hung from rods
  const z = Y + VY;
  if (far) {
    box(f, W / 2, z, 0, W, 0.1, dep - 0.03, finish.lining);
    box(f, W / 2, z + 0.1, 0, W - 0.1, 0.02, dep - 0.05, iron);
    box(f, W / 2, z - 0.12, dep - 0.06, W, 0.74, 0.07, vf);
    for (const u of [0.035, W - 0.035]) box(f, u, z - 0.12, 0, 0.06, 0.26, dep, vf);
  } else {
    block(o, 'lining', f, W / 2, z, 0, W, 0.1, dep - 0.03, finish.lining, 0.014, uo);
    // ribbed iron falling to a gutter behind the front board, a flashing where it meets the wall
    corrugated(o, 'sheet', f, 0.05, W - 0.05, [0.02, z + 0.5], [dep - 0.2, z + 0.22], rusty, { uo });
    box(
      f,
      W / 2,
      z + 0.47,
      0,
      W - 0.06,
      0.15,
      0.035,
      iron.map(v => v * 0.8 + 0.03),
    );
    box(
      f,
      W / 2,
      z + 0.455,
      0.03,
      W - 0.06,
      0.045,
      0.12,
      iron.map(v => v * 0.8 + 0.03),
    );
    box(f, W / 2, z + 0.1, dep - 0.2, W - 0.1, 0.1, 0.13, [0.13, 0.135, 0.135]);
    box(f, W / 2, z - 0.1, dep - 0.045, W, 0.7, 0.045, vf);
    box(
      f,
      W / 2,
      z + 0.585,
      dep - 0.07,
      W + 0.02,
      0.045,
      0.1,
      vf.map(v => v * 0.75 + 0.05),
    );
    box(
      f,
      W / 2,
      z - 0.13,
      dep - 0.06,
      W + 0.02,
      0.05,
      0.08,
      vf.map(v => v * 0.8 + 0.03),
    );
    for (const u of [0.03, W - 0.03]) box(f, u, z - 0.1, 0.02, 0.05, 0.62, dep - 0.05, vf);
  }
  for (let i = 0; i <= k; i++) {
    const u = Math.min(W - 0.25, Math.max(0.25, (i * W) / k));
    rod(
      o,
      P(f, u, Math.min(H0 + (face?.rod ?? 1.25), par - 0.2), 0.02),
      P(f, u, Y + VY + 0.55, dep - 0.1),
      0.035,
      [0.16, 0.17, 0.17],
    );
  }
  // light strips, on by day as well: a colour above 1.3 marks a lit tube
  const tubes = Math.max(k, Math.round(W / 2.6));
  for (let i = 0; i < tubes; i++) {
    const u = ((i + 0.5) * W) / tubes;
    box(f, u, Y + VY - 0.05, 1.25, 1.5, 0.05, 0.2, [0.75, 0.75, 0.73]);
    box(f, u, Y + VY - 0.085, 1.25, 1.44, 0.035, 0.14, [5, 4.7, 3.9]);
  }
}

export function upper(c_, f, W, k) {
  const {
    H0,
    K,
    box,
    cols,
    far,
    fh,
    flat,
    frame,
    gable,
    hung,
    inst,
    mat,
    mission,
    mould,
    o,
    orn,
    ped,
    q,
    quad,
    reveal,
    rim,
    rnd,
    st,
    trim,
    winK,
  } = c_;
  const uw = W / k;
  for (let l = 0; l < q.fl - 1; l++) {
    const v = H0 + l * fh;
    for (let i = 0; i < k; i++) {
      const c = cols[i % cols.length],
        u = i * uw,
        m = flat || !hung ? 1 : winK,
        panes = flat ? 1 : winK,
        ww = flat ? uw - 1.1 : !hung ? Math.min(2.8, uw - 1.3) : winK === 3 ? 0.86 : 1.02,
        wh = flat ? 1.5 : st === 'deco' ? 1.45 : 1.85,
        gap = flat ? 0 : winK === 3 ? 0.2 : 0.55,
        tot = m * ww + (m - 1) * gap,
        a = v + (flat ? 1 : 0.85),
        b = a + wh;
      let x = u;
      far
        ? quad(mat, f, u, v, u + uw, a, 0, c)
        : under(
            (a, b, d, e, q) => quad(mat, f, a, b, d, e, 0, q),
            u,
            v,
            u + uw,
            a,
            Array.from({ length: m }, (_, j) => {
              const s = u + (uw - tot) / 2 + j * (ww + gap);
              return [s - 0.08, s + ww + 0.08];
            }),
            c,
          );
      quad(mat, f, u, b, u + uw, v + fh, 0, c);
      for (let j = 0; j < m; j++) {
        const u0 = u + (uw - tot) / 2 + j * (ww + gap),
          u1 = u0 + ww,
          uc = (u0 + u1) / 2;
        quad(mat, f, x, a, u0, b, 0, c);
        x = u1;
        reveal(mat, f, u0, a, u1, b, 0.18, c);
        if (hung) inst(ww > 2 ? 'win2' : 'win', f, uc, a, -0.17, ww, wh, 1, frame);
        else casement(o, K, f, uc, a, ww, wh, frame, trim, far);
        const gw = (ww - 0.06) / (hung ? 1 : panes);
        for (let g = 0; g < (hung ? 1 : panes); g++)
          inst(
            'glass',
            f,
            hung ? uc : uc + (g - (panes - 1) / 2) * gw,
            a,
            -0.145,
            gw,
            wh - 0.06,
            1,
            [1, 1, 1],
            (rnd() * 16) | 0,
          );
        if (!flat) {
          mould(f, uc - ww / 2 - 0.1, uc + ww / 2 + 0.1, a - 0.13, 0, 'sill', trim);
          if (hung && (orn || mission)) {
            if (ped < 0.5) {
              const A = archway(uc, b - 0.02, ww + 0.1, 0.3, far ? 6 : 10);
              gable('trim', f, A, 0, 0.035, trim);
              rim(f, A, 0, 'arch', trim);
              if (!far) box(f, uc, b + 0.2, 0, 0.15, 0.25, 0.15, trim);
            } else inst(far ? 'hood_lo' : 'hood', f, uc, b, 0, ww * 0.96, 1, 0.8, trim);
          }
        }
      }
      quad(mat, f, x, a, u + uw, b, 0, c);
      if (st === 'flats') inst('balcony', f, u + uw / 2, v + 0.02, 0, (uw - 0.8) / 3.2, 1, 0.8, c);
    }
    if (st === 'deco')
      for (const y of [a => a + 0.5, a => a + 0.66, a => a + 2.55, a => a + 2.71])
        box(f, W / 2, y(v), 0, W, 0.07, 0.06, trim);
  }
}

export function crown(c_, f, W, k, cut) {
  const {
    H0,
    K,
    O,
    P,
    base,
    box,
    brick,
    cols,
    far,
    flat,
    gable,
    hung,
    inst,
    mat,
    mission,
    mould,
    o,
    par,
    ped,
    q,
    quad,
    rim,
    rnd,
    st,
    timber,
    top,
    trim,
  } = c_;
  const uw = W / k;
  for (let i = 0; i < k; i++) quad(mat, f, i * uw, top, (i + 1) * uw, par, 0, cols[i % cols.length]);
  if (flat) {
    box(f, W / 2, par - 0.1, -0.25, W, 0.14, 0.32, trim);
    return;
  }
  if (q.fl === 1) quad(mat, f, 0, H0 - 0.01, W, top, 0, base);
  if (timber) {
    box(f, W / 2, par - 0.02, -0.2, W + 0.1, 0.14, 0.36, trim);
    box(f, W / 2, top + 0.1, 0, W, 0.1, 0.14, trim);
    for (const u of [0.09, W - 0.09]) box(f, u, H0, 0, 0.18, par - H0, 0.06, trim);
    if (!cut && !far)
      wallName(o, paste, O, (u, v, n) => P(f, u, v, n), f, W / 2, (H0 + par) / 2 + 0.12, [
        W - 1.2,
        par - top - 0.45,
      ]);
    if (!cut) {
      box(f, W / 2, par + 0.1, -0.16, W * 0.5, 0.55, 0.16, base);
      box(f, W / 2, par + 0.65, -0.2, W * 0.54, 0.1, 0.26, trim);
    }
  } else if (mission) {
    // pantiled hood below a curved gable
    const A = (u, v, z) => P(f, u, v, z),
      hy = top + 0.62;
    for (const [a, b] of [
      [0, W * 0.27],
      [W * 0.73, W],
    ]) {
      o.quad(
        'iron',
        A(a, hy, 0.75),
        A(b, hy, 0.75),
        A(b, hy + 0.62, 0.02),
        A(a, hy + 0.62, 0.02),
        [f.nx * 0.6, 0.8, f.nz * 0.6],
        [0, 0, (b - a) * 1.6, 0, (b - a) * 1.6, 1, 0, 1],
        TILE,
      );
      box(f, (a + b) / 2, hy - 0.09, 0, b - a, 0.09, 0.72, trim);
      for (let u = a + 0.2; u < b; u += 0.55) box(f, u, hy - 0.25, 0, 0.12, 0.18, 0.55, [0.2, 0.13, 0.09]);
    }
    box(f, W / 2, par - 0.05, -0.25, W, 0.12, 0.32, trim);
    {
      const A = archway(W / 2, par, W * 0.46, 1.5, far ? 8 : 18);
      gable(mat, f, A, -0.24, 0.02, base);
      rim(f, A, -0.22, 'arch', trim, { k: 1.3, out: 2.6 });
    }
    plate(
      o,
      { inst: (k, f, u, v, n, ...a) => inst(k, f, u, v, n + 0.02, ...a) },
      f,
      W / 2,
      par + 0.16,
      2.3,
      q.plq ?? 7,
      trim,
      far,
    );
    for (const u of [0.25, W * 0.27, W * 0.73, W - 0.25]) {
      box(f, u, H0, 0, 0.42, par - H0 + 0.5, 0.12, base);
      inst('finial', f, u, par + 0.5, -0.08, 1, 1, 1, trim);
    }
  } else if (st === 'deco') {
    if (q.plq != null && !cut) plate(o, K, f, W / 2, top + 0.24, Math.min(W * 0.7, 4.4), q.plq, trim, far);
    box(f, W / 2, par, -0.25, W, 0.1, 0.32, trim);
    for (const [s, h] of [
      [0.5, 0.45],
      [0.3, 0.85],
    ]) {
      const ww = W > 9 ? uw * 1.2 : W;
      box(f, W / 2, par, -0.22, ww * s * 1.3, h, 0.24, cols[k >> 1]);
    }
    const mark = q.plq != null && !cut ? par - 0.3 : top + 0.3; // the fins stop above a name
    for (const g of [-0.3, 0, 0.3]) box(f, W / 2 + g, mark, 0, 0.12, par - mark + 0.75, 0.07, trim);
    if (!far && !cut)
      for (const s of [0, 1]) {
        const a = s ? W / 2 + Math.max(2.4, W * 0.24) : 0.35;
        const b = s ? W - 0.35 : W / 2 - Math.max(2.4, W * 0.24);
        sunk(o, K, f, a, b, top + 0.28, par - 0.22, mat, cols[k >> 1], trim, 3);
      }
  } else {
    mould(f, -0.05, W + 0.05, top - 0.1, 0, 'cornice', trim);
    mould(f, 0, W, top - 0.42, 0, 'band', trim);
    if (!far) for (let u = 0.3; u < W; u += 0.66) inst('corbel', f, u, top - 0.15, 0, 0.42, 0.25, 0.36, trim);
    box(f, W / 2, par - 0.02, -0.27, W, 0.14, 0.36, trim);
    if (q.rich) {
      for (let u = 0.45; u < W - 0.3; u += 0.34) box(f, u, par + 0.12, -0.2, 0.13, 0.5, 0.13, trim);
      box(f, W / 2, par + 0.6, -0.24, W, 0.13, 0.3, trim);
      mould(f, 0, W, H0 + 0.38, 0, 'string', trim);
      if (!brick)
        for (let i = 0; i <= k; i++)
          for (let v = H0 + 0.1, j = 0; v < top - 0.3; v += 0.36, j++)
            box(f, Math.min(W - 0.25, Math.max(0.25, i * uw)), v, 0.1, j % 2 ? 0.3 : 0.46, 0.3, 0.08, trim);
    }
    for (let i = 0; i <= k; i++) {
      const u = Math.min(W - 0.21, Math.max(0.21, i * uw));
      box(f, u, H0, 0, 0.36, par - H0 + 0.16, 0.13, trim);
      inst('finial', f, u, par + 0.16, -0.08, 1, 1, 1, trim);
    }
    if (cut) {
      const A = archway(W / 2, par + (q.rich ? 0.7 : 0.1), W * 0.82, 1.3, far ? 8 : 18);
      gable(mat, f, A, -0.22, 0.1, cols[0]);
      rim(f, A, -0.2, 'arch', trim, { k: 1.5, out: 3.4 });
      plate(o, K, f, W / 2, top + 0.52, W * 0.72, q.yr ?? q.plq ?? 1, trim, far);
      return;
    }
    const mid = k >> 1;
    for (let i = 0; i < k; i++)
      if (k < 3 ? i === k >> 1 : k % 2 ? i === k >> 1 : i % 2 === 0) {
        const uc = (i + 0.5) * uw,
          pw = Math.min(uw * 0.8, 4);
        const round = ped < 0.55,
          A = archway(uc, par + 0.1, pw * 0.97, round ? 1.1 : 1, round ? (far ? 8 : 18) : 2);
        gable(mat, f, A, -0.22, 0.1, cols[i % cols.length]);
        rim(f, A, -0.2, 'arch', trim, { k: 1.5, out: 3.4 });
        {
          const named = q.plq != null && i === (k % 2 ? mid : k > 2 ? 2 : mid),
            yr = q.yr ?? dateFor((rnd() * 8) | 0, !hung);
          plate(
            o,
            K,
            f,
            uc,
            top + 0.52,
            named ? uw - 0.7 : Math.min(2.3, uw * 0.6),
            named ? q.plq : yr,
            trim,
            far,
          );
        }
      } else if (!far)
        sunk(
          o,
          K,
          f,
          i * uw + 0.28,
          (i + 1) * uw - 0.28,
          top + 0.52,
          par - 0.2,
          mat,
          cols[i % cols.length],
          trim,
        );
  }
}
