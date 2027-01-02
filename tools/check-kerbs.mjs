// Every crossing must have a dropped kerb on both sides, and nothing laid on the footpath may sink into it there.
import { sample, resolve, armOf } from '../js/model.js';
import { generate } from '../js/generate.js';
let bad = 0; const fail = m => { bad++; console.log('FAIL', m) };
for (const place of [undefined, 'dominion']) for (const v of ['before', 'after']) {
  const st = sample(place); st.active = v; const R = resolve(st), o = generate(R), name = `${place || 'new york'} ${v}`, H = (x, z) => R.ground ? R.ground.H(x, z) : 0, grid = new Map(), key = (x, z) => Math.floor(x) + ',' + Math.floor(z); let ramps = 0, seen = 0, worst = 0;
  for (const c of R.cross) for (const side of [-1, 1]) { const A = armOf(c, side); if (!A) continue; const x = R.dip.kerb(c, side) + side * 3.5; for (const e of [-1, 1]) { const s = c.s + A.o + e * (A.hw + .03) + A.k * Math.max(0, Math.abs(x) - R.bl), d = R.dip(...R.path.pos(s, x)); ramps++; if (d < .14) fail(`${name}: kerb at ${s.toFixed(1)}, ${x.toFixed(1)} drops only ${(d * 1000).toFixed(0)} mm`) } }
  const corners = (q, i) => [0, 1, 2].map(j => q.p.slice(q.i[i + j] * 3, q.i[i + j] * 3 + 3));
  for (const m of ['flags', 'footseal', 'pavers', 'plaza']) { const q = o.mesh[m]; if (q) for (let i = 0; i < q.i.length; i += 3) { const t = corners(q, i); if (!t.some(p => R.dip(p[0], p[2]))) continue; const X = t.map(p => p[0]), Z = t.map(p => p[2]); for (let x = Math.floor(Math.min(...X)); x <= Math.max(...X); x++) for (let z = Math.floor(Math.min(...Z)); z <= Math.max(...Z); z++) { const k = x + ',' + z; (grid.get(k) || grid.set(k, []).get(k)).push(t) } } }
  for (const m of ['kerb', 'edge', 'tactile', 'tactileY']) { const q = o.mesh[m]; if (q) for (let i = 0; i < q.i.length; i += 3) { if (q.n[q.i[i] * 3 + 1] < .9) continue; const t = corners(q, i), [x, y, z] = [0, 1, 2].map(d => (t[0][d] + t[1][d] + t[2][d]) / 3); if (R.dip(x, z) < .01 || y - H(x, z) < .012) continue;
    for (const [A, B, C] of grid.get(key(x, z)) || []) { const D = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]); if (Math.abs(D) < 1e-9) continue; const u = ((B[2] - C[2]) * (x - C[0]) + (C[0] - B[0]) * (z - C[2])) / D, w = ((C[2] - A[2]) * (x - C[0]) + (A[0] - C[0]) * (z - C[2])) / D; if (u < 0 || w < 0 || u + w > 1) continue; seen++; worst = Math.max(worst, u * A[1] + w * B[1] + (1 - u - w) * C[1] - y); break } } }
  if (worst > .005) fail(`${name}: something lies ${(worst * 1000).toFixed(1)} mm below the footpath at a dropped kerb`); if (!seen) fail(`${name}: nothing to check`); console.log(name, ramps, 'side street ramps,', seen, 'pieces, deepest', Math.max(0, worst * 1000).toFixed(1), 'mm');
  // tyre wear must lie below every channel and kerb: at one height a finished picture shows black gaps
  const heights = (k, up) => {
    const q = o.mesh[k] || { p: [], n: [] };
    const y = [];
    for (let i = 0; i < q.p.length; i += 3) if (q.n[i + 1] > up) y.push(q.p[i + 1] - H(q.p[i], q.p[i + 2]));
    return y;
  };
  const wear = heights('wear', 0.9).reduce((a, b) => Math.max(a, b), -1);
  const kerb = heights('kerb', 0.9).reduce((a, b) => Math.min(a, b), 9);
  if (wear > kerb - 0.0004) fail(`${name}: tyre wear at ${(wear * 1000).toFixed(1)} mm, lowest kerb at ${(kerb * 1000).toFixed(1)} mm`);
}
process.exit(bad ? 1 : 0);
