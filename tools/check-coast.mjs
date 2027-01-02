// The sea from the map's coastline: bays, islands, land on all sides and a broken line; and the ground under it goes down behind the wall.
import { area, inside } from '../js/real/geom.js';
import { seaAt, seaFrom } from '../js/real/coast.js';
import { sink, tide } from '../js/around/harbour.js';
import { query } from '../js/real/osm.js';

let bad = 0;
const ok = (v, m) => {
  if (!v) {
    bad++;
    console.log('FAIL', m);
  }
};
const E = 1000;
const at = (sea, x, z) => sea.some(r => inside(r, x, z));
const size = sea => sea.reduce((n, r) => n + area(r), 0);
const near = (a, b) => Math.abs(a - b) < 300;

// z runs to the south. Going west with the land on the left, the sea is to the north
const north = seaFrom([[[1500, -200], [300, -200], [-1500, -200]]], E);
ok(at(north, 0, -500) && !at(north, 0, 0) && near(size(north), 2000 * 800), 'sea to the north');
const south = seaFrom([[[-1500, 200], [0, 200]], [[0, 200], [1500, 200]]], E);
ok(at(south, 0, 500) && !at(south, 0, 0) && near(size(south), 2000 * 800), 'sea to the south, its line in two pieces');
const bay = seaFrom([[[1500, -400], [100, -400], [100, 300], [-100, 300], [-100, -400], [-1500, -400]]], E);
ok(at(bay, 0, 0) && !at(bay, 300, 0) && near(size(bay), 2000 * 600 + 200 * 700), 'an inlet reaches in');
const isle = [[200, -700], [200, -500], [-200, -500], [-200, -700], [200, -700]].reverse();
const both = seaFrom([[[1500, -200], [-1500, -200]], isle], E);
ok(!at(both, 50, -600) && at(both, 300, -600) && Math.abs(size(both) - (2000 * 800 - 400 * 200)) < 900, 'an island is land');
ok(both.every(r => area(r) > 0), 'no ring has a hole');
const alone = seaFrom([[[400, -400], [-400, -400], [-400, 400], [400, 400], [400, -400]]], E);
ok(!at(alone, 50, 0) && at(alone, 700, 0), 'a small island has sea all round');
const two = seaFrom([[[1500, -300], [-1500, -300]], [[-1500, 300], [1500, 300]]], E);
ok(at(two, 0, -600) && at(two, 0, 600) && !at(two, 0, 0), 'an isthmus between two harbours');
ok(!seaFrom([[[1500, -200], [0, -200]]], E).length, 'a line that stops half way makes no sea');
ok(!seaFrom([], E).length, 'nor does no line');
ok(/coastline/.test(query(-36.8, 174.7)) && /pier/.test(query(-36.8, 174.7)), 'the map is asked for the coast and its piers');

const geo = { sea: seaFrom([[[2000, -100], [-2000, -100]]]).map(p => ({ p })), piers: [] };
const l = [];
for (let v = -1640; v <= 1640; v += 40) l.push(v);
const n = l.length;
const p = l.flatMap(z => l.flatMap(x => [x, 0, z]));
const ix = [];
for (let k = 0; k < n - 1; k++) for (let i = 0; i < n - 1; i++) ix.push(k * n + i, k * n + i + n, k * n + i + 1, k * n + i + 1, k * n + i + n, k * n + i + n + 1);
const flat = [];
for (let i = 0; i < ix.length; i += 3) flat.push(ix.slice(i, i + 3));
const q = sink({ p, c: new Array(p.length).fill(1), ix }, { geo });
const sea = seaAt(geo);
let wet = 0;
for (let i = 0; i < q.p.length; i += 3) {
  const [x, y, z] = [q.p[i], q.p[i + 1], q.p[i + 2]];
  if (Math.abs(x) > 500 || Math.abs(z) > 500) continue;
  if (sea(x, z, 1)) ok(y < tide(null), `ground at ${y.toFixed(1)} m in the sea at ${x}, ${z}`), wet++;
  else if (z > -94) ok(y === 0, `dry ground moved at ${x}, ${z}`);
}
ok(wet > 50 && q.ix.length < flat.length * 3 * 4, `${wet} places under water, ${q.ix.length / 3} triangles`);
console.log(bad ? `coast: ${bad} problems` : 'coast ok');
if (bad) process.exit(1);
