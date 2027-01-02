// Big divided roads: turning lanes read from the map open up without changing how wide the road is, and nothing grows in the way of them.
import { generate } from '../js/generate.js';
import { Sim } from '../js/sim.js';
import { addPlace } from '../js/real/store.js';
import { readPlace } from '../js/real/osm.js';
import { joinArms } from '../js/real/side-roads.js';
import { slips } from '../js/street/slip-lanes.js';
import { PACKS, apply } from '../js/real/packages.js';
import { widened } from '../js/real/turning.js';
import { resolve, width } from '../js/model.js';

let bad = 0;
const ok = (v, m) => {
  if (!v) {
    bad++;
    console.log('FAIL', m);
  }
};
const S = text =>
  text.split(' ').map(q => {
    const [, t, w, d] = q.match(/^([a-z]+)([\d.]+)([<>]?)$/);
    return { t, w: +w, d: d === '<' ? -1 : 1 };
  });
const say = s => s && s.map(q => q.t + (q.d < 0 ? '<' : '')).join(' ');

// usual cross section, lanes at the lights, direction, and what should come of it
const wide = 'foot3 lane3.1 lane3.1 gmed8 lane3.1< lane3.1< foot3';
for (const [usual, a, d, want] of [
  [wide, { n: 2, left: 0, right: 0 }, 1, null],
  [wide, { n: 3, left: 0, right: 1 }, 1, 'foot lane lane turn gmed lane< lane< foot'],
  [wide, { n: 4, left: 0, right: 2 }, -1, 'foot lane lane gmed turn< turn< lane< lane< foot'],
  [wide, { n: 3, left: 0, right: 0 }, 1, 'foot lane lane turn gmed lane< lane< foot'],
  [wide, { n: 2, left: 0, right: 1 }, 1, 'foot lane turn gmed lane< lane< foot'],
  ['foot6 lane3.1 lane3.1 gmed8 lane3.1< lane3.1< foot6', { n: 4, left: 1, right: 1 }, 1, 'foot turn lane lane turn gmed lane< lane< foot'],
  ['foot1.8 lane3.1 cmed.6 lane3.1< foot1.8', { n: 2, left: 0, right: 1 }, 1, null], // no room
]) {
  const u = S(usual.replace(/(\D)\./g, '$10.')),
    r = widened(u, a, d, true);
  ok((say(r) || null) === want, `${usual} with ${JSON.stringify(a)} gives ${say(r)}, not ${want}`);
  if (r) ok(Math.abs(width(r) - width(u)) < 0.02, `${usual} grows from ${width(u)} to ${width(r)} m`);
}

// the two carriageways of a side road are one arm, and its slip lanes none
const arm = (s, out, tags) => ({ s, k: 0, cw: 6.2, name: tags.name || '', rank: 4, out, way: { highway: 'secondary', oneway: 'yes', lanes: '2', ...tags } });
const read = { oneway: t => (t.oneway === 'yes' ? 1 : 0), lanes: t => [+t.lanes, 0] };
const both = [arm(-7, 1, { name: 'Side Drive' }), arm(7, -1, { name: 'Side Drive', lanes: '3' }), arm(-20, 1, { highway: 'secondary_link', lanes: '1' })];
const one = joinArms(both, read);
ok(one.length === 1 && one[0].parts?.length === 2, 'a divided side road is not one arm');
ok(Math.abs(one[0].cw - (14 + 3.1 + 4.65)) < 0.1, `a divided side road is ${one[0].cw} m wide`);
ok(joinArms([both[2]], read).length === 1, 'a slip lane on its own is left out');
ok(joinArms([arm(-7, 1, { name: 'A' }), arm(7, -1, { name: 'B' })], read).length === 2, 'two different streets are taken for one');

// a made-up divided road with lights at a cross road, and a small street that only meets one side
const lat = -36.95, lon = 174.9, kx = 111320 * Math.cos((lat * Math.PI) / 180);
const g = ([x, z]) => ({ lat: lat - z / 110540, lon: lon + x / kx });
const els = [], ids = new Map();
let n = 1;
const nid = p => ids.get(p.join()) || ids.set(p.join(), n++).get(p.join());
const way = (tags, ...p) => els.push({ type: 'way', id: n++, tags, nodes: p.map(nid), geometry: p.map(g) });
const big = { highway: 'primary', name: 'Big Road', oneway: 'yes' };
way({ ...big, lanes: '2' }, [-7, 430], [-7, 60]);
way({ ...big, lanes: '3', 'turn:lanes': 'through|through|right' }, [-7, 60], [-7, 7], [-7, -7]);
way({ ...big, lanes: '2' }, [-7, -7], [-7, -150], [-7, -430]);
way({ ...big, lanes: '2' }, [7, -430], [7, -60]);
way({ ...big, lanes: '3', 'turn:lanes': 'through|through|right' }, [7, -60], [7, -7], [7, 7]);
way({ ...big, lanes: '2' }, [7, 7], [7, 430]);
way({ highway: 'secondary', name: 'Cross Road', lanes: '2' }, [-200, 0], [-7, 0], [7, 0], [200, 0]);
way({ highway: 'secondary_link', oneway: 'yes', lanes: '1' }, [-7, 52], [-14, 36], [-24, 20], [-38, 7], [-52, 0]);
way({ highway: 'residential', name: 'Small Street' }, [-200, -150], [-7, -150]);
els.push({ type: 'node', id: n++, ...g([0, 0]), tags: { highway: 'traffic_signals' } });

const { st, geo, error } = readPlace(els, { lat: lat + 40 / 110540, lon: lon - 7 / kx, cc: 'nz' }); // the pin is on the road, 40 m north of the lights
ok(!error, error);
const W = width(st.ver.before[0].strips);
ok(st.ver.before.length > 3, 'no turning lanes were read');
for (const s of st.ver.before) ok(Math.abs(width(s.strips) - W) < 0.03, `the road is ${width(s.strips)} m wide at ${s.u}, and ${W} elsewhere`);
ok(st.cross.find(c => c.name === 'Small Street')?.shut, 'the median has a gap at a street that only meets one side');
ok(!st.cross.find(c => c.name === 'Cross Road')?.shut, 'the median blocks the cross road');
st.real = addPlace('check-arterial', geo);
const R = resolve(st), o = generate(R), c = R.cross.find(c => !c.minor);
for (const d of [1, -1]) ok(R.layout(c.s - d * (c.hw + 10)).filter(q => q.t === 'turn' && q.d === d && q.w > 3).length === 1, `one turning lane towards ${d}`);
ok(o.inst.signalmid?.m.length / 16 >= 2, 'no signals on the median');
for (const k of ['pohutukawa', 'titoki', 'planetree'])
  for (let i = 0, m = o.inst[k]?.m || []; i < m.length; i += 16) {
    const q = R.path.nearest(m[i + 12], m[i + 14]), A = R.layout(q.s), on = A.find(l => q.x >= l.x0 && q.x < l.x1);
    if (on && Math.abs(q.x) < R.bl && q.s > 0 && q.s < R.L) ok(on.h, `a ${k} stands in the road at ${q.s.toFixed(0)} m`);
  }
// the slip lane is cut through the footpath, with nothing raised or standing in it, and its island stays
const slip = slips(R);
ok(slip?.lanes.length === 1, `${slip?.lanes.length || 0} slip lanes, not one`);
const inLane = [], beside = [];
for (const k of ['flags', 'lawn', 'kerb', 'pavers', 'conc'])
  for (let i = 0, m = o.mesh[k] || { i: [] }; i < m.i.length; i += 3) {
    const [x, y, z] = [0, 1, 2].map(d => (m.p[m.i[i] * 3 + d] + m.p[m.i[i + 1] * 3 + d] + m.p[m.i[i + 2] * 3 + d]) / 3);
    if (y > 0.1 && y < 0.5 && slip.at(x, z)) inLane.push(k);
    const q = R.path.nearest(x, z);
    if (k !== 'kerb' && y > 0.1 && y < 0.2 && Math.abs(q.s - c.s) > 8 && slip.at(x - 7, z) && !slip.at(x, z)) beside.push(k);
  }
ok(inLane.length < 4, `${inLane.length} pieces of ${[...new Set(inLane)]} are left in the slip lane`);
ok(beside.length, 'the slip lane has no island');
for (const k in o.inst)
  for (let i = 0, m = o.inst[k].m; i < m.length; i += 16) ok(m[i + 13] < 0.05 || m[i + 13] > 12 || !slip.at(m[i + 12], m[i + 14]), `a ${k} stands in the slip lane`);
ok(!o.people.some(p => slip.at(p.x, p.z)), 'somebody stands in the slip lane');
const sim = new Sim(R, 0), waiting = sim.veh.filter(q => q.t === 'turn');
for (const q of waiting) ok(R.layout(q.s).some(l => l.t === 'turn' && q.x > l.x0 && q.x < l.x1), 'a car waiting to turn is outside its lane');
// an undivided main road: its right-turn lane comes and goes at the lights, and is no stretch of its own
els.length = 0;
const main = { highway: 'primary', name: 'Main Road' };
way({ ...main, lanes: '4' }, [0, 430], [0, 70]);
way({ ...main, lanes: '5', 'lanes:forward': '3', 'lanes:backward': '2', 'turn:lanes:forward': 'through|through|right' }, [0, 70], [0, 0]);
way({ ...main, lanes: '4' }, [0, 0], [0, -430]);
way({ highway: 'secondary', name: 'Cross Road', lanes: '2' }, [-200, 0], [0, 0], [200, 0]);
way({ building: 'yes' }, ...Array.from({ length: 29 }, (_, i) => [60 + 1.5 * Math.cos((i % 28) * Math.PI / 14), 60 + 1.5 * Math.sin((i % 28) * Math.PI / 14)])); // a round tank: no side as long as half a metre
els.push({ type: 'node', id: n++, ...g([0, 0]), tags: { highway: 'traffic_signals' } });
const flat = readPlace(els, { lat: lat - 60 / 110540, lon, cc: 'nz' });
ok(!flat.error, flat.error);
const secs = flat.st.ver.before.map(q => q.strips);
ok(secs.some(q => q.filter(l => l.t === 'turn').length === 1), 'no right-turn lane on an undivided road');
ok(say(secs[0]) === say(secs.at(-1)) && secs[0].filter(l => l.t === 'lane').length === 4, `away from the lights it is ${say(secs[0])}`);
const F = width(secs[0]);
for (const q of secs) ok(Math.abs(width(q) - F) < 0.03, `the undivided road is ${width(q)} m wide, and ${F} elsewhere`);
const all = widened(S(wide), { n: 3, left: 0, right: 0, on: 1 }, 1, true);
ok(say(all) === 'foot lane lane lane gmed lane< lane< foot', `a third lane straight on gives ${say(all)}`);
// a proposal keeps the turning lane where there is room for it, and never turns the only lane going ahead into one
{
  const t = structuredClone(st);
  apply(t, geo, PACKS.bike.o);
  const ahead = q => [1, -1].map(d => q.strips.filter(v => v.t === 'lane' && v.d === d).length),
    A = t.ver.after;
  ok(A.some(q => q.strips.some(v => v.t === 'turn')), 'the proposal has no turning lane');
  for (const q of A) {
    ok(Math.abs(width(q.strips) - width(st.ver.before[0].strips)) < 0.1, `the proposal is ${width(q.strips).toFixed(1)} m wide at ${q.u.toFixed(2)}`);
    ok(Math.min(...ahead(q)) >= 1, 'a proposal leaves no lane going ahead');
  }
}
console.log(bad ? `big roads: ${bad} problems` : 'big roads ok');
process.exit(bad ? 1 : 0);
