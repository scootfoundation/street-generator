// Second half of a survey: cuts outlines into wings and packs everything small. node pack.mjs raw.json out.json nz
import fs from 'node:fs';
import { wings } from '../../js/around/wings.js';
import { roadWidth } from '../../js/real/osm.js';
import { thin } from '../../js/real/geom.js';

const [, , from, to, reg] = process.argv,
  raw = JSON.parse(fs.readFileSync(from, 'utf8')),
  far = (x, z) => Math.hypot(x, z),
  i16 = a => Buffer.from(Int16Array.from(a, v => (v << 16) >> 16).buffer).toString('base64'),
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  deltas = P => {
    let x = 0,
      z = 0;
    return P.flatMap(p => {
      const a = Math.round(p[0] * 5),
        b = Math.round(p[1] * 5),
        d = [a - x, b - z];
      [x, z] = [a, b];
      return d;
    });
  };
const B = [],
  T = [];
let n = 0;
for (const b of raw.bld) {
  const w = wings(b.p);
  if (!w || w.area < 14 || (far(w.x, w.z) > 700 && w.area < 40)) continue;
  n++;
  // a hipped roof has a quarter of its area below 13% of its rise and 92% below 72% of it
  const main = w.parts.reduce((m, p) => Math.max(m, Math.min(p[2], p[3])), 0),
    big = w.area > 420 || /commercial|retail|industrial|school|university|hospital|warehouse/.test(b.t),
    rise = clamp((b.hi - b.lo) / 0.58, 0, (main / 2) * (big ? 0.3 : 0.85)),
    flat = b.hi - b.lo < 0.7 || main > 34,
    eave = Math.max(2.3, flat ? b.mid : b.lo - 0.13 * rise),
    [r, g, c] = b.c.map(v => Math.min(238, v));
  B.push(Math.round(w.x * 10), Math.round(w.z * 10), Math.round(Math.atan2(w.s, w.c) * 1e4), Math.round(eave * 10), flat ? 0 : Math.round(rise * 20), r | (g << 8), c | ((big ? 1 : 0) << 8), w.parts.length);
  for (const p of w.parts) B.push(...p.map(v => Math.round(v * 10)));
}
for (const [x, z, h, r, R, G, L] of raw.trees) {
  if (far(x, z) > 900 && h < 4) continue;
  const tone = (R + G + L) / 3 / 84, // against the usual tree of that photo
    warm = R / Math.max(1, G) / 0.84;
  T.push(Math.round(x * 10), Math.round(z * 10), Math.round(clamp(h, 1, 60) * 4) | (Math.round(clamp(r * 10, 10, 250)) << 8), Math.round(clamp(tone, 0.5, 1.8) * 100) | (Math.round(clamp(warm, 0.7, 1.5) * 100) << 8));
}
const kind = t => (t.highway === 'service' ? 'svc' : t.highway === 'pedestrian' ? 'ped' : t.highway === 'cycleway' ? 'path' : 'car'),
  out = {
    v: 1,
    reg,
    half: 1700,
    credit: 'Roofs, heights and trees measured from LiDAR and aerial photos, LINZ and Auckland Council, CC BY 4.0. Streets and outlines (c) OpenStreetMap contributors, ODbL',
    roads: raw.roads.map(r => [kind(r.t), Math.round(roadWidth(r.t) * 10), deltas(thin(r.p, 0.3))]),
    land: raw.land.map(l => [l.k, deltas(thin([...l.p, l.p[0]], 0.5).slice(0, -1))]).filter(l => l[1].length > 4),
    trees: i16(T),
    bld: i16(B),
  };
fs.writeFileSync(to, JSON.stringify(out));
console.log(n, 'buildings', T.length / 4, 'trees', (fs.statSync(to).size / 1024) | 0, 'KB');
