// The lie of the land. Streets are generated flat; this gives a height for every place, and
// everything is lifted onto it afterwards. Heights are metres relative to the middle of the scene.
import { placeOf } from './real/store.js';
import { onDeck, sunk, underneath } from './street/on-bridge.js';
import { overbridges, risen } from './street/overbridges.js';
import { CELL, SIZE, HEIGHTS } from './places/valley-road-ground.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
const maps = new Map(); // real heights, decoded once per place
/** real ground: a smooth surface through the stored grid, metres above sea level (less geo.heights.base for places read from the map) */
function real(x, z, geo) {
  const src = geo ? geo.heights.rows : HEIGHTS; let map = maps.get(src); if (!map) maps.set(src, map = src.trim().split('\n').map(r => Float32Array.from({ length: SIZE }, (_, i) => parseInt(r.slice(i * 2, i * 2 + 2), 36) / 5)));
  const m = (SIZE - 1) / 2, u = clamp(x / CELL + m, 0, SIZE - 1), v = clamp(z / CELL + m, 0, SIZE - 1), i = Math.floor(u), k = Math.floor(v), B = t => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6], a = B(u - i), b = B(v - k);
  let h = 0; for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) h += a[p] * b[q] * map[clamp(k + q - 1, 0, SIZE - 1)][clamp(i + p - 1, 0, SIZE - 1)]; return h;
}
export const hasRealGround = st => st.lots === 'valley' || !!placeOf(st)?.heights;

/** st.hills: { real: use surveyed heights, climb: metres gained from start to end, crest: metres the middle stands above (or below) the ends } */
export function makeGround(R) {
  const { st, path, L, bl, geo } = R, E0 = -R.ext[0], E1 = L + R.ext[1], h = st.hills || {}, on = (h.real ?? true) && hasRealGround(st), climb = clamp(+h.climb || 0, -40, 40), crest = clamp(+h.crest || 0, -20, 20); if (!on && !climb && !crest && !overbridges(R).length && !underneath(R)) return null;
  const P = []; for (let s = geo ? E0 : 0; s <= (geo ? E1 : L); s += 6) P.push([s, ...path.pos(s, 0)]); const a0 = P[0][0], a1 = geo ? E1 : L, A = path.at(a0), Z = path.at(a1), z0 = on ? real(0, 0, geo) : 0;
  const near = (x, z) => { // distance along the street (running on past its ends) and out from its centre line
    let b = P[0], bd = 1e18; for (const q of P) { const d = (q[1] - x) ** 2 + (q[2] - z) ** 2; if (d < bd) { bd = d; b = q } } let s = b[0]; for (let i = 0; i < 2; i++) { const f = s <= a0 ? A : s >= a1 ? Z : path.at(s), o = s <= a0 ? a0 : s >= a1 ? a1 : s; s = o + (x - f.x) * f.tx + (z - f.z) * f.tz; if (o > a0 && o < a1) s = clamp(s, a0, a1) }
    const f = path.at(s); return [s, Math.hypot(x - f.x, z - f.z)] };
  const made = s => { const t = s / L, e = .5 * (1 - Math.exp(-Math.max(-t, t - 1, 0) / .5)); return climb * (t < 0 ? -e : t > 1 ? 1 + e : t) + crest * Math.exp(-(((t - .5) / .42) ** 2)) };
  const line = s => { let v = made(s); if (on) { let m = 0; for (let d = -24; d <= 24; d += 12) m += real(...path.pos(s + d, 0), geo); v += m / 5 - z0 } return v };
  const land = (x, z) => { const [s, d] = near(x, z); let v = made(s); if (on) v += real(x, z, geo) - z0; const w = 1 - smooth(bl + 3, bl + 48, d); return w > 0 ? v + (line(s) - v) * w * smooth(-300, -220, s) * (1 - smooth(L + 220, L + 300, s)) : v }; // a street is built level from side to side
  const high = risen(R, land, (x, z) => near(x, z)[1], line); // the land rises to bridges over the street
  const raw = sunk(R, high, line), deck = onDeck(R); // and falls where the street is a bridge itself
  // close in, a fine grid, so lookups are quick and the picture, the light and the objects all agree
  const cell = 5, M = bl + 125, xs = [], zs = []; for (let s = -250; s <= L + 250; s += 25) for (const x of [-M, M]) { const p = path.pos(s, x); xs.push(p[0]); zs.push(p[1]) }
  const x0 = Math.floor(Math.min(...xs) / cell) * cell, zz = Math.floor(Math.min(...zs) / cell) * cell, nx = Math.ceil((Math.max(...xs) - x0) / cell) + 1, nz = Math.ceil((Math.max(...zs) - zz) / cell) + 1, data = new Float32Array(nx * nz); for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) data[k * nx + i] = raw(x0 + i * cell, zz + k * cell);
  const low = (x, z) => { const u = (x - x0) / cell, v = (z - zz) / cell; if (!(u >= 0 && v >= 0 && u < nx - 1 && v < nz - 1)) return raw(x, z); const i = u | 0, k = v | 0, f = u - i, g = v - k, o = k * nx + i; return (data[o] * (1 - f) + data[o + 1] * f) * (1 - g) + (data[o + nx] * (1 - f) + data[o + nx + 1] * f) * g };
  const H = deck ? (x, z) => (deck(x, z) ? high(x, z) : low(x, z)) : low;
  const sea = (x, z) => !!(on && geo) && real(x, z, geo) + geo.heights.base < .4;
  return { H, /* under a street that is a bridge */ low, sea, real: !!on, /* metres above sea level at height 0 */ zero: z0 + (on && geo ? geo.heights.base : 0), grad: (x, z) => [(H(x + 2, z) - H(x - 2, z)) / 4, (H(x, z + 2) - H(x, z - 2)) / 4], x0, z0: zz, nx, nz, cell, data,
    /** the land as one sheet: fine by the street, coarse to the horizon */
    sheet() {
      const line = (a, n, far) => { const l = []; for (let v = -far; v < a - 20; v += 40) l.push(v); for (let i = 0; i < n; i++) l.push(a + i * cell); for (let v = a + (n - 1) * cell + 40; v <= far; v += 40) l.push(v); return [-24000, ...l, 24000] }, X = line(x0, nx, 1640), Y = line(zz, nz, 1640), p = [], c = [], ix = [], n = X.length;
      for (const z of Y) for (const x of X) { p.push(x, low(x, z) - .1, z); let g = 0; if (on) g = smooth(.13, .24, Math.hypot(raw(clamp(x, -1600, 1600) + 20, z) - raw(clamp(x, -1600, 1600) - 20, z), raw(x, clamp(z, -1600, 1600) + 20) - raw(x, clamp(z, -1600, 1600) - 20)) / 40) * smooth(160, 320, Math.hypot(x, z)); const w = sea(x, z); w ? c.push(.32, .5, .62) : c.push(1 - g * .45, 1 + g * .12, 1 - g * .55) }
      for (let k = 0; k < Y.length - 1; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) } return { p, c, ix };
    } };
}

const LEVEL = /farhouse|fartower|oak|locust|plane|norfolk|nikau|titoki|pohutukawa|blob|sign|signal|lamp/; // these stand level; anything else tilts with the street
/** lift one instance matrix (16 numbers at k) onto the ground; verticals stay vertical */
export function drape(G, m, k, level) { const x = m[k + 12], z = m[k + 14]; if (!level) { const [a, b] = G.grad(x, z); for (let j = 0; j < 12; j += 4) m[k + j + 1] += a * m[k + j] + b * m[k + j + 2] } m[k + 13] += G.H(x, z) }
export function liftAll(G, o) {
  for (const k in o.mesh) { const p = o.mesh[k].p; for (let i = 0; i < p.length; i += 3) p[i + 1] += G.H(p[i], p[i + 2]) }
  for (const k in o.inst) { const q = o.inst[k], lv = LEVEL.test(k); for (let i = 0; i < q.cell.length; i++) if (q.fix?.has(i)) q.m[i * 16 + 13] += q.fix.get(i); else { if (k === 'farhouse') { const g = G.grad(q.m[i * 16 + 12], q.m[i * 16 + 14]); q.m[i * 16 + 13] -= Math.min(2, Math.hypot(...g) * 5) } drape(G, q.m, i * 16, lv) } }
  for (const p of o.people) p.y += G.H(p.x, p.z);
}
