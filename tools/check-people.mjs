// The packed people: every corner of every frame has a surface direction, or it draws as a white patch.
import { readFileSync } from 'node:fs';
import { openPack } from '../js/unpack.js';

const people = JSON.parse(readFileSync(new URL('../assets/people.json', import.meta.url)));
const pack = await openPack(new Response(readFileSync(new URL('../assets/models.bin', import.meta.url))));
let bad = 0;
for (const { n, i, v, f } of people) {
  const at = i * 2 + (i % 2 ? 2 : 0) + v * 4 + v * f * 6;
  const N = new Int8Array(pack[n + '.bin'], at, v * f * 3);
  let none = 0;
  for (let a = 0; a < N.length; a += 3) if (Math.hypot(N[a], N[a + 1], N[a + 2]) < 100) none++;
  if (none) console.log(n, none, 'corners face nowhere');
  bad += none;
}
console.log(people.length, 'people,', bad, 'corners without a direction');
process.exit(bad ? 1 : 0);
