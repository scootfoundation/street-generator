// Every landmark must turn into sound surfaces of about the right height, and the Sky Tower must stand where it does.
import { readFileSync, readdirSync } from 'node:fs';
import { shape, fetchLandmarks, landmarks, skyline, siteOf } from '../js/real/landmarks.js';
import { resolve, sample } from '../js/model.js';
import { generate } from '../js/generate.js';
import { ownModel } from '../js/landmarks/own.js';
import { sortLit } from '../js/landmarks/floodlit.js';
const dir = new URL('../assets/landmarks/', import.meta.url), read = f => JSON.parse(readFileSync(new URL(f, dir), 'utf8')), bad = []; let n = 0, tris = 0;
const index = read('index.json'); for (const f of readdirSync(dir)) if (f !== 'index.json' && !index.includes(f.slice(0, -5))) bad.push(f + ' is not in the index');
for (const c of index) for (const [name, lat, lon, h, e, s, parts] of read(c + '.json')) {
  const o = {}; n++; shape(o, { x: 0, z: 0, parts }, 0); let top = 0, t = 0; for (const k in o) { const m = o[k], v = m.p.length / 3; t += m.i.length / 3; if (m.p.concat(m.n, m.uv, m.c).some(q => !Number.isFinite(q))) bad.push(name + ': not a number'); if (m.i.some(i => i >= v)) bad.push(name + ': missing corner'); for (let i = 1; i < m.p.length; i += 3) top = Math.max(top, m.p[i]) }
  tris += t; if (!t || top < h * .5 || top > h * 1.3 + 12) bad.push(`${name}: ${top.toFixed()} m high, should be ${h}`); if (!(e >= 0 && e < 5000 && s > 0)) bad.push(name + ': ground ' + e);
  if (c !== Math.floor(lat / 5) * 5 + '_' + Math.floor(lon / 5) * 5) bad.push(name + ' is in the wrong file') }
const st = sample('dominion'); await fetchLandmarks(siteOf(st), async f => read(f)); const R = resolve(st); generate(R); const q = R.sky.find(q => q.n === 'Sky Tower'), at = q && Math.atan2(q.x, -q.z) * 57.3;
if (!q || Math.abs(q.d - 3200) > 60 || Math.abs(at - 18.3) > 1.5) bad.push('Sky Tower out of place: ' + JSON.stringify([q?.d, at])); const g = landmarks(R); let high = 0; for (const a of g) for (const k in a.mesh) for (let i = 1; i < a.mesh[k].p.length; i += 3) high = Math.max(high, a.mesh[k].p[i]); if (Math.abs(high - (328 + q.e - R.ground.zero)) > 6) bad.push('Sky Tower top at ' + high);
// its own model: 12 m through the shaft, 33 m across the widest deck and a few more with the open ring, and lit after dark
{
  const o = {}, wide = (a, b) => Math.max(...Object.values(o).flatMap(m => m.p.filter((_, i) => i % 3 === 0).map((x, i) => (m.p[i * 3 + 1] >= a && m.p[i * 3 + 1] <= b ? Math.hypot(x, m.p[i * 3 + 2]) * 2 : 0))));
  const own = ownModel('Sky Tower', -36.848472, 174.762306), from = [[0, 0, 0, 0, 0, 0, 0, 0, [-10, -10, 10, -10, 10, 10, -10, 10]]];
  if (!own || ownModel('Sky Tower', 24.49, 54.41)) bad.push('the tower in Auckland has its own model, the one in Abu Dhabi has not');
  shape(o, { x: 0, z: 0, parts: from, own }, 0);
  for (const [a, b, lo, hi] of [[90, 130, 12, 12.6], [191, 194.5, 32.5, 33.5], [150, 220, 37, 40], [310, 328, 0.1, 1.4]]) {
    const w = wide(a, b);
    if (w < lo || w > hi) bad.push(`Sky Tower is ${w.toFixed(1)} m across from ${a} to ${b} m up, should be ${lo} to ${hi}`);
  }
  let lit = 0;
  for (const k in o) lit += sortLit(o[k].g, o[k].i).lit.length;
  if (lit < 5 || lit > 80) bad.push('Sky Tower has ' + lit + ' groups of lit faces');
}
console.log(`${n} landmarks, ${Math.round(tris / n)} triangles each, Sky Tower ${Math.round(q?.d)} m off at ${at?.toFixed(1)} degrees`); if (bad.length) { console.error(bad.slice(0, 20).join('\n')); process.exit(1) }
