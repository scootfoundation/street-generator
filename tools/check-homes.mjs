// A suburban street gets its grass, driveways and houses, and nothing of them stands in anything else's way.
import { generate } from '../js/generate.js';
import { resolve } from '../js/model.js';
import { readPlace } from '../js/real/osm.js';
import { addPlace } from '../js/real/store.js';
import { planHomes } from '../js/places/homes/plan.js';
import { STYLES } from '../js/places/homes/styles.js';

const bad = [];
const ok = (what, yes) => yes || bad.push(what);

/** a street of houses 20 m apart, each with a garage of its own down one side on every third section */
function street(name, [lat, lon]) {
  let id = 1;
  const kx = 111320 * Math.cos((lat * Math.PI) / 180),
    els = [],
    way = (tags, ...p) => els.push({ type: 'way', id: id++, tags, nodes: p.map(() => id++), geometry: p.map(([x, z]) => ({ lat: lat - z / 110540, lon: lon + x / kx })) }),
    rect = (tags, x, z, w, d) => way(tags, [x, z], [x + w, z], [x + w, z + d], [x, z + d], [x, z]);
  way({ highway: 'residential', name: 'Test Road' }, [0, 300], [0, 0], [0, -300]);
  for (const side of [-1, 1])
    for (let z = -280, i = 0; z < 270; z += 20, i++) {
      const w = 11 + (i % 3) * 2;
      rect({ building: 'house' }, side > 0 ? 17 : -17 - w, z + 2, w, 13);
      if (i % 3 === 0) rect({ building: 'garage' }, side > 0 ? 30 : -36, z + 16, 6, 3.6);
    }
  const r = readPlace(els, { lat, lon, cc: 'nz' });
  if (r.error) throw Error(r.error);
  r.st.real = addPlace('homes-' + name, r.geo);
  return resolve(r.st);
}

const seen = new Set();
for (const [name, at] of [
  ['Ponsonby', [-36.853, 174.744]],
  ['Mt Roskill', [-36.908, 174.737]],
  ['Botany Downs', [-36.908, 174.925]],
  ['Flat Bush', [-36.97, 174.92]],
  ['Hobsonville Point', [-36.793, 174.665]],
]) {
  const R = street(name, at),
    o = generate(R),
    { lots } = planHomes(R),
    types = R.layout(R.L / 2).map(l => l.t),
    say = t => `${name}: ${t}`;
  ok(say('no grass berm between the kerb and the footpath: ' + types), types[0] === 'foot' && types[1] === 'berm' && types.at(-2) === 'berm');
  ok(say(`${lots.length} sections laid out, should be 40 or more`), lots.length >= 40);
  ok(say(`${R.drives.length} driveways for ${lots.length} sections`), R.drives.length > lots.length * 0.75);
  ok(say('no kerb dropped for the driveways'), R.dip.all.filter(r => r.half).length === R.drives.length);
  for (const l of lots) {
    for (const k in STYLES) if (STYLES[k] === l.q.style) seen.add(k);
    for (const d of l.drives) {
      ok(say(`a driveway at ${d.s.toFixed(1)} leaves its section`), d.s - d.w / 2 > l.a0 - 0.01 && d.s + d.w / 2 < l.a1 + 0.01);
      if (d.to > l.near + 1) ok(say(`a driveway at ${d.s.toFixed(1)} runs through the house`), d.s + d.w / 2 <= l.s0 + 0.01 || d.s - d.w / 2 >= l.s1 - 0.01);
    }
  }
  // no fence or hedge across a driveway
  for (const k of ['palings', 'pickets', 'rails', 'hedge', 'letterbox']) {
    const m = o.inst[k]?.m || [];
    for (let i = 0; i < m.length; i += 16) {
      const q = R.path.nearest(m[i + 12], m[i + 14]);
      const d = R.drives.find(d => d.side === Math.sign(q.x) && Math.abs(d.s - q.s) < d.w / 2 && Math.abs(q.x) < R.bl + 1);
      ok(say(`${k} across a driveway at ${q.s.toFixed(1)}`), !d);
    }
  }
  for (const k of ['benchnz', 'cafe', 'board']) ok(say(`${k} outside a house`), !o.inst[k]);
  const B = Object.values(o.mesh).flatMap(m => m.p).concat(Object.values(o.inst).flatMap(q => q.m));
  ok(say('something has no position'), B.every(Number.isFinite));
}
ok(`only ${[...seen].join(', ')} were built`, seen.size >= 6);
if (bad.length) {
  console.log([...new Set(bad)].slice(0, 30).join('\n'));
  process.exit(1);
}
console.log('suburban streets ok: ' + [...seen].join(', '));
