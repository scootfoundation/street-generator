// Where trees stand when nobody has counted them: in back gardens, along side streets and thickly in parks, until the
// share of the land a region usually has under trees is reached. No renderer.
import { inside } from '../real/geom.js';

const hash = (x, z) => {
  const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
/** smooth noise, 0 to 1 */
export function drift(x, z, size) {
  const u = x / size,
    v = z / size,
    i = Math.floor(u),
    k = Math.floor(v),
    f = (u - i) ** 2 * (3 - 2 * (u - i)),
    g = (v - k) ** 2 * (3 - 2 * (v - k)),
    a = hash(i, k) + (hash(i + 1, k) - hash(i, k)) * f,
    b = hash(i, k + 1) + (hash(i + 1, k + 1) - hash(i, k + 1)) * f;
  return a + (b - a) * g;
}

const ROOF = 1, ROAD = 2, TREE = 4, PARK = 8, WOOD = 16, BARE = 32;

/** a grid of one-metre squares saying what is where */
function survey(rec) {
  const H = rec.half,
    n = 2 * H,
    g = new Uint8Array(n * n);
  const block = (x0, x1, z0, z1, bit, test) => {
    for (let k = Math.max(0, Math.floor(z0 + H)); k <= Math.min(n - 1, z1 + H); k++)
      for (let i = Math.max(0, Math.floor(x0 + H)); i <= Math.min(n - 1, x1 + H); i++) if (test(i - H + 0.5, k - H + 0.5)) g[k * n + i] |= bit;
  };
  for (const b of rec.bld)
    for (const [u, v, w, d] of b.parts) {
      const x = b.x + b.c * u - b.s * v,
        z = b.z + b.s * u + b.c * v,
        r = Math.hypot(w, d) / 2 + 1;
      block(x - r, x + r, z - r, z + r, ROOF, (a, c) => {
        const p = a - x,
          q = c - z;
        return Math.abs(p * b.c + q * b.s) < w / 2 + 0.8 && Math.abs(-p * b.s + q * b.c) < d / 2 + 0.8;
      });
    }
  for (const r of rec.roads)
    for (let i = 1; i < r.p.length; i++) {
      const [a, b] = [r.p[i - 1], r.p[i]],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        l2 = dx * dx + dz * dz || 1,
        w = r.w / 2 + (r.k === 'car' ? 0.6 : 0.2);
      block(Math.min(a[0], b[0]) - w, Math.max(a[0], b[0]) + w, Math.min(a[1], b[1]) - w, Math.max(a[1], b[1]) + w, ROAD, (x, z) => {
        const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
        return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < w;
      });
    }
  for (const l of rec.land) {
    const xs = l.p.map(p => p[0]),
      zs = l.p.map(p => p[1]),
      bit = { wood: WOOD, park: PARK, water: ROAD, parking: BARE, paved: BARE }[l.k];
    if (bit) block(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), bit, (x, z) => inside(l.p, x, z));
  }
  return { g, n, H };
}

/** adds trees to rec.trees until L.canopy of the open land is covered */
export function plant(rec, L, rnd) {
  const { g, n, H } = survey(rec),
    at = (x, z) => {
      const i = Math.floor(x + H),
        k = Math.floor(z + H);
      return i < 0 || k < 0 || i >= n || k >= n ? 255 : g[k * n + i];
    };
  /** share of a disc taken by any of these */
  const share = (x, z, r, bits) => {
    let c = 0;
    for (let a = 0; a < 8; a++) c += at(x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r) & bits ? 1 : 0;
    return c / 8;
  };
  let open = 0,
    done = 0;
  for (let k = 2; k < n; k += 4) for (let i = 2; i < n; i += 4) if (!(g[k * n + i] & (ROOF | ROAD | BARE)) && Math.hypot(i - H, k - H) < H) open += 16;
  const cover = (x, z, r) => {
    for (let k = Math.floor(z - r); k <= z + r; k++)
      for (let i = Math.floor(x - r); i <= x + r; i++) {
        if (Math.hypot(i + 0.5 - x, k + 0.5 - z) > r || Math.abs(i) >= H || Math.abs(k) >= H) continue;
        const q = (k + H) * n + i + H;
        if (!(g[q] & TREE)) {
          g[q] |= TREE;
          if (!(g[q] & (ROOF | ROAD | BARE))) done++;
        }
      }
  };
  const put = (x, z, h, r) => {
    rec.trees.push({ x, z, h, r, tone: 0.8 + rnd() * 0.45, warm: 0.92 + rnd() * 0.2 });
    cover(x, z, r);
  };
  for (const t of rec.trees) cover(t.x, t.z, t.r);
  for (const r of rec.roads) {
    // a street either has trees or has none, the whole way
    if (r.k !== 'car' || hash(r.p[0][0], r.p[0][1]) > L.canopy * 1.7) continue;
    for (let i = 1; i < r.p.length; i++) {
      const [a, b] = [r.p[i - 1], r.p[i]],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let u = 5; u < l; u += 11 + rnd() * 5)
        for (const e of [-1, 1]) {
          if (rnd() < 0.3) continue;
          const o = (r.w / 2 + 1.6) * e,
            x = a[0] + ((b[0] - a[0]) * u) / l - ((b[1] - a[1]) / l) * o,
            z = a[1] + ((b[1] - a[1]) * u) / l + ((b[0] - a[0]) / l) * o,
            R = 2.2 + rnd() * 2;
          if (at(x, z) & (ROOF | ROAD) || share(x, z, 2, ROOF)) continue;
          put(x, z, L.tall * (0.75 + rnd() * 0.5), R);
        }
    }
  }
  for (let t = 0, most = open / 9; t < most && done < open * L.canopy; t++) {
    const a = rnd() * 6.283,
      d = Math.sqrt(rnd()) * H,
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      q = at(x, z);
    if (q & (ROOF | ROAD | TREE)) continue;
    const thick = q & WOOD ? 1 : q & PARK ? (drift(x, z, 38) > 0.58 ? 0.9 : 0.03) : q & BARE ? 0.03 : 0.15 + 0.85 * drift(x, z, 55);
    if (rnd() > thick) continue;
    let r = 2 + 4.6 * rnd() ** 1.3 * (q & (WOOD | PARK) ? 1.35 : 1);
    while (r > 1.3 && share(x, z, r * 0.7, ROOF | ROAD) > 0.25) r *= 0.8; // crowns hang a little way over roofs and footpaths
    if (r < 1.5) continue;
    put(x, z, Math.max(2.4, L.tall * (0.35 + 0.17 * r) * (0.85 + rnd() * 0.4)), r);
  }
}
