// Streets that are bridges over a railway or a stream: the land makes room, the track and the water are drawn in it, and nothing hangs from
// the deck. A stream in a pipe changes nothing.
import { resolve } from '../js/model.js';
import { generate } from '../js/generate.js';
import { objectOf } from '../js/objects.js';
import { query, readPlace } from '../js/real/osm.js';
import { addPlace } from '../js/real/store.js';
import { underneath } from '../js/street/on-bridge.js';

const bad = [];
const ok = (yes, what) => yes || bad.push(what);
const lat = -36.95,
  lon = 174.9,
  kx = 111320 * Math.cos((lat * Math.PI) / 180),
  g = ([x, z]) => ({ lat: lat - z / 110540, lon: lon + x / kx });

/** a road east to west with a bridge of 2 * half m in it, over what these tags say */
function over(tags, half) {
  const els = [],
    ids = new Map();
  let n = 1;
  const nid = p => ids.get(p.join()) || ids.set(p.join(), n++).get(p.join());
  const way = (t, ...p) => els.push({ type: 'way', id: n++, tags: t, nodes: p.map(nid), geometry: p.map(g) });
  const H = { highway: 'secondary', name: 'High Road', lanes: '2' };
  way(H, [-300, 0], [-half, 0]);
  way({ ...H, bridge: 'yes', layer: '1' }, [-half, 0], [half, 0]);
  way(H, [half, 0], [300, 0]);
  way(tags, [0, -350], [0, 350]);
  way({ building: 'house' }, [12, 14], [24, 14], [24, 24], [12, 24], [12, 14]);
  way({ natural: 'wood' }, [-60, 15], [60, 15], [60, 90], [-60, 90], [-60, 15]);
  const { st, geo, error } = readPlace(els, { lat, lon, cc: 'nz' });
  ok(!error, error);
  st.real = addPlace('check-crossings-' + JSON.stringify(tags), geo);
  const R = resolve(st);
  return { R, o: generate(R), U: underneath(R), geo };
}
for (const [name, tags, half, deep] of [
  ['railway', { railway: 'rail' }, 15, 6],
  ['stream', { waterway: 'stream' }, 12, 3],
]) {
  const { R, o, U, geo } = over(tags, half);
  ok(U?.at.length === 1, `the ${name} does not pass under the street`);
  if (!U) continue;
  ok(!geo.green.some(q => q.p.length === 2), `the ${name} is read as a park`);
  ok(Math.abs(o.G.H(0, 0)) < 0.3, `the street drops over the ${name}`);
  for (const z of [0, 20]) ok(o.G.low(0, z) < -deep, `the ${name} is only ${o.G.low(0, z).toFixed(1)} m down at ${z}`);
  const mesh = o.mesh[name === 'stream' ? 'water' : 'metal'];
  let drawn = 0;
  for (let i = 0; i < (mesh?.p.length || 0); i += 3) if (Math.abs(mesh.p[i]) < 3 && Math.abs(mesh.p[i + 2]) < 3 && mesh.p[i + 1] < -deep + 0.5) drawn++;
  ok(drawn, `no ${name} is drawn under the deck`);
  let hung = 0;
  for (const k of ['lawn', 'turf', 'flags', 'drive'])
    for (let i = 0, m = o.mesh[k] || { i: [] }; i < m.i.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map(j => m.p.slice(m.i[i + j] * 3, m.i[i + j] * 3 + 3)),
        y = [a[1], b[1], c[1]],
        flat = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]));
      if (Math.abs(a[0]) < 20 && Math.abs(Math.abs(a[2]) - R.bl) < 2 && Math.max(...y) - Math.min(...y) > 1.5 && flat < 0.5) hung++;
    }
  ok(!hung, `${hung} pieces of lawn hang beside the bridge over the ${name}`);
  for (const k in o.inst) if (objectOf(k).rooted) for (let i = 0, m = o.inst[k].m; i < m.length; i += 16) ok(Math.abs(m[i + 12]) > 1.5 || Math.abs(m[i + 14]) > 300, `a ${k} grows in the ${name}`);
}
ok(!over({ waterway: 'stream', tunnel: 'culvert' }, 12).U, 'a stream in a pipe opens up the land');
ok(/railway=rail/.test(query(lat, lon)) && /waterway/.test(query(lat, lon)), 'the map is not asked for railways and streams');

for (const b of bad) console.log('FAIL', b);
if (!bad.length) console.log('bridges over a railway and a stream: the land makes room for both');
process.exit(bad.length ? 1 : 0);
