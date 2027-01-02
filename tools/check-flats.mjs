// Long homes in a suburb are drawn as what they are: brick units, flats with balconies or a row of townhouses, and a school is left alone.
import { flatBlock, flatKind } from '../js/places/homes/flats.js';
import { Out } from '../js/street/out.js';
import { box } from '../js/real/geom.js';

const bad = [];
const ok = (what, yes) => yes || bad.push(what);
const R = { geo: {}, where: { nz: true }, area: { at: () => 'suburb', kind: 'suburb' } };
const ring = (w, d) => [[0, 0], [w, 0], [w, d], [w / 2, d], [w / 2, d - 1], [0, d - 1]];
const kind = (b, w, d, r = R) => flatKind(r, b, box(ring(w, d)), w * d);

ok('a terrace is not townhouses', kind({ lv: 2, home: 1 }, 50, 11) === 'row');
ok('apartments are not flats', kind({ lv: 3, use: 'flats' }, 40, 14) === 'flats');
ok('a long single storey is not units', kind({ lv: 1 }, 40, 12) === 'units');
ok('a house is drawn as flats', !kind({ lv: 2, home: 1 }, 15, 12));
ok('a school is drawn as flats', !kind({ lv: 2 }, 50, 40));
ok('shops are drawn as flats', !kind({ lv: 2, shop: 1 }, 50, 12));
ok('an office is drawn as flats', !kind({ lv: 2, use: 'office' }, 50, 12));
ok('flats of a suburb are drawn in the centre', !kind({ lv: 3, use: 'flats' }, 40, 14, { ...R, area: { at: () => 'centre', kind: 'centre' } }));

for (const [k, lv] of [['units', 1], ['flats', 3], ['flats', 5], ['row', 2], ['row', 3]])
  for (let i = 0; i < 6; i++) {
    const at = [i * 137.3, i * 61.7],
      P = ring(44, 12).map(p => [p[0] + at[0], p[1] + at[1]]),
      faces = P.map((a, j) => {
        const q = P[(j + 1) % P.length],
          W = Math.hypot(q[0] - a[0], q[1] - a[1]),
          [ux, uz] = [(q[0] - a[0]) / W, (q[1] - a[1]) / W];
        return { ox: a[0], oz: a[1], ux, uz, nx: uz, nz: -ux, W };
      }),
      o = new Out();
    const made = flatBlock(o, { b: { c: box(P), lv }, kind: k, ring: P, faces, road: f => (f.nz < -0.7 ? 8 : 40), open: () => true, roof: () => {}, near: true });
    const count = n => (o.inst[n]?.m.length || 0) / 16,
      say = t => `${k} of ${lv}: ${t}`;
    ok(say('no front doors'), count('door') >= 4);
    ok(say('no windows'), count('aluwin') + count('aluwin1') > 10 && count('glass') === count('aluwin') + count('aluwin1'));
    ok(say('balconies'), lv > 1 ? count('balcony') > 2 : !count('balcony'));
    ok(say(`${made.h} m high`), made.h > lv * 2.6 && made.h < lv * 3 + 1.5);
    for (const q of [...Object.values(o.mesh).map(m => [m.p, 3, 0]), ...Object.values(o.inst).map(m => [m.m, 16, 12])])
      for (let j = 0; j < q[0].length; j += q[1]) {
        const [x, y, z] = q[0].slice(j + q[2], j + q[2] + 3);
        if (!(x > at[0] - 2 && x < at[0] + 46 && z > at[1] - 2 && z < at[1] + 14 && y > -1.3 && y < made.h + 3)) ok(say('a part is out of place'), false);
      }
  }
if (bad.length) {
  console.log([...new Set(bad)].join('\n'));
  process.exit(1);
}
console.log('units, flats and townhouses ok');
