// The wooden houses behind the shops, with their gardens and sheds.
import { rod } from '../lightrail.js';
import { corrugated } from '../solids.js';
import { BOARD, BRICK, IRON, SIGN, WHITE, kit, pick } from './auckland-kit.js';

export const house = (o, a) => o.seat(a, () => villa(o, a), true);
export function villa(o, { O, U, N, w, d, rnd, set = 3.6, garden = 1 }) {
  const ins = 1.1,
    W = w - 2 * ins,
    dd = garden ? 10.5 + rnd() * 2 : d,
    p = [O[0] + U[0] * ins - N[0] * set, O[1] + U[1] * ins - N[1] * set],
    K = kit(o, p, U, N, W, dd),
    { F, R, L, B, quad, inst, box, slope, P } = K,
    c = pick(rnd, BOARD),
    t = WHITE,
    iron = pick(rnd, IRON),
    h = 3.9,
    v0 = 0.55,
    flip = rnd() < 0.5,
    bw = W * 0.42,
    X = u => (flip ? W - u : u),
    bay = 1.5;
  o.boxes.push({ x: p[0], z: p[1], ux: U[0], uz: U[1], w: W, d: dd, h: 4.8, c: c.map(v => v * 0.72 + 0.03) });
  for (const [f, l] of [
    [F, W],
    [R, dd],
    [L, dd],
    [B, W],
  ]) {
    quad('weather', f, 0, 0, l, h, 0, c);
    box(f, l / 2, h - 0.28, 0, l + 0.1, 0.26, 0.06, t);
    for (const u of [0.06, l - 0.06]) box(f, u, 0, 0, 0.12, h, 0.04, t);
  }
  const win = (f, u, n, ww = 0.95) => {
    inst('win', f, u, 1.25, n + 0.02, ww, 1.9, 1, t);
    inst('glass', f, u, 1.25, n + 0.05, ww - 0.06, 1.84, 1, [1, 1, 1], (rnd() * 16) | 0);
    box(f, u, 1.13, n, ww + 0.25, 0.12, 0.14, t);
    box(f, u, 3.15, n, ww + 0.3, 0.14, 0.12, t);
  };
  for (const f of [R, L]) for (const u of [2.6, 6.4]) win(f, u, 0);
  win(B, W * 0.3, 0);
  win(B, W * 0.7, 0);
  // gabled bay beside a front verandah
  box(F, X(bw / 2), 0, 0, bw, h, bay, c);
  for (const g of [-0.55, 0.55]) win(F, X(bw / 2) + g, bay);
  slope(
    'iron',
    [
      [X(bw / 2), 3.4, h + 2.1],
      [X(bw / 2), -bay - 0.35, h + 2.1],
      [X(-0.3), -bay - 0.35, h - 0.05],
      [X(-0.3), 3.4, h - 0.05],
    ],
    iron,
  );
  slope(
    'iron',
    [
      [X(bw / 2), 3.4, h + 2.1],
      [X(bw / 2), -bay - 0.35, h + 2.1],
      [X(bw + 0.3), -bay - 0.35, h - 0.05],
      [X(bw + 0.3), 3.4, h - 0.05],
    ],
    iron,
  );
  inst('triped', F, X(bw / 2), h - 0.05, bay + 0.02, bw + 0.1, 2, 0.06, c);
  inst('tririm', F, X(bw / 2), h - 0.05, bay + 0.1, bw + 0.5, 2.15, 0.12, t);
  slope(
    'iron',
    [
      [X(bw), 0.1, 3.5],
      [X(W), 0.1, 3.5],
      [X(W), -1.75, 2.75],
      [X(bw), -1.75, 2.75],
    ],
    iron,
  );
  box(F, X((bw + W) / 2), v0 - 0.15, 0, W - bw, 0.14, 1.7, [0.5, 0.45, 0.38]);
  for (const u of [bw + 0.1, (bw + W) / 2, W - 0.06]) box(F, X(u), 0, 1.6, 0.11, 2.75, 0.11, t);
  box(F, X((bw + W) / 2), 2.5, 1.62, W - bw, 0.22, 0.05, t);
  inst('door', F, X(bw + 1), v0, 0, 1, 1, 1, pick(rnd, SIGN));
  win(F, X(W - 1.3), 0);
  // hipped roof
  const e = 0.45,
    r = Math.min(W, dd) * 0.42,
    hp = h + 2.75,
    a = [-e, -e, h - 0.05],
    b = [W + e, -e, h - 0.05],
    g = [W + e, dd + e, h - 0.05],
    k = [-e, dd + e, h - 0.05],
    m =
      W < dd
        ? [
            [W / 2, r, hp],
            [W / 2, dd - r, hp],
          ]
        : [
            [r, dd / 2, hp],
            [W - r, dd / 2, hp],
          ];
  if (W < dd) {
    slope('iron', [a, b, m[0]], iron);
    slope('iron', [b, g, m[1], m[0]], iron);
    slope('iron', [g, k, m[1]], iron);
    slope('iron', [k, a, m[0], m[1]], iron);
  } else {
    slope('iron', [a, b, m[1], m[0]], iron);
    slope('iron', [b, g, m[1]], iron);
    slope('iron', [g, k, m[0], m[1]], iron);
    slope('iron', [k, a, m[0]], iron);
  }
  box(F, W * 0.7, h + 0.6, -dd * 0.4, 0.6, 2.9, 0.9, BRICK[1]);
  if (!garden) return;
  // front garden
  const gk = kit(o, O, U, N, w, d);
  gk.slope(
    'grass',
    [
      [0, 0, 0.06],
      [w, 0, 0.06],
      [w, d, 0.06],
      [0, d, 0.06],
    ],
    [1, 1, 1],
  );
  for (let u = 0.3; u < w; u += 0.8)
    if (Math.abs(u - w * 0.6) > 0.7) {
      const q = gk.P(gk.F, u, 0.05, -0.45);
      o.at(rnd() < 0.5 ? 'bushA' : 'bushB', q[0], q[1], q[2], 1, 0, [1, 0.9, 1], [0.8, 0.95, 0.7]);
    }
}

/** one wall of a larger building: wall panels with open joints, a plinth, roller doors or a strip of windows, pipes and a lighter upper cladding */
export function shed(o, { P, box, inst, quad }, f, l, h, c, r) {
  const n = Math.max(1, Math.round(l / 5.5)),
    w = l / n,
    z = r(),
    clad = z < 0.45,
    top = clad ? h * 0.58 : h,
    grey = [0.3, 0.31, 0.32],
    door = [
      [0.5, 0.52, 0.53],
      [0.13, 0.2, 0.28],
      [0.42, 0.42, 0.38],
    ][(z * 99) % 3 | 0];
  box(
    f,
    l / 2,
    -0.3,
    0,
    l,
    0.65,
    0.05,
    c.map(v => v * 0.55),
  );
  if (clad) {
    const k = c.map(v => v * 0.55 + 0.16);
    corrugated(o, 'sheet', f, 0.04, l - 0.04, [0.05, h - 0.16], [0.05, top], () => k, {
      pitch: 0.25,
      amp: 0.025,
      rows: 1,
    });
    box(f, l / 2, top - 0.06, 0, l, 0.1, 0.1, grey);
  }
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) * w,
      k = r();
    if (i)
      box(
        f,
        i * w,
        0.35,
        -0.02,
        0.035,
        top - 0.5,
        0.03,
        c.map(v => v * 0.3),
      );
    if (k < 0.24 && l > 9) {
      const W = Math.min(3.4, w - 1.2),
        H = Math.min(3.1, top - 0.5);
      box(f, u, 0, 0, W + 0.3, H + 0.18, 0.03, grey);
      for (let y = 0.02; y < H - 0.1; y += 0.24) box(f, u, y, 0.01, W, 0.22, 0.045, door);
      box(
        f,
        u,
        H - 0.05,
        0,
        W + 0.2,
        0.3,
        0.28,
        door.map(v => v * 0.8),
      );
    } else if (k < 0.6) {
      const W = Math.min(2.4, w - 1),
        y = clad ? 1.3 : h * 0.52,
        H = Math.min(1.15, top - y - 0.25);
      if (H > 0.5) {
        box(f, u, y - 0.07, 0, W + 0.2, 0.07, 0.1, grey);
        inst('win2', f, u, y, 0.0, W, H, 1, [0.42, 0.43, 0.44]);
        inst('glass', f, u, y, 0.03, W - 0.06, H - 0.06, 1, [1, 1, 1], (r() * 16) | 0);
      }
    }
    if (i % 2) {
      const x = i * w + 0.35;
      rod(o, P(f, x, 0, 0.09), P(f, x, h - 0.35, 0.09), 0.05, grey);
      box(f, x, h - 0.45, 0, 0.28, 0.26, 0.2, grey);
    }
  }
}
