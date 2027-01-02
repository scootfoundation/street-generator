// Walls that stand up past a roof must be solid from every side. Walls are drawn one-sided, so one with no inner face, or
// left out because the building next door was thought to hide it, leaves its coping hanging in the air.
// A level line drawn across the building just under its top must come out of the first wall again before it has gone far.
import { Out } from '../js/street/out.js';
import { aklBuild } from '../js/places/auckland-buildings.js';
import { building } from '../js/buildings.js';
import { rng } from '../js/model.js';

const W = 12;
const D = 18;
const DROP = 0.29; // below the top of the front wall, above the roof
const THICK = 0.9; // the thickest such wall, with its mouldings

/** the faces along the line p + t·(dx, dz) at height y, nearest first: how far along, and whether the line goes in or comes out */
function crossings(out, px, pz, dx, dz, y) {
  const hits = [];
  for (const { p, n, i } of Object.values(out.mesh))
    for (let k = 0; k < i.length; k += 3) {
      const ids = [i[k] * 3, i[k + 1] * 3, i[k + 2] * 3];
      // the triangle seen along the line: how far across it and how far up
      const [a, b, c] = ids.map(j => [(p[j] - px) * dz - (p[j + 2] - pz) * dx, p[j + 1] - y]);
      const cross = (u, v) => u[0] * v[1] - u[1] * v[0];
      const s = [cross(b, c), cross(c, a), cross(a, b)];
      if (!(s.every(v => v > 0) || s.every(v => v < 0))) continue;
      const all = s[0] + s[1] + s[2];
      const t = ids.reduce((q, j, e) => q + (((p[j] - px) * dx + (p[j + 2] - pz) * dz) * s[e]) / all, 0);
      const facing = n[ids[0]] * dx + n[ids[0] + 2] * dz;
      if (Math.abs(facing) > 0.01) hits.push({ t, into: facing < 0 });
    }
  return hits.sort((a, b) => a.t - b.t);
}

/** seen from the start of the line, is there nothing behind the face of the first wall? */
function open(hits) {
  const first = hits.find(h => h.into);
  return !!first && !hits.some(h => !h.into && h.t > first.t && h.t < first.t + THICK);
}

let bad = 0;
let tried = 0;
function test(name, out) {
  const y = out.boxes[0].h - DROP;
  const holes = [];
  for (const u of [0.12, 0.231, 0.618, 0.829]) {
    const x = W * u;
    const z = -out.deep * u;
    const look = (from, px, pz, dx, dz) => open(crossings(out, px, pz, dx, dz, y)) && holes.push(from);
    look(`the front, ${x.toFixed(1)} m along`, x, 9, 0.0007, -1);
    look(`the left, ${-z.toFixed(1)} m back`, -9, z, 1, 0.0007);
    look(`the right, ${-z.toFixed(1)} m back`, W + 9, z, -1, 0.0007);
  }
  tried++;
  if (!holes.length) return;
  bad++;
  console.log('FAIL', name, 'is hollow at the roof edge, seen from', holes.join(', '));
}

const O = [0, 0];
const U = [1, 0];
const N = [0, 1];

for (const style of ['plaster', 'brick', 'deco', 'infill', 'flats'])
  for (const fl of [1, 2, 3])
    for (const [openL, openR] of [
      [false, false],
      [true, false],
      [false, true],
    ]) {
      const out = new Out();
      const q = { akl: 1, k: 'shops', style, fl, n: 2, shop: true };
      aklBuild(out, { O, U, N, w: W, d: D, q, rnd: rng(7), openL, openR, k: 0 });
      out.deep = 10; // the shallowest of these is 11 m
      test(`Auckland ${style}, ${fl} floors${openL ? ', open on the left' : openR ? ', open on the right' : ''}`, out);
    }

// a building on an outline from the map, with a neighbour on both sides
const ring = [
  [0, 0],
  [W, 0],
  [W, -D],
  [0, -D],
];
for (const k of building.kinds) {
  const out = new Out();
  const faces = ring.map((a, i) => {
    const b = ring[(i + 1) % 4];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / l;
    const uz = (b[1] - a[1]) / l;
    return { ox: a[0], oz: a[1], ux, uz, nx: -uz, nz: ux, W: l, street: !i, main: !i, party: i % 2 === 1, hide: i % 2 === 1 };
  });
  building(out, { O, U, N, w: W, d: D, q: { k, fl: 4, shop: true }, rnd: rng(7), faces, roof: () => {} });
  out.deep = D;
  test(`${k} between neighbours`, out);
}

console.log(bad ? `roof edges: ${bad} of ${tried} buildings are open` : `roof edges: ${tried} buildings ok`);
process.exit(bad ? 1 : 0);
