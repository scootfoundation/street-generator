// Industrial sheds on awkward outlines: the roof covers the whole building and no more, walls meet it, nothing lies far
// outside or hangs at head height, and every kind of shed turns up.
import { Out } from '../js/street/out.js';
import { area } from '../js/real/geom.js';
import { rng } from '../js/model.js';
import { SHEDS, industrial } from '../js/places/auckland-sheds.js';
import { roofOver, underRoof } from '../js/places/auckland-shed-shape.js';

const bad = new Set();
const ok = (v, m) => v || bad.add(m);
const SHAPES = {
  unit: [[0, 0], [0, -18], [12, -18], [12, 0]],
  row: [[0, 0], [0, -22], [48, -22], [48, 0]],
  barn: [[0, 0], [0, -95], [70, -95], [70, 0]],
  slant: [[0, 0], [9, -52], [60, -46], [52, 0]],
  ell: [[0, 0], [0, -60], [26, -60], [26, -24], [80, -24], [80, 0]],
  steps: [[0, 0], [0, -40], [20, -40], [20, -52], [45, -52], [45, -9], [33, -9], [33, 0]],
};
const seen = new Set();
for (const [shape, drawn] of Object.entries(SHAPES)) {
  const ring = drawn.slice().reverse(); // the way round that city.js gives them: walls look outwards
  const A = Math.abs(area(ring)),
    X = ring.map(p => p[0]),
    Z = ring.map(p => p[1]);
  const faces = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length],
      W = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / W,
      uz = (b[1] - a[1]) / W;
    return { ox: a[0], oz: a[1], ux, uz, nx: -uz, nz: ux, W };
  });
  for (let seed = 0; seed < 30; seed++) {
    const o = new Out(),
      name = `${shape} ${seed}`,
      side = seed % 3 ? 900 : 4000, // an old area, or a new one
      R = { geo: { bld: [{ p: [[0, 0], [side / 10, 0], [side / 10, 10], [0, 10]] }] } };
    const got = industrial(o, R, { lv: 1 }, { ring, faces, stand: f => f(), r: rng(seed * 77 + 5), dist: 10, road: f => (f.nz > 0.5 ? 12 : 60), blocked: f => f.nx < -0.9 });
    ok(got?.front.nz > 0.5, `${name}: its front is not on the street`);
    if (!got) continue;
    seen.add(got.plan.kind + ' ' + got.plan.roof);
    for (const [k, { p, i, n }] of Object.entries(o.mesh)) {
      ok(p.every(Number.isFinite), `${name}: ${k} has no place`);
      for (let j = 0; j < p.length; j += 3) {
        const [x, y, z] = [p[j], p[j + 1], p[j + 2]];
        ok(x > Math.min(...X) - 3 && x < Math.max(...X) + 3 && z > Math.min(...Z) - 3 && z < Math.max(...Z) + 3 && y > -0.5 && y < 22, `${name}: ${k} lies outside`);
        ok(!(z > 0.7 && y > 1.2 && y < 2.3), `${name}: ${k} hangs at head height`);
      }
      if (k !== 'iron') continue;
      let over = 0; // what the roof covers, seen from above
      for (let j = 0; j < i.length; j += 3) {
        if (n[i[j] * 3 + 1] < 0.5 || p[i[j] * 3 + 1] < 3) continue;
        const [a, b, c] = [i[j], i[j + 1], i[j + 2]].map(q => [p[q * 3], p[q * 3 + 2]]);
        over += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
      }
      ok(over > A * 0.995 && over < A * 1.12, `${name}: the roof covers ${over | 0} m² of ${A | 0}`);
    }
  }
  for (const kind of ['gable', 'saw', 'flat']) {
    const roof = roofOver(ring, kind, { span: kind === 'saw' ? 7.5 : 17, pitch: 0.2 });
    for (const f of faces) {
      const top = underRoof(f, roof, 6);
      ok(top[0][0] === 0 && Math.abs(top.at(-1)[0] - f.W) < 1e-6, `${shape} ${kind}: a wall stops short`);
      for (let i = 1; i < top.length; i++) {
        const [a, b] = [top[i - 1], top[i]];
        ok(b[0] >= a[0] - 1e-6, `${shape} ${kind}: a wall doubles back`);
        if (b[0] - a[0] < 0.5) continue;
        const u = (a[0] + b[0]) / 2,
          y = 6 + roof.at(f.ox + f.ux * u, f.oz + f.uz * u);
        ok(Math.abs(y - (a[1] + b[1]) / 2) < 0.05, `${shape} ${kind}: a wall misses the roof by ${Math.abs(y - (a[1] + b[1]) / 2).toFixed(2)} m`);
      }
    }
  }
}
for (const k in SHEDS) ok([...seen].some(s => s.startsWith(k)), `no shed of kind ${k}`);
ok([...seen].some(s => s.endsWith('saw')), 'no saw-tooth roof');
for (const m of [...bad].slice(0, 12)) console.log('FAIL', m);
console.log(bad.size ? `sheds: ${bad.size} problems` : `sheds ok: ${[...seen].sort().join(', ')}`);
if (bad.size) process.exit(1);
