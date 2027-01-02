// The native app's cameras: what a frame shows must be what the finished picture shows, and a street file with bad ones must still open.
import assert from 'node:assert/strict';
import * as C from '../native/app/page/app/cameras.js';

const near = (a, b, by = 1e-9) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);
const tan = d => Math.tan((d * Math.PI) / 360);
for (const [shape] of C.SHAPES)
  for (const aspect of [0.5, 1, 1.5, 2.4]) {
    for (const fov of [20, 45, 90]) near(C.framed(C.viewFor(fov, shape, aspect), shape, aspect), fov);
    // the same share of the view's height, measured on screen and as a lens
    const [w, h] = C.frame(shape, 1000 * aspect, 1000);
    near(w / h, shape);
    near(Math.max(w / (1000 * aspect), h / 1000), 1);
    near(h / 1000, tan(C.framed(45, shape, aspect)) / tan(45));
    const [pw, ph] = C.size(shape, 2400);
    near(pw / ph, shape, 2e-3);
    assert.equal(Math.max(pw, ph), 2400);
  }

const good = { id: 'a', name: 'Corner', from: [1, 2, 3], at: [4, 2, 9], fov: 40, shape: 1.5, sun: 0.7, tod: 'dusk', ver: 'both' };
assert.deepEqual(C.sound(good), good);
assert.deepEqual(C.all({ cams: [good, null, 7, { ...good, from: [1, NaN, 2] }, { ...good, at: good.from }] }), [good]);
assert.deepEqual(C.all({}), []);
assert.deepEqual(C.all({ cams: 'no' }), []);
const mended = C.sound({ ...good, fov: 900, tod: 'noon', ver: 'later', shape: -1 });
assert.deepEqual([mended.fov, mended.tod, mended.ver, mended.shape], [120, 'day', 'after', 0.3]);

assert.equal(C.moved(good, good), false);
assert.equal(C.moved(good, { ...good, at: [7, 2, 15] }), false, 'further along the same line is the same view');
assert.equal(C.moved(good, { ...good, from: [1, 2.5, 3] }), true);
assert.equal(C.moved(good, { ...good, fov: 42 }), true);
assert.equal(C.freeName([{ name: 'Camera 1' }, { name: 'Camera 3' }]), 'Camera 2');
assert.deepEqual(C.versions(good), ['before', 'after']);
console.log('cameras: frames match pictures, and bad ones in a street file are left out');
