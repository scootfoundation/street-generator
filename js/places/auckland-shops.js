// A block of shops: its walls, colours, roof and yard. The parts people see from the street are in auckland-shopfront.js.
import { rod } from '../lightrail.js';
import { brick as bricks, paint, seeded } from '../matter.js';
import { shopBase } from '../shopbase.js';
import { addSign } from '../signs.js';
import { block } from '../solids.js';
import { faceCrown, faceOf, faceUpper } from './auckland-faces.js';
import { casements, dateFor } from './auckland-fronts.js';
import {
  BRICK,
  CREAM,
  DARK,
  H,
  IRON,
  PLASTER,
  RUST,
  VFAS,
  WHITE,
  hash2,
  hex,
  kit,
  noise2,
  pick,
} from './auckland-kit.js';
import { asHung, nameShop, owns, shopAt, wallBoard } from './auckland-shopnames.js';
import { crown, ground, upper, verandah } from './auckland-shopfront.js';
import { grown, upperLife } from './auckland-upper.js';
import { parapetBacks } from './parapet-backs.js';

export function shops(o, { O, U, N, w, d, q, k: lean = 0, rnd, openL, openR, far, walk }) {
  // walk: width of the footway in front. The verandah stops short of the poles along its edge, as real ones do
  const K = kit(o, O, U, N, w, d, lean, far),
    { D, F, R, L, B, P, quad, inst, box, reveal, slope, at, mould, rim, gable, uo } = K,
    more = grown(O, q.fl),
    taken = [],
    Y = 0.15,
    G = 3.95,
    fh = 3.35 + more.storey,
    n = q.n || Math.max(1, Math.round(w / 5.2)),
    face = faceOf(q, O),
    st = face?.style || q.style,
    brick = st === 'brick',
    mission = st === 'mission',
    timber = st === 'timber',
    orn = st === 'plaster' || brick,
    sp = openL || openR ? q.sp || 0 : 0,
    flat = st === 'infill' || st === 'flats',
    hung = !casements(O, st, q.rich);
  const r = seeded(...O),
    lay = c =>
      bricks(
        q.painted
          ? { r, paint: c, age: 'old' }
          : { r, tone: c, scan: q.scan || (q.c || r() < 0.6 ? 'brick_r' : 'brick'), age: 'old' },
      ),
    mat = brick ? lay(BRICK[0]).m : timber ? 'weather' : 'plaster',
    whole = rnd() < 0.45,
    base = (c => (brick ? lay(c).c : paint(c)))(
      q.c ? hex(q.c) : q.cols ? hex(q.cols[0]) : brick ? pick(rnd, BRICK) : pick(rnd, PLASTER),
    ),
    trim = paint(
      q.t
        ? hex(q.t)
        : brick
          ? pick(rnd, CREAM)
          : rnd() < 0.6
            ? pick(rnd, CREAM)
            : base.map(v => Math.min(0.9, v * 0.55 + 0.02)),
    ),
    cols = [...Array(Math.max(n, 6))].map((_, i) =>
      q.cols
        ? paint(hex(q.cols[i % q.cols.length]))
        : q.c || whole || brick || flat
          ? base
          : paint(pick(rnd, PLASTER)),
    );
  const H0 = Y + G,
    top = H0 + (q.fl - 1) * fh,
    par =
      top +
      (face ? face.par + more.parapet * 0.4 : (flat ? 0.7 : st === 'deco' ? 1.25 : 1.35) + more.parapet),
    frame = q.fr || rnd() < 0.7 ? WHITE : DARK,
    vf = q.vf ? hex(q.vf) : pick(rnd, VFAS),
    winK = rnd() < 0.5 ? 2 : 3,
    ped = q.ped ? (q.ped === 'arch' ? 0.2 : 0.8) : mission ? 0.2 : rnd(),
    dep = Math.min(2.1, (walk ?? 9) - 0.95),
    VY = 3.1,
    iron = pick(rnd, IRON);

  o.boxes.push({
    x: O[0],
    z: O[1],
    ux: U[0],
    uz: U[1],
    w,
    cut: [openL ? sp : 0, openR ? sp : 0], // corners cut off at ground level: nothing may be fixed there
    k: lean,
    d: Math.min(d, 14),
    h: par,
    c: base.map(v => v * 0.72 + 0.03),
  }); // for the bounced light

  // doors above the footway get steps down to it
  const steps = (f, u, cut) => {
    if (!o.G || far) return;
    const p = P(f, u, 0, 0.3),
      rise = o.floor - o.G.H(p[0], p[2]),
      n = Math.min(4, Math.ceil(rise / 0.18));
    if (rise > 0.04) {
      const q = P(f, u, 0, 0.16 * n);
      (o.room ||= []).push([q[0], q[2], 0.45 + 0.16 * n]);
    }
    if (rise > 0.04)
      for (let i = 0; i < n; i++) {
        const t = Y - (rise * i) / n,
          low = Y - rise - 0.25;
        box(f, u, low, 0, (cut ? 1.5 : 1.15) + i * 0.1, t - low - 0.004, 0.32 * (i + 1), [0.42, 0.41, 0.39]);
      }
  };
  (o.plots ||= []).push({ O, U, D, w, d: Math.min(d, 16) }); // nobody stands in here
  const F0 = F,
    finish = shopBase(O[0] * 1.3 + O[1], flat);
  const board = rnd() < 0.62,
    longC = pick(rnd, H(['#f4f2ec', '#f4f2ec', '#f4f2ec', '#17181a', '#a31f1a', '#f0e3b4']));
  const age = far ? 0 : hash2(uo, 3),
    rusty = (u, t) => {
      // each sheet has faded differently; rust starts at laps, screw lines and the gutter end
      const sh = Math.floor((u + uo) / 0.76),
        e = Math.abs((u + uo) / 0.76 - sh - 0.5) * 2,
        n = noise2(u * 1.3 + uo, t * 1.7) * 0.6 + noise2(u * 6 + uo, t * 5) * 0.4,
        r = Math.min(
          1,
          Math.max(
            0,
            (n * 0.8 + t * 0.22 + (e > 0.86 ? 0.2 : 0) + hash2(sh, 9) * 0.25 + age * 0.46 - 0.94) * 3.2,
          ),
        ),
        k = (0.74 + hash2(sh, uo) * 0.22) * (0.84 + n * 0.3) * (t > 0.85 ? 0.8 : 1);
      return iron.map((v, i) => (v * 0.85 + 0.04) * k * (1 - r) + RUST[i] * (0.7 + n * 0.6) * r);
    };
  const cap = (f, u, W) => {
    block(o, 'lining', f, u, Y + VY, 0, W, 0.1, dep - 0.03, finish.lining, 0.014, uo); // stops short of the front board's face, or it shows through as a broken pale line
    box(
      f,
      u,
      Y + VY + 0.5,
      0,
      W + 0.04,
      0.04,
      dep - 0.05,
      iron.map(v => v * 0.8 + 0.04),
    );
  }; // flat piece over a corner, its roof level with the tops of the boards
  const edge = (f, u, W) => {
    // front board over a corner, with a sign that fits it
    box(f, u, Y + VY - 0.1, dep - 0.045, W, 0.7, 0.045, vf);
    box(
      f,
      u,
      Y + VY + 0.585,
      dep - 0.07,
      W + 0.02,
      0.045,
      0.1,
      vf.map(v => v * 0.75 + 0.05),
    );
    box(
      f,
      u,
      Y + VY - 0.13,
      dep - 0.06,
      W + 0.02,
      0.05,
      0.08,
      vf.map(v => v * 0.8 + 0.03),
    );
    if (far || W < 1.2) return;
    // the shop on the corner has its one name on every side it shows
    const c = P(f, u, Y + VY + 0.245, dep + 0.05);
    const shop =
      (o.corners ||= []).find(q => Math.hypot(q.x - c[0], q.z - c[2]) < 9) ||
      nameShop(o, c, (hash2(uo, u + W) * 40) | 0);
    if (!o.corners.includes(shop)) o.corners.push(shop);
    shop.corner = true;
    // once on each side: the piece over the cut corner and the one beside it lie in one line
    const shown = (shop.faces ||= []);
    if (shown.some(n => n[0] * f.nx + n[1] * f.nz > 0.9)) return;
    shown.push([f.nx, f.nz]);
    const Wd = Math.min(W - 0.12, 0.56 * 2.78);
    const n = asHung(shop);
    addSign(o, 'akl', 'hang', n, c, [f.ux, 0, f.uz], [f.nx, 0, f.nz], Wd, Wd / 2.78, 0.05);
    owns(o, shop);
  };
  const dr = Math.min(d, st === 'flats' ? 16 : 11 + rnd() * 5), // never deeper than its plot
    sR = openR ? sp : 0,
    sL = openL ? sp : 0,
    sh = (f, u) => ({ ...f, ox: f.ox + f.ux * u, oz: f.oz + f.uz * u }),
    nd = Math.max(2, Math.round((dr - sp) / 5)),
    sides = [[sh(F, sL), w - sR - sL, n]];
  if (openR) sides.push([sh(R, sR), dr - sR, nd]);
  if (openL) sides.push([{ ...L, ox: L.ox - D[0] * (d - dr), oz: L.oz - D[1] * (d - dr) }, dr - sL, nd]);
  if (sp) {
    const a = openR ? at(w - sp, 0) : at(0, sp),
      b = openR ? at(w, sp) : at(sp, 0),
      l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / l,
      uz = (b[1] - a[1]) / l;
    sides.push([{ ox: a[0], oz: a[1], ux, uz, nx: -uz, nz: ux }, l, 1, 1]);
  }
  const front = face && {
    face,
    mat,
    base,
    trim,
    H0,
    top,
    par,
    fh,
    fl: q.fl,
    far,
    plq: q.plq,
    year: q.yr ?? dateFor((hash2(uo, 77) * 8) | 0, true),
    brick: c => bricks({ r, tone: c, scan: 'brick_r', age: 'old' }),
    sign: (f, u, v, n, W, H) => {
      const c = P(f, u, v, n);
      wallBoard(o, shopAt(o, c, (hash2(uo, u) * 16) | 0), c, [f.ux, 0, f.uz], [f.nx, 0, f.nz], W, H, 0.06);
    },
    frame: face.dark ? DARK : face.dark === 0 || q.fr ? WHITE : frame,
    accent: q.accent && paint(hex(q.accent)),
    pier: q.pier && paint(hex(q.pier)),
  };
  const shop = {
    H0,
    K,
    O,
    P,
    VY,
    Y,
    base,
    board,
    box,
    brick,
    cols,
    dep,
    face,
    far,
    fh,
    finish,
    flat,
    frame,
    gable,
    hung,
    inst,
    iron,
    mat,
    mission,
    mould,
    o,
    orn,
    par,
    ped,
    q,
    quad,
    reveal,
    rim,
    rnd,
    rusty,
    st,
    steps,
    taken,
    timber,
    top,
    trim,
    uo,
    vf,
    winK,
    sgn: 0 /* how many of its own shop signs have been used */,
  };
  for (const [f, W, k, cut] of sides) {
    ground(shop, f, W, k, cut);
    if (!cut) verandah(shop, f, W, k);
    if (face) {
      faceUpper(o, K, front, f, W, k, cut);
      faceCrown(o, K, front, f, W, k, cut);
      continue;
    }
    upper(shop, f, W, k);
    crown(shop, f, W, k, cut);
  }
  if (!far)
    upperLife(o, K, {
      w,
      dr,
      H0,
      top,
      par,
      sides,
      taken,
      flat,
      corner: openL || openR,
      floors: q.fl,
      pumps: !face?.rod && face?.pumps !== 0,
      stacks: !timber,
      tone: brick ? base : BRICK[0],
    });
  if (sp) {
    const g = openR ? w - sp / 2 : sp / 2,
      e = sp + 0.02,
      S = openR ? R : L,
      v = openR ? sp / 2 : d - sp / 2;
    box(F0, g, Y + VY, -sp, e, 0.1, sp, [0.7, 0.7, 0.67]);
    box(
      F0,
      g,
      Y + VY + 0.5,
      -sp,
      e,
      0.038,
      sp,
      iron.map(v => v * 0.8 + 0.04),
    );
    cap(F0, g, e);
    edge(F0, g, e);
    cap(S, v, e);
    edge(S, v, e);
    // the paving runs on under the cut corner, with steps up to its door
    const h = (a, b) => {
        const p = at(a, b);
        return o.G ? Y + o.G.H(...p) - o.floor : Y;
      },
      g1 = openR ? 1 : -1,
      x0 = openR ? w : 0,
      T = [
        [x0 - g1 * (sp + 0.1), -0.25],
        [x0 + g1 * 0.4, -0.25],
        [x0 + g1 * 0.4, sp + 0.3],
        [x0 - g1 * 0.05, sp + 0.1],
      ];
    slope(
      'flags',
      T.map(q => [...q, h(...q) - 0.02]),
      [1, 1, 1],
    ); // a little wider than the cut, so no ground shows at the joins
  }
  if (openL || openR)
    for (const [c, g] of [
      [openR, 1],
      [openL, -1],
    ])
      if (c) {
        // where the two verandahs meet: both fronts run on to the point where they cross, whatever the angle of the side street
        const S = g > 0 ? R : L,
          u0 = g > 0 ? w : 0,
          v0 = g > 0 ? 0 : d,
          a = P(F, 0, 0, dep),
          b = P(S, 0, 0, dep),
          k = F.ux * S.uz - F.uz * S.ux,
          x = b[0] - a[0],
          z = b[2] - a[2],
          uX = (x * S.uz - z * S.ux) / k,
          vX = (x * F.uz - z * F.ux) / k,
          wu = Math.abs(uX - u0),
          wv = Math.abs(vX - v0);
        const ring = y => {
            const q = [
              P(F, u0, y),
              P(F, u0, y, dep - 0.03),
              P(F, uX, y, dep - 0.03),
              P(S, v0, y, dep - 0.03),
            ];
            return g > 0 ? q : [q[0], q[3], q[2], q[1]];
          },
          t = ring(Y + VY + 0.54),
          l = ring(Y + VY),
          uv = q => q.flatMap(p => [p[0], p[2]]),
          m = iron.map(v => v * 0.8 + 0.04);
        o.quad('trim', ...t, [0, 1, 0], uv(t), m);
        o.quad('trim', l[0], l[3], l[2], l[1], [0, -1, 0], uv([l[0], l[3], l[2], l[1]]), [0.7, 0.7, 0.67]);
        if (wu > 0.06) edge(F, (u0 + uX) / 2, wu + 0.04);
        if (wv > 0.06) edge(S, (v0 + vX) / 2, wv + 0.04);
      }
  // party walls, then the iron roof behind the parapet, lower at the back
  const side =
      brick || timber || flat || hash2(uo, 31) > 0.75
        ? null
        : hash2(uo, 32) < 0.6
          ? bricks({ r, paint: base.map(v => v * 0.8 + 0.05), age: 'old' })
          : bricks({ r, tone: BRICK[0], scan: 'brick', age: 'old' }),
    sidePar = face?.side ? top + face.side : par,
    sm = side ? side.m : mat,
    wc = side ? side.c : brick ? base : base.map(v => v * 0.8 + 0.05),
    Lf = { ...L, ox: L.ox - D[0] * (d - dr), oz: L.oz - D[1] * (d - dr) },
    back = { ...B, ox: B.ox - D[0] * (d - dr), oz: B.oz - D[1] * (d - dr) };
  if (!openR) quad(sm, R, 0, 0, dr, sidePar - 0.25, 0, wc);
  if (!openL) quad(sm, Lf, 0, 0, dr, sidePar - 0.25, 0, wc);
  if (!openR) box(R, dr / 2, sidePar - 0.27, -0.22, dr, 0.12, 0.24, trim);
  if (!openL) box(Lf, dr / 2, sidePar - 0.27, -0.22, dr, 0.12, 0.24, trim); // the open sides have a parapet of their own
  if (!far)
    for (const [f, open, g] of [
      [R, openR, 1],
      [Lf, openL, 2],
    ])
      if (!open) {
        // side wall: pipes, a vent or two, old openings, and a painted-over patch or a faded sign
        const z = j => hash2(uo + g * 3.1, j),
          X = a => (g === 1 ? a : dr - a),
          pale = wc.map(v => v * 0.7 + 0.12),
          pv = sidePar - 0.3,
          x = X(dr * (0.55 + z(1) * 0.2)),
          dull = [0.3, 0.31, 0.3],
          up = q.fl > 1 ? H0 + 0.9 : Y + 1.2;
        rod(o, P(f, x, 0, 0.07), P(f, x, pv - 0.5, 0.07), 0.042, dull);
        box(f, x, pv - 0.5, 0, 0.24, 0.24, 0.18, dull);
        for (let v = 1; v < pv - 1; v += 1.7) box(f, x, v, 0, 0.13, 0.05, 0.12, dull);
        if (z(2) < 0.6) {
          const t = 2.2 + z(3) * 0.9;
          quad(
            'plaster',
            f,
            0.02,
            0,
            dr - 0.02,
            t,
            0.006,
            pale.map(v => v * (0.72 + z(4) * 0.3)),
          );
        } // repainted up to arm's reach
        for (let i = 0, a = dr * 0.3; a < dr - 1.4; i++, a += 3.1) {
          const u = X(a);
          if (Math.abs(u - x) < 0.8) continue;
          if (z(5 + i) < 0.45) {
            const w = 0.95,
              h = 1.45;
            for (const [du, dv, W, H] of [
              [0, -0.1, w + 0.2, 0.1],
              [0, h, w + 0.2, 0.16],
            ])
              box(f, u + du, up + dv, 0, W, H, 0.07, trim);
            z(20 + i) < 0.5
              ? box(f, u, up, 0, w, h, 0.018, pale)
              : (inst('win', f, u, up, 0.0, w, h, 1, frame),
                inst('glass', f, u, up, 0.025, w - 0.06, h - 0.06, 1, [1, 1, 1], (i * 7) % 16));
          } else if (z(5 + i) < 0.7) {
            box(f, u, up + 0.9, 0, 0.42, 0.3, 0.05, dull);
            for (let j = 0; j < 4; j++)
              box(f, u, up + 0.93 + j * 0.065, 0.04, 0.36, 0.045, 0.03, [0.2, 0.2, 0.2]);
          }
        }
        if (z(8) < 0.5 && q.fl > 1) {
          const W = Math.min(dr * 0.55, 6.5),
            c = P(f, X(dr * 0.34), pv - 0.95, 0.02);
          wallBoard(
            o,
            shopAt(o, c, (uo * 13) | 0, 12),
            c,
            [f.ux, 0, f.uz],
            [f.nx, 0, f.nz],
            W,
            W / 7.3,
            0.02,
          );
        }
      }
  const rf = top + 0.75,
    rb = top - 0.1;
  if (flat)
    (slope(
      'roof',
      [
        [0, 0, top + 0.05],
        [w, 0, top + 0.05],
        [w, dr, top + 0.05],
        [0, dr, top + 0.05],
      ],
      [0.27, 0.275, 0.28],
    ),
      !far &&
        [...Array((3 + (w * dr) / 45) | 0)].forEach((_, i) => {
          const u = 1 + hash2(uo, i + 40) * (w - 2),
            v = 1.5 + hash2(uo, i + 60) * (dr - 3.5),
            t = hash2(uo, i + 80);
          t < 0.35
            ? inst('hvac', F, u, top + 0.05, -v, 0.6, 0.6, 0.6, [0.6, 0.61, 0.62])
            : t < 0.7
              ? box(F, u, top + 0.05, -v, 0.9, 0.32, 1.3, [0.5, 0.54, 0.56])
              : rod(o, P(F, u, top, -v), P(F, u, top + 0.8, -v), 0.06, [0.35, 0.36, 0.36]);
        }));
  else {
    {
      const g = b => rf - 0.5 + (0.85 * (b - 0.25)) / (dr * 0.4 - 0.25),
        a = sL || 0.2,
        b = w - (sR || 0.2),
        m = dr * 0.4;
      slope(
        'iron',
        [
          [a, 0.25, rf - 0.5],
          [b, 0.25, rf - 0.5],
          [b, m, rf + 0.35],
          [a, m, rf + 0.35],
        ],
        iron,
      );
      if (sR)
        slope(
          'iron',
          [
            [b, 0.45, g(0.45)],
            [w - 0.2, sp + 0.2, g(sp + 0.2)],
            [w - 0.2, m, rf + 0.35],
            [b, m, rf + 0.35],
          ],
          iron,
        );
      if (sL)
        slope(
          'iron',
          [
            [a, 0.45, g(0.45)],
            [0.2, sp + 0.2, g(sp + 0.2)],
            [0.2, m, rf + 0.35],
            [a, m, rf + 0.35],
          ],
          iron,
        );
    }
    slope(
      'iron',
      [
        [0.2, dr * 0.4, rf + 0.35],
        [w - 0.2, dr * 0.4, rf + 0.35],
        [w - 0.2, dr + 0.3, rb],
        [0.2, dr + 0.3, rb],
      ],
      iron,
    );
  }
  {
    const c = (u, v) => P(F, u, v, -0.27),
      w0 = sL,
      w1 = w - sR;
    o.quad(
      mat,
      c(w1, top - 0.2),
      c(w0, top - 0.2),
      c(w0, sidePar),
      c(w1, sidePar),
      [-F.nx, 0, -F.nz],
      [0, 0, w, 0, w, 1.3, 0, 1.3],
      wc.map(v => v * 0.85),
    );
  }
  quad(sm, back, 0, 0, w, top, 0, wc);
  parapetBacks({
    quad: o.quad.bind(o),
    P,
    sides: [
      [R, openR],
      [Lf, openL],
    ],
    back,
    w,
    dr,
    low: top - 0.2,
    par,
    side: [sm, wc],
    front: [mat, wc],
    cut: [sR, sL],
  });
  if (q.fl > 1)
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) * w) / n;
      inst('win', back, u, H0 + 0.9, 0.01, 1, 1.5, 1, WHITE);
      inst('glass', back, u, H0 + 0.9, 0.04, 0.94, 1.44, 1, [1, 1, 1], (i * 5) % 16);
    }
  if (!flat)
    for (let i = 1; i < n; i++)
      if (rnd() < 0.6 && !timber && hash2(uo, i + 90) < 0.4) {
        box(F, (i * w) / n, top, -dr * 0.45, 0.55, 2.3, 1, brick ? base : BRICK[0]);
        box(F, (i * w) / n, top + 2.3, -dr * 0.45 - 0.05, 0.65, 0.12, 1.1, trim);
      }
  if (!openL && !openR) inst('hvac', F, w * 0.3, top + 0.2, -dr + 2, 0.7, 0.7, 0.7, [0.7, 0.71, 0.72]); // on a corner it would stick out through the slanted side wall
  // lean-to and yard behind
  if ((!far || rnd() < 0.6) && d - dr > 1.5 && !(Math.abs(lean) > 0.04 && (openL || openR))) {
    const e = Math.min(d - 0.5, dr + 4.5),
      wl = w * 0.6;
    slope(
      'iron',
      [
        [0, dr, 3.1],
        [wl, dr, 3.1],
        [wl, e, 2.5],
        [0, e, 2.5],
      ],
      pick(rnd, IRON),
    );
    box(F, wl / 2, 0, -e, wl - 0.1, 2.5, e - dr, wc);
  }
  slope(
    'asphalt',
    [
      [0, dr, 0.02],
      [w, dr, 0.02],
      [w, d, 0.02],
      [0, d, 0.02],
    ],
    [0.9, 0.9, 0.88],
  );
}
