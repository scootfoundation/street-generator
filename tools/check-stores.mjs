// Big stores, malls and rows of shops on made-up land: each turns its front to the car park, every board is in the open in front of
// its wall, no name is used twice while others are free, and nothing is drawn far outside the outline.
import { Out } from '../js/street/out.js';
import { store, storeKind } from '../js/retail/store.js';
import { RETAIL, SELLS, designs } from '../js/retail/signs.js';
import { TRADES } from '../js/shops.js';
import { box } from '../js/real/geom.js';

const bad = [];
const rect = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
// outlines run so that their faces look outwards, as city.js has them
const facesOf = ring =>
  ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length],
      W = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / W,
      uz = (b[1] - a[1]) / W;
    return { ox: a[0], oz: a[1], ux, uz, nx: -uz, nz: ux, W };
  });
const STEPPED = [[0, 0], [70, 0], [70, 50], [40, 50], [40, 44], [0, 44]];
const CASES = [
  ['row', rect(0, 0, 54, 15), 7],
  ['big', rect(0, 0, 50, 40), 1],
  ['food', STEPPED, 1],
  ['mall', rect(0, 0, 150, 110), 2],
];
const o = new Out();
CASES.forEach(([kind, shape, least], n) => {
  const east = n * 300,
    ring = shape.map(([x, z]) => [x + east, z]).reverse(),
    deep = Math.max(...shape.map(p => p[1])),
    b = { p: ring, lv: 2, shop: 1, c: box(ring), ...(kind === 'mall' ? { use: 'mall' } : {}), ...(kind === 'food' ? { sells: 'food' } : {}) },
    geo = { bld: [b], roads: [], lots: [{ k: 'parking', p: rect(east - 5, deep + 0.5, 160, 45) }] };
  const R = { where: { nzKit: true }, area: { at: () => 'mall' } };
  const is = storeKind(b, R);
  if (is !== kind) bad.push(`the ${kind} is taken for a ${is}`);
  const from = o.boards?.length || 0,
    faces = facesOf(ring),
    made = store(o, { b, kind, ring, faces, geo });
  const boards = o.boards.slice(from);
  if (boards.length < least) bad.push(`${kind}: ${boards.length} names on it, and not ${least}`);
  for (const q of boards) {
    if (q.nz < 0.9) bad.push(`${kind}: a name looks away from the car park`);
    if (q.z < deep - 7 || q.z > deep + 4) bad.push(`${kind}: a name hangs at ${q.z.toFixed(1)}, and the front is at ${deep}`);
    if (q.y > made.h + 2.5 || q.y < 2.4) bad.push(`${kind}: a name hangs ${q.y.toFixed(1)} m up`);
  }
  for (const k in o.mesh)
    for (let i = 0; i < o.mesh[k].p.length; i += 3) {
      const [x, y, z] = o.mesh[k].p.slice(i, i + 3);
      if (![x, y, z].every(Number.isFinite)) {
        bad.push(`${kind}: ${k} has a corner that is not a number`);
        break;
      }
      if (x > east - 50 && (x < east - 5 || z < -5 || z > deep + 5)) {
        bad.push(`${kind}: ${k} reaches ${x.toFixed(1)}, ${z.toFixed(1)}, outside the building`);
        break;
      }
    }
});
const small = o.boards.filter(q => designs('small').includes(q.i)).map(q => q.i);
if (new Set(small).size < small.length) bad.push('two small shops share a name while others are free');
if (storeKind({ p: rect(0, 0, 50, 40), lv: 2, c: box(rect(0, 0, 50, 40)) }, { where: { nzKit: true }, area: { at: () => 'suburb' } })) bad.push('a big store stands among houses');
for (const s of SELLS) if (!TRADES.some(t => t[0] === s.trade)) bad.push(`no room is drawn for a shop that sells ${s.trade}`);
// letters the cut-down fonts do not have
for (const [, t, [font]] of RETAIL.long) if (/[^A-Z&7 ]|[JX]/.test(t.join(' ')) || (font === 'soft' && /Q/.test(t[0]))) bad.push(`"${t.join(', ')}" has letters that are not in assets/fonts: see tools/sign-fonts.py`);
console.log(bad.length ? [...new Set(bad)].join('\n') : `${CASES.length} stores, ${o.boards.length} names`);
if (bad.length) process.exit(1);
