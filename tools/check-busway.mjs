// A motorway that loses a lane on its way, with a busway and a station beside it. Checks that the street follows the map along its length,
// that only buses use the busway, and that a stream stays below the end of a bridge.
import { resolve } from '../js/model.js';
import { generate } from '../js/generate.js';
import { makeGround } from '../js/ground.js';
import { Sim } from '../js/sim.js';
import { readPlace } from '../js/real/osm.js';
import { addPlace } from '../js/real/store.js';

const bad = [];
const ok = (yes, what) => yes || bad.push(what);
const lat = -36.95,
  lon = 174.9,
  kx = 111320 * Math.cos((lat * Math.PI) / 180),
  g = ([x, z]) => ({ lat: lat - z / 110540, lon: lon + x / kx });
const els = [],
  ids = new Map();
let n = 1;
const nid = p => ids.get(p.join()) || ids.set(p.join(), n++).get(p.join());
const way = (tags, ...p) => els.push({ type: 'way', id: n++, tags, nodes: p.map(nid), geometry: p.map(g) });
const M = { highway: 'motorway', name: 'Test Motorway', oneway: 'yes' };
const B = { highway: 'busway', name: 'Test Busway' };
way({ ...M, lanes: '4' }, [-9, 400], [-9, 60]);
way({ ...M, lanes: '3' }, [-9, 60], [-9, -400]);
way({ ...M, lanes: '3' }, [8, -400], [8, 400]);
way({ ...B, oneway: 'no', lanes: '2' }, [28, 400], [28, 70]);
way({ ...B, oneway: 'yes', lanes: '1' }, [28, 70], [26, 40], [26, -40], [28, -70]);
way({ ...B, oneway: 'yes', lanes: '1' }, [28, -70], [34, -40], [34, 40], [28, 70]);
way({ ...B, oneway: 'no', lanes: '2' }, [28, -70], [28, -400]);
way({ highway: 'platform', area: 'yes' }, [36.5, -25], [41, -25], [41, 25], [36.5, 25], [36.5, -25]);
way({ highway: 'footway', bridge: 'yes', layer: '1' }, [-60, -110], [60, -110]);
way({ natural: 'water' }, [70, -160], [76, -160], [76, -60], [70, -60], [70, -160]);

const { st, geo, error } = readPlace(els, { lat, lon: lon - 6 / kx, cc: 'nz' });
ok(!error, error);
st.real = addPlace('check-busway', geo);
const R = resolve(st);
const at = z => R.path.nearest(0, z).s;
const has = (z, t) => R.layout(at(z)).filter(q => q.t === t && q.x1 - q.x0 > 2.4);
const count = z => has(z, 'lane').length;
ok(count(150) === 7, `${count(150)} lanes where the map has 7`);
ok(count(-120) === 6, `${count(-120)} lanes where the map has 6`);
for (const z of [150, 0, -150]) ok(has(z, 'busway').length === 2, `${has(z, 'busway').length} lanes of busway at ${z}`);
ok(has(0, 'bplat').length === 1 && !has(80, 'bplat').length, 'the platform is not where the map has it');
const where = (q, z) => R.path.pos(at(z), (q.x0 + q.x1) / 2)[0] - 6; // the pin is at -6
const X = has(0, 'busway').map(q => where(q, 0)).sort((a, b) => a - b);
ok(Math.abs(X[0] - 26) < 0.5 && Math.abs(X[1] - 34) < 0.5, `at the station the buses run at ${X.map(v => v.toFixed(1))}, not 26 and 34`);
const wide = [0, 0.3, 0.6, 1].map(f => R.layout(R.L * f).reduce((w, q) => w + q.x1 - q.x0, 0));
ok(Math.max(...wide) - Math.min(...wide) < 0.05, `its width changes: ${wide}`);

const o = generate(R);
ok(o.inst.benchnz?.cell.length, 'no seats on the platform');
ok(!(R.drives || []).length, 'a drive opens onto the motorway');
const sim = new Sim(R);
const on = sim.veh.filter(v => v.t === 'busway');
ok(on.length, 'no buses on the busway');
ok(on.every(v => v.k.startsWith('bus')), `on the busway: ${on.map(v => v.k)}`);
const G = makeGround(R);
ok(G && G.H(79, -100) < 1, `the stream is lifted ${G?.H(73, -100).toFixed(1)} m by the bridge`);
ok(G && G.H(66, -110) > 5, 'the land does not meet the bridge');

for (const b of bad) console.log('FAIL', b);
if (!bad.length) console.log('a busway beside a motorway, and a lane that ends: as the map has them');
process.exit(bad.length ? 1 : 0);
