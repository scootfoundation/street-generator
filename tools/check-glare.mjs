// Glare and clean-up guides in finished pictures: a glint of the sun glows, an ordinary bright day gains no haze, and smoothing takes away
// grain but never a tile joint.
import { glint } from '../js/glint.js';
import { note, steady } from '../js/guides.js';

const faults = [];
const W = 200;
const H = 120;
const day = Float32Array.from({ length: W * H * 4 }, (_, i) => (i % 4 === 3 ? 1 : i % 7 ? 1 : 8)); // sunlit walls and very bright clouds
const before = day.slice();
glint(day, W, H, 1500);
if (day.some((v, i) => v !== before[i])) faults.push('an ordinary bright day was changed');
const at = (60 * W + 100) * 4;
for (let k = 0; k < 3; k++) day[at + k] = 1200;
glint(day, W, H, 1500);
const near = day[at + 8 * 4] - before[at + 8 * 4];
const far = day[at + 80 * 4] - before[at + 80 * 4];
if (!(near > 0.1 && near < 2)) faults.push(`8 pixels from a glint the glow is ${near}`);
if (!(far < 0.02)) faults.push(`80 pixels from a glint the glow is ${far}`);

let seed = 1;
const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
for (const [name, grain] of [['tiles', 0], ['glass', 0.04]]) {
  const real = i => 0.2 + (i % W % 10 ? 0 : -0.03); // a joint every ten pixels
  const a = new Float32Array(W * H * 4);
  const b = new Float32Array(W * H * 4);
  for (let i = 0; i < W * H; i++)
    for (let k = 0; k < 3; k++) {
      const x = r() * grain;
      const y = r() * grain;
      b[i * 4 + k] = real(i) + x;
      a[i * 4 + k] = real(i) + (x + y) / 2;
    }
  const half = new Float32Array(W * H);
  note(half, b, 1);
  const o = a.slice();
  steady(o, half, W, H, 0.5);
  const off = q => Math.sqrt(q.reduce((s, v, i) => s + (i % 4 ? 0 : (v - real(i / 4)) ** 2), 0) / W / H);
  if (!grain && o.some((v, i) => v !== a[i])) faults.push('a surface without grain was smoothed');
  if (grain && !(off(o) < off(a) * 0.75)) faults.push(`grain behind ${name} only went from ${off(a)} to ${off(o)}`);
}
for (const f of faults) console.log('FAIL', f);
if (!faults.length) console.log('ok   glints glow, a bright day stays clear, grain goes and joints stay');
process.exit(faults.length ? 1 : 0);
