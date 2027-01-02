// The city centre's buildings, drawn on awkward outlines: nothing may be missing, lie far outside its plot or hang at head height.
import { Out } from '../js/street/out.js';
import { nameShop } from '../js/places/auckland-shopnames.js';
import { SETS } from '../js/signs.js';
import { CITY, cityBuilding } from '../js/places/auckland-city.js';

let bad = 0;
const ok = (v, m) => {
  if (!v) {
    bad++;
    console.log('FAIL', m);
  }
};
const SHAPES = {
  box: [[0, 0], [0, -20], [14, -20], [14, 0]],
  slant: [[0, 0], [3, -22], [30, -18], [26, 0]],
  cut: [[0, 0], [0, -30], [24, -30], [24, -2.5], [21.5, 0]],
  ell: [[0, 0], [0, -30], [12, -30], [12, -12], [40, -12], [40, 0]],
  thin: [[0, 0], [0, -25], [4, -25], [4, 0]],
};
for (const [shape, list] of Object.entries(SHAPES))
  for (const city of Object.keys(CITY))
    for (const fl of [1, 2, 5, 9])
      for (const h of [undefined, fl * 3.2, 6.1]) {
        const o = new Out();
        const ring = list.toReversed(); // round the way that city.js gives them, so that walls face out
        const faces = ring.map((a, i) => {
          const b = ring[(i + 1) % ring.length];
          const W = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const [ux, uz] = [(b[0] - a[0]) / W, (b[1] - a[1]) / W];
          return { ox: a[0], oz: a[1], ux, uz, nx: -uz, nz: ux, W };
        });
        const front = faces.find(f => f.oz === 0 && f.uz === 0); // the side at z = 0
        front.main = front.street = 1;
        ok(front.nz > 0.99, `${shape} faces inwards`);
        faces.find(f => f !== front && f.W > 2).street = 1;
        faces.findLast(f => f !== front && !f.street && f.W > 2).party = true;
        const roofs = [];
        const { ox, oz, ux, uz, nx, nz, W } = front;
        const name = `${city} ${shape} ${fl} storeys ${h ?? ''}`;
        cityBuilding(o, { O: [ox, oz], U: [ux, uz], N: [nx, nz], w: W, d: 20, q: { city, fl, h }, faces, roof: y => roofs.push(y) });
        ok(roofs.length === 1 && roofs[0] > fl * 2.9 && roofs[0] < fl * 4.4 + 2.5, `${name}: roof at ${roofs}`);
        const x = ring.map(p => p[0]);
        const z = ring.map(p => p[1]);
        for (const [k, { p }] of Object.entries(o.mesh))
          for (let i = 0; i < p.length; i += 3) {
            const [a, y, c] = [p[i], p[i + 1], p[i + 2]];
            if (!(a > Math.min(...x) - 4.5 && a < Math.max(...x) + 4.5 && c > Math.min(...z) - 4.5 && c < Math.max(...z) + 4.5 && y > -0.5)) {
              ok(false, `${name}: ${k} at ${[a, y, c]}`);
              break;
            }
            if (c > 0.6 && y > 0.6 && y < 2.5 && a > Math.min(...x) && a < Math.max(...x)) {
              ok(false, `${name}: ${k} hangs ${y.toFixed(1)} m over the footpath`);
              break;
            }
          }
        for (const [k, { m }] of Object.entries(o.inst)) ok(m.every(Number.isFinite), `${name}: ${k} has no place`);
        ok((o.inst.glass?.cell.length || 0) >= fl - 1, name + ': no windows');
      }
// a shop in the city is not named after a place by Dominion Road
const street = { anyShops: true };
for (let i = 0; i < 120; i++) nameShop(street, [i * 5.5, 0, (i % 2) * 20], (i * 7) % 39);
for (const q of street.shopNames) {
  const says = SETS.akl[q.kind][q.i][1].join(' ');
  ok(!/dominion|valley road|mount eden|maungawhau|eden dairy/i.test(says), `a shop in the city is called ${says}`);
}
console.log(bad ? `city buildings: ${bad} problems` : 'city buildings ok');
if (bad) process.exit(1);
