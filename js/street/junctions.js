// Junctions: crossings, corners and the side streets.
import { AKL, sideTree } from '../places/auckland.js';
import { CARS, GREY, SHED, hex } from './out.js';
import { FOLDS, RUN } from '../ramps.js';
import { WIRES, sidePoles } from '../places/auckland-signage.js';
import { armOf } from '../model.js';
import { kerbBins } from '../places/auckland-clutter.js';
import { ownRoll } from '../same.js';
import { sideLanes } from './side-lanes.js';
import { raisedTable } from '../places/auckland-marks.js';

const RAD = 1.8; // the round of a kerb at a corner
export function junctions(tools) {
  const {
    R,
    UP,
    W,
    akl,
    bl,
    cross,
    dip,
    folds,
    grid,
    kerb,
    layout,
    nz,
    o,
    path,
    person,
    placeSide,
    rnd,
    st,
  } = tools;
  const FAR = R.geo ? 0.03 : 95; // in a real place the side streets beyond the building line come from the map
  // paint goes first where wheels run over it: 0.8 m either side of the middle of each lane
  const wheels = (l, x) =>
      l.some(q => /lane|bus/.test(q.t) && Math.abs(Math.abs(x - (q.x0 + q.x1) / 2) - 0.8) < 0.36),
    across = (rows, a, b, l) => {
      for (let x = a, e; x < b - 0.01; x = e) {
        const old = wheels(l, x + 0.01);
        e = x + 0.1;
        while (e < b && wheels(l, e + 0.01) === old) e += 0.1;
        e = Math.min(e, b);
        const x0 = x,
          x1 = e;
        grid(old ? 'white_old' : 'white', rows, () => [x0, x1], 0.007);
      }
    };
  for (const c of cross) {
    const before = layout(c.s - c.hw - 0.05),
      after = layout(c.s + c.hw + 0.05),
      kl = l => {
        let a = -bl,
          b = bl,
          i = 0;
        while (i < l.length && l[i].h) a = l[i++].x1;
        i = l.length - 1;
        while (i >= 0 && l[i].h) b = l[i--].x0;
        return [a, b];
      };
    if (!c.minor)
      for (const [l, d] of [
        [before, -1],
        [after, 1],
      ]) {
        const [a, b] = kl(l),
          s0 = c.s + d * (c.hw + 1.9),
          s1 = s0 + d * 3.2;
        if (akl)
          for (const e of [s0, s1])
            across([e - 0.1, e + 0.1], a + 0.36, b - 0.36, l) /* stops at the gutter */;
        else
          for (let x = a + 0.5; x < b - 0.3; x += 1.05) {
            const s = [Math.min(s0, s1), Math.max(s0, s1)];
            grid(wheels(l, x + 0.24) ? 'white_old' : 'white', s, () => [x, x + 0.48], 0.007);
          }
        for (const q of l)
          if (/lane|bus|peak|turn/.test(q.t) && q.d === -d)
            across(
              [Math.min(s1 + d * 1.1, s1 + d * 1.5), Math.max(s1 + d * 1.1, s1 + d * 1.5)],
              q.x0 + 0.1,
              q.x1 - 0.1,
              l,
            );
        for (const [x0, x1] of [
          [a - 0.85, a - 0.2],
          [b + 0.2, b + 0.85],
        ])
          grid(
            akl ? AKL.tactile : 'tactile',
            [Math.min(s0, s1) + 0.5, Math.max(s0, s1) - 0.5],
            () => [x0, x1],
            0.158,
          );
      }
    const f = path.at(c.s);
    if (!c.ghost)
      for (const sd of [-1, 1])
        for (const e of [-1, 1]) {
          // life on the corners
          const ends = layout(c.s + e * (c.hw + 3)),
            room = Math.min(3.6, (sd < 0 ? ends[0] : ends.at(-1)).w - 1.9),
            G = (u, x) => [c.s + e * (c.hw + u), sd * (bl - x)];
          const used = [];
          for (let i = 0; i < 2 + st.busy * 3; i++) {
            let s,
              x,
              t = 0;
            do [s, x] = G(0.95 + rnd() * 8.5, 0.6 + rnd() * room);
            while (used.some(q => Math.hypot(q[0] - s, q[1] - x) < 2.1) && t++ < 14);
            if (t > 14) continue;
            used.push([s, x]);
            const n = rnd() < 0.45 ? 2 : 1,
              a0 = rnd() * 6.3;
            for (let j = 0; j < n; j++) {
              const a = a0 + j * 3.1416;
              person(
                s + Math.cos(a) * 0.45 * (n - 1),
                x + Math.sin(a) * 0.45 * (n - 1),
                0.15,
                n > 1 ? Math.atan2(-Math.sin(a), -Math.cos(a)) : rnd() * 6.3,
                n > 1 ? 'talk' : 'idle',
                0,
                1,
              );
            }
          }
          if (akl) continue;
          if (R.geo) {
            const A = layout(c.s + e * (c.hw + 7)),
              l = sd < 0 ? A : A.slice().reverse();
            let w = 0;
            for (const q of l) {
              if (!q.h) break;
              w += q.w;
            }
            if (w < 4.9) continue;
          } // no room for street furniture on a narrow footway
          const it = rnd(),
            [s, x] = G(6.6, 3.4);
          if (it < 0.34) placeSide('kiosk', s, x, 0.15, sd);
          else if (it < 0.67) placeSide('mailbox', s, x, 0.15, -sd);
          else placeSide('cabinet', s, x, 0.15, -sd);
          const [s2, x2] = G(7.6, 3.9);
          placeSide('hydrant', s2, x2, 0.15, -sd);
        }
    // footway where the junction is longer than the street on this side, or there is no street on this side
    for (const side of [-1, 1]) {
      const A = armOf(c, side),
        q0 = Math.abs(kl(before)[side < 0 ? 0 : 1]),
        q1 = Math.abs(kl(after)[side < 0 ? 0 : 1]),
        a = c.s - c.hw,
        b = c.s + c.hw,
        K = s => q0 + (q1 - q0) * Math.min(1, Math.max(0, (s - a) / (b - a)));
      for (const [s0, s1, hi, lo] of A
        ? [
            [a, c.s + A.o - A.hw, 1, 0],
            [c.s + A.o + A.hw, b, 0, 1],
          ]
        : [[a, b, 0, 0]]) {
        if (s1 - s0 < 0.05) continue;
        const R0 = Math.min(RAD, s1 - s0),
          drop = (x, s) => {
            const u = Math.abs(x) - K(s);
            return u >= R0 ? 0 : R0 - Math.sqrt(Math.max(0, R0 * R0 - (R0 - Math.max(0, u)) ** 2));
          },
          us = [...Array(9).keys()].map(i => R0 * (1 - Math.cos(((i / 8) * Math.PI) / 2)));
        const rows = [];
        for (let i = 0; i <= 12; i++) rows.push(s0 + ((s1 - s0) * i) / 12);
        for (const v of [lo && s0 + RUN, hi && s1 - RUN]) if (v && v > s0 && v < s1) rows.push(v);
        rows.sort((p, q) => p - q);
        grid(
          'flags',
          rows,
          s => {
            const v = [
              ...us.map(u => K(s) + u),
              ...FOLDS.map(f => Math.max(K(s), Math.min(bl, Math.abs(dip.kerb(c, side)) + f))),
              bl,
            ].sort((p, q) => p - q);
            return side < 0 ? v.map(x => -x).reverse() : v;
          },
          0.15,
          null,
          lo ? x => s0 + drop(x, s0) : null,
          hi ? x => s1 - drop(x, s1) : null,
        );
        const e0 = s0 + (lo ? R0 : 0),
          e1 = s1 - (hi ? R0 : 0),
          mid = [];
        for (let i = 0; i <= 6; i++) {
          const s = e0 + ((e1 - e0) * i) / 6;
          mid.push([s, side * K(s)]);
        }
        const arc = (s, d) => [
          ...us.map(u => [s + d * (R0 - Math.sqrt(Math.max(0, R0 * R0 - (R0 - u) ** 2))), side * (K(s) + u)]),
          ...folds(K(s) + R0, bl, Math.abs(dip.kerb(c, side)), 1).map(x => [s, side * x]),
          [s, side * bl],
        ];
        const line = [...(lo ? arc(s0, 1).reverse() : []), ...mid, ...(hi ? arc(s1, -1) : [])];
        kerb(side < 0 ? line.reverse() : line, 0.15);
      }
    }
    for (const side of [-1, 1]) {
      const A = armOf(c, side);
      if (!A) continue;
      const P = (s, x, y) => W(c.s + A.o + s * A.m + A.k * Math.max(0, Math.abs(x) - bl), x, y),
        C = { hw: A.hw / A.m, fw: 4.2 };
      const k = Math[side < 0 ? 'max' : 'min'](kl(before)[side < 0 ? 0 : 1], kl(after)[side < 0 ? 0 : 1]),
        x0 = side * (bl - 0.5),
        x1 = side * (bl + FAR),
        lo = Math.min(x0, x1),
        hi = Math.max(x0, x1);
      const lat = [];
      for (let i = 0; i <= 12; i++) lat.push(lo + ((hi - lo) * i) / 12);
      lat.push(side * bl /* a skewed street bends here */, ...folds(lo, hi, k, side));
      lat.sort((p, q) => p - q);
      const flat = (mat, s0, s1, xs, y, col) => {
        for (let i = 0; i < xs.length - 1; i++)
          o.quad(
            mat,
            P(s0, xs[i], y),
            P(s0, xs[i + 1], y),
            P(s1, xs[i + 1], y),
            P(s1, xs[i], y),
            UP,
            [xs[i], s0, xs[i + 1], s0, xs[i + 1], s1, xs[i], s1],
            col,
          );
      };
      const soft = !akl && [before, after].some(A => A.some(q => q.t === 'plaza' && q.x0 > 0 === side > 0));
      flat(soft ? 'plaza' : 'asphalt', -C.hw - 0.3, C.hw + 0.3, lat, -0.012, soft ? GREY : undefined);
      if (soft) {
        const a = Math.min(k, side * bl),
          z = Math.max(k, side * bl),
          xs = [];
        for (let i = 0; i <= 4; i++) xs.push(a + ((z - a) * i) / 4);
        flat('plaza', -C.hw, C.hw, xs, -0.004, GREY);
      }
      if (soft)
        for (let u = 7; u < FAR - 4; u += 6.5) {
          const e = ((u / 6.5) | 0) % 2 ? 1 : -1,
            t = P(-e * (C.hw - 1.6), side * (bl + u), 0);
          for (const d of [-0.9, 0.9]) {
            const z = P(e * (C.hw - 1.3), side * (bl + u + d), 0);
            o.at('planter', z[0], 0, z[2], f.tx, f.tz);
          }
          o.at('cafe', t[0], 0, t[2], f.tx, f.tz);
          if (rnd() < 0.5) o.at('brolly', t[0], 0, t[2], f.tx, f.tz, 1, hex(SHED[(rnd() * 5) | 0]));
        }
      for (const e of [-1, 1]) {
        const a = e * C.hw,
          b = e * (C.hw + C.fw);
        {
          const m = e * (C.hw + RUN / A.m);
          flat('flags', Math.min(a, m), Math.max(a, m), lat, 0.15);
          flat('flags', Math.min(m, b), Math.max(m, b), lat, 0.15);
        }
        const ln =
          e > 0
            ? lat.map(x => [c.s + A.o + a * A.m + A.k * Math.max(0, Math.abs(x) - bl), x]).reverse()
            : lat.map(x => [c.s + A.o + a * A.m + A.k * Math.max(0, Math.abs(x) - bl), x]);
        kerb(ln, 0.15);
      }
      sideLanes(o, R, A, { P, flat, k, side });
      // crossing over the side street, in line with the footway
      const cx = k + side * 1.9;
      if (c.minor) {
        for (let s = -C.hw + 0.3; s < -0.3; s += 0.9)
          flat(
            'white',
            side < 0 ? s : -s - 0.5,
            side < 0 ? s + 0.5 : -s,
            [k + side * 0.5 - 0.15, k + side * 0.5 + 0.15],
            0.007,
          );
      } else if (akl)
        for (const e of [cx, cx + side * 3.2])
          flat('white', -C.hw + 0.36, C.hw - 0.36, [e - 0.1, e + 0.1], 0.007);
      else
        for (let s = -C.hw + 0.45; s < C.hw - 0.4; s += 1.05)
          flat(
            Math.abs(Math.abs(Math.abs(s + 0.24) - C.hw / 2) - 0.8) < 0.36 ? 'white_old' : 'white',
            s,
            s + 0.48,
            [Math.min(cx, cx + side * 3.2), Math.max(cx, cx + side * 3.2)],
            0.007,
          );
      for (const e of [-1, 1])
        flat(
          akl ? AKL.tactile : 'tactile',
          e > 0 ? C.hw + 0.2 : -C.hw - 0.85,
          e > 0 ? C.hw + 0.85 : -C.hw - 0.2,
          [Math.min(cx, cx + side * 3.2) + 0.5, side * bl, Math.max(cx, cx + side * 3.2) - 0.5].filter(
            (x, i, A) => i !== 1 || (x > A[0] && x < A[2]),
          ),
          0.158,
        );
      const roll = ownRoll(c, side); // not the street's own numbers: a side street is the same whatever is designed here
      for (let u = 6; u < FAR - 6; u += 6)
        for (const e of [-1, 1]) {
          const own = roll(u, e);
          if (own() < 0.8 && !soft) {
            const late = akl && u < 13,
              p = P(e * (C.hw - 1.15), side * (bl + u), 0);
            const car = own() < 0.5 ? 'hybrid' : own() < 0.4 ? 'sedan' : 'suv',
              col = hex(CARS[(own() * 10) | 0]);
            if (!late) o.at(car, p[0], 0, p[2], -f.tz + f.tx * A.k * side, f.tx + f.tz * A.k * side, 1, col);
          } // none parked up against the stop line
        }
      if (akl && !R.geo) {
        // centre line, and a line to stop or give way at on the left half
        const at = c.minor ? k + side * 1.2 : cx + side * 4.6,
          run = (s0, s1, a, b) => flat('white', s0, s1, [Math.min(a, b), Math.max(a, b)], 0.007);
        if (!c.minor) {
          const w = C.hw - 0.25;
          run(side > 0 ? -w : 0.1, side > 0 ? -0.1 : w, at, at + side * 0.3);
        }
        run(-0.06, 0.06, at, at + side * 12);
        for (let u = 19; u < FAR - 3; u += 10) run(-0.06, 0.06, at + side * u, at + side * (u + 3));
      }
      if (akl) raisedTable(o, R, c, side, { flat, P, hw: C.hw, bl });
      if (nz && c.minor && !R.geo) kerbBins(o, P, C, side, bl, c.s);
      if (nz) sidePoles(o, P, C, side, bl, FAR, WIRES);
      for (let u = 9; u < FAR; u += 9)
        for (const e of [-1, 1]) {
          const p = P(e * (C.hw + 0.9), side * (bl + u), 0.15),
            own = roll(u, e * 2),
            a = own() * 6,
            k = own(),
            t = nz ? sideTree(R.cross.indexOf(c), side) : k < 0.5 ? 'locustA' : 'oakA',
            h = (0.5 + own() * 0.2) * (nz ? 1.6 : 1);
          if (!akl || R.geo || u > 20)
            o.at(t, p[0], 0.15, p[2], Math.sin(a), Math.cos(a), h, nz ? [1, 1, 1] : [0.9, 1, 0.9]);
        } // corner shops have signs and a verandah along here
    }
  }
}
