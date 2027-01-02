// Which building goes on a plot where nothing is known, and who draws each kind.
import { kit } from './auckland-kit.js';
import { shops } from './auckland-shops.js';
import { villa } from './auckland-villas.js';

export function aklPick(cfg, r, corner) {
  if (cfg.mix === 'aklvilla') return { akl: 1, k: 'villa', w: 11.5 + r() * 3.5, fl: 1 };
  const x = r(),
    u = 4.7 + r() * 1.1,
    n = corner ? 3 : 2 + ((r() * 3) | 0);
  if (x < 0.5 || corner)
    return { akl: 1, k: 'shops', w: n * u, n, fl: 2, style: r() < 0.6 ? 'plaster' : 'brick' };
  if (x < 0.66) return { akl: 1, k: 'shops', w: n * u, n, fl: 2, style: 'deco' };
  if (x < 0.84)
    return {
      akl: 1,
      k: 'shops',
      w: (1 + ((r() * 2) | 0)) * u,
      n: 0,
      fl: 1,
      style: r() < 0.5 ? 'plaster' : 'deco',
    };
  if (x < 0.93 || cfg.max < 3) return { akl: 1, k: 'shops', w: 2 * u + 1, n: 2, fl: 2, style: 'infill' };
  return { akl: 1, k: 'shops', w: 15 + r() * 4, n: 3, fl: Math.min(cfg.max, 4), style: 'flats' };
}

export function aklBuild(o, a) {
  a.q.k === 'villa' ? villa(o, a) : a.q.style === 'yard' ? yard(o, a) : shops(o, a);
}

/** a gap in the shops: asphalt, a low wall and parked cars */
function yard(o, { O, U, N, w, d, rnd }) {
  const { F, P, box, slope } = kit(o, O, U, N, w, d);
  {
    const n = o.G ? Math.ceil(w / 5) : 1,
      m = o.G ? Math.ceil(d / 5) : 1;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = (w * i) / n,
          b = (w * (i + 1)) / n,
          e = (d * j) / m,
          f = (d * (j + 1)) / m;
        slope(
          'asphalt',
          [
            [a, e, 0.03],
            [b, e, 0.03],
            [b, f, 0.03],
            [a, f, 0.03],
          ],
          [1, 1, 1],
        );
      }
  }
  const wall = (u, n, W, h, t, c) => {
    box(F, u, 0, n, W, h, t, c);
    box(
      F,
      u,
      h,
      n - 0.03,
      W + 0.04,
      0.07,
      t + 0.06,
      c.map(v => v * 0.85),
    );
    const k = Math.max(1, Math.round(W / 3));
    for (let i = 0; i <= k; i++) {
      const x = u - W / 2 + 0.15 + ((W - 0.3) * i) / k;
      box(F, x, 0, n - 0.04, 0.28, h + 0.1, t + 0.08, c);
      box(
        F,
        x,
        h + 0.1,
        n - 0.07,
        0.34,
        0.06,
        t + 0.14,
        c.map(v => v * 0.85),
      );
    }
  }; // capped block wall with piers
  if (w > 6) wall(w * 0.32, -0.3, w * 0.6, 0.68, 0.2, [0.5, 0.49, 0.46]);
  wall(w / 2, -d + 0.2, w, 2.1, 0.15, [0.44, 0.42, 0.38]);
  if (w > 6)
    for (let u = 1.6; u < w - 1; u += 2.7)
      if (rnd() < 0.75) {
        const p = P(F, u, 0, -9),
          c = rnd() * 0.7 + 0.06;
        o.at(rnd() < 0.5 ? 'suv' : 'sedan', p[0], 0.03, p[2], N[0], N[1], 1, [c, c, c * 1.03]);
      }
  if (w > 6)
    for (const u of [w * 0.2, w * 0.75]) {
      const p = P(F, u, 0, -16);
      o.at('titoki', p[0], 0, p[2], 1, 0, 0.8, [1, 1, 1]);
    }
}
