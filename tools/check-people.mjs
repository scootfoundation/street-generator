// The packed people: every corner of every frame has a surface direction, or it draws as a white patch.
import { readFileSync } from 'node:fs';
import { openPack } from '../js/unpack.js';
import { addPoses, FRAMES, POSE } from '../js/poses.js';

const people = JSON.parse(readFileSync(new URL('../assets/people.json', import.meta.url)));
const pack = await openPack(new Response(readFileSync(new URL('../assets/models.bin', import.meta.url))));
let bad = 0;
let short = 0;
for (const { n, i, v, f, h } of people) {
  const at = i * 2 + (i % 2 ? 2 : 0) + v * 4 + v * f * 6;
  const N = new Int8Array(pack[n + '.bin'], at, v * f * 3);
  let none = 0;
  for (let a = 0; a < N.length; a += 3) if (Math.hypot(N[a], N[a + 1], N[a + 2]) < 100) none++;
  if (none) console.log(n, none, 'corners face nowhere');
  bad += none;
  // riders once had one hand hanging below the handlebar, and the other beyond its end
  if (/Child/.test(n)) continue;
  const at0 = i * 2 + (i % 2 ? 2 : 0) + v * 4;
  const P = new Int16Array(pack[n + '.bin'], at0, v * f * 3),
    p4 = new Float32Array(v * FRAMES * 4),
    n4 = new Float32Array(v * FRAMES * 4);
  for (let a = 0; a < v * f; a++) for (let k = 0; k < 3; k++) p4[a * 4 + k] = P[a * 3 + k] / 10000;
  const [l, r] = addPoses(p4, n4, v, h)[POSE.ride[0]].hand;
  if (Math.hypot(l[1] - r[1], l[2] - r[2]) > 0.02 || l[0] > 0.24 || r[0] < -0.24) {
    short++;
    console.log(n, 'rides with one hand off the handlebar');
  }
}
console.log(people.length, 'people,', bad, 'corners without a direction');
process.exit(bad || short ? 1 : 0);
