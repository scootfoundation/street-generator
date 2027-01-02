// Shows the app at work on a computer without a graphics card: the app's own page, with the app's own renderer behind it.
//   node native/look.mjs "st=dominion&v=after&cam=207.6,9,1.7,215,3,1.9&fov=40" out.png [--n 4] [--size 480x320] [--move] [--keep <folder>] [--say]
//   node native/look.mjs <folder> out.png ...      the street that --keep wrote down: no building, for work on the renderer alone
// --move drags the view round first, and saves what shows on the way as out-moving.png. Build first: see native/README.md.
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { launch, ROOT } from '../tools/browser.mjs';

const args = process.argv.slice(2);
const take = (k, or) => {
  const i = args.indexOf(k);
  return i < 0 ? or : args.splice(i, 2)[1];
};
const n = +take('--n', 4);
const [width, height] = take('--size', '480x320').split('x').map(Number);
const keep = take('--keep');
const move = args.includes('--move');
const [what, out = 'look.png'] = args.filter(a => !['--move', '--say'].includes(a));
const folder = fs.existsSync(what);

const t0 = performance.now();
const at = () => `${((performance.now() - t0) / 1000).toFixed(1).padStart(6)} s `;
const port = await new Promise(f => {
  const s = net.createServer().listen(0, '127.0.0.1', () => {
    const p = s.address().port;
    s.close(() => f(p));
  });
});
const bin = path.join(ROOT, 'native/target/release');
const app = spawn(path.join(bin, 'street-app'), [...(folder ? [what] : ['--street', what]), '--serve', String(port), '--slow', ...(keep ? ['--keep', keep] : [])], {
  env: { ...process.env, LD_LIBRARY_PATH: bin },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const said = args.includes('--say'); // all the app prints, with when
const log = [];
let most = 0;
const weigh = setInterval(() => {
  try {
    most = Math.max(most, +fs.readFileSync(`/proc/${app.pid}/status`, 'utf8').match(/VmHWM:\s+(\d+)/)[1] / 1024);
  } catch {}
}, 200);
for (const s of [app.stdout, app.stderr]) s.on('data', d => {
  log.push(String(d));
  if (said) for (const l of String(d).trimEnd().split('\n')) console.log(at(), l.slice(0, 300));
});
let over = false;
let browser;
const fail = why => {
  if (over) return;
  over = true;
  console.log('FAILED', why, '\n' + log.join('').split('\n').slice(-15).join('\n'));
  app.kill();
  process.exit(1);
};
app.on('exit', c => fail(`the app stopped (${c})`));
setTimeout(() => fail('took over 5 minutes'), 3e5).unref();

try {
  while (!log.join('').includes('http://')) await new Promise(f => setTimeout(f, 50));
  browser = await launch(['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--disable-gpu-watchdog', '--js-flags=--max-old-space-size=8000']);
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', e => fail(e.stack));
  await page.addInitScript(() => (globalThis.nativeSky = 1024)); // drawing the sky takes long without a card
  await page.goto(`http://127.0.0.1:${port}/${folder ? '' : '?' + what.replace(/^st=|&st=/, m => m.replace('st', 'street'))}`);
  const says = re => page.waitForFunction(re => new RegExp(re).test(document.getElementById('how').textContent), re, { timeout: 0, polling: 50 });
  await says('pictures? a second|Sharpening|Finished');
  console.log(at(), 'first picture');
  if (move) {
    const name = out.replace(/(\.\w+)?$/, '-moving$1');
    await page.mouse.move(width / 2, height / 2);
    await page.mouse.down();
    const until = performance.now() + Math.max(12000, width * height * 0.1);
    for (let k = 0; performance.now() < until; k++) {
      await page.mouse.move(width / 2 - k * 0.3, height / 2);
      await new Promise(f => setTimeout(f, 40));
    }
    await page.screenshot({ path: name });
    await page.mouse.up();
    console.log(at(), 'while moving:', name);
  }
  const steps = [1, 2, 4, 8, 16, 64, 160].filter(s => s >= n);
  await says(`Sharpening, (${steps.join('|')}) |Finished`);
  await page.screenshot({ path: out });
  over = true;
  console.log(at(), `${n} samples a pixel:`, out, `(the app used at most ${Math.round(most)} MB)`);
} catch (e) {
  fail(e.stack);
}
clearInterval(weigh);
await browser.close();
app.kill();
process.exit();
