// A shape's numbers are let go as soon as the path tracer has packed them (js/spare.js). Letting go of one must not touch
// another made by copying it: that once left half the shop signs without corners, and streets at dusk came out black.
import * as T from '../vendor/three.module.js';
import { shed } from '../js/spare.js';
import { whole } from '../js/whole.js';

const faults = [];
const first = new T.BoxGeometry(1, 1, 1);
const S = new T.Scene();
const shapes = [first, first.clone(), first.clone()];
for (const g of shapes) S.add(new T.Mesh(g));
shed(S);
const left = () => shapes.map(g => g.attributes.position.array.length > 0 && g.index.array.length > 0);
for (let i = 0; i < shapes.length; i++) {
  shapes[i].userData.packed();
  left().forEach((there, j) => {
    if (there !== j > i) faults.push(`after shape ${i} was packed, shape ${j} ${there ? 'was still held' : 'had already been emptied'}`);
  });
}

// numbers lent to several shapes stay when one of them goes
const all = new Float32Array(13);
const lent = [0, 1].map(() => new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(all.subarray(0, 12), 3)));
const L = new T.Scene();
for (const g of lent) L.add(new T.Mesh(g));
shed(L);
lent[0].userData.packed();
if (lent[1].attributes.position.array.length !== 12 || !all.buffer.byteLength) faults.push('numbers that two shapes share went with the first of them');

// pixels that are not numbers are filled from those beside them, and the rest are left alone
const W = 5;
const H = 4;
const a = Float32Array.from({ length: W * H * 4 }, () => 2);
const b = a.slice();
a[7 * 4] = NaN;
b[12 * 4 + 1] = Infinity;
const n = whole([[a, 4], [b, 4]], W, H);
if (n !== 2) faults.push(`${n} bad pixels were found instead of 2`);
if ([...a, ...b].some(x => x !== 2)) faults.push('bad pixels were not filled from their neighbours');

for (const f of faults) console.log('FAIL', f);
if (!faults.length) console.log('ok   shapes are let go one at a time, and bad pixels are filled');
process.exit(faults.length ? 1 : 0);
