// Traces a very small picture of each sample street with the app's own settings, soft people included, and checks that the
// street is in it. Memory saved by throwing something away too early once left nothing but sky, and nobody was told.
// First Avenue is made as the app does it, Dominion Road as trace.html does.
// `check-trace.mjs first` or `check-trace.mjs dominion` does only that street. It needs about a minute for each.
import { launch, serve } from './browser.mjs';

const PAGE = `<!doctype html><div style="width:320px;height:180px"><canvas id=c></canvas></div>
<script type="importmap">{"imports":{"three":"./vendor/three.module.js"}}</script>
<script>globalThis.bareDrawing = true; globalThis.skyWidth = 512</script>
<script type="module">
import { openStreet } from './js/open.js';
import { traced } from './js/still.js';
const once = /once=1/.test(location.search); // as trace.html does it, with the street let go along the way
const v = await openStreet(c, new URLSearchParams(location.search), { unseen: once });
let street = 0;
const r = await traced(v, { width: 64, height: 36, samples: 2, people: 'soft', denoise: false, budget: 20000, once, done: (r) => (street = r.street) });
window.result = { street: +street.toFixed(2), lite: r.lite };
</script>`;

const site = await serve(undefined, { '/picture': PAGE });
const browser = await launch(['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--disable-gpu-watchdog']);

/** least: the share of the picture that is street when all is well, less a margin */
async function check(name, query, least) {
  const t = performance.now(),
    faults = [],
    page = await browser.newPage({ viewport: { width: 320, height: 200 } });
  const failed = new Promise((r) =>
    page.on('pageerror', (e) => {
      faults.push(e.stack || e.message);
      r(null);
    }),
  );
  await page.goto(`${site.url}/picture?${query}`, { waitUntil: 'commit' });
  const got = await Promise.race([
    failed,
    page.waitForFunction('window.result', null, { timeout: 240000 }).then(
      (h) => h.jsonValue(),
      (e) => {
        faults.push(e.message.split('\n')[0]);
        return null;
      },
    ),
  ]);
  if (got && got.street < least) faults.push(`only ${Math.round(got.street * 100)}% of the traced picture is street, not sky: it should be over ${Math.round(least * 100)}%`);
  if (got?.lite) faults.push('the first try at the picture failed, and a simpler one was made instead');
  await page.close();
  console.log(faults.length ? 'FAIL' : 'ok  ', name, ((performance.now() - t) / 1000).toFixed(1) + ' s', JSON.stringify(got));
  for (const f of faults) console.log('    ', f);
  return faults.length;
}

let bad = 0;
try {
  const streets = [
      ['first', 'v=after', 0.5],
      ['dominion', 'st=dominion&once=1', 0.5],
    ],
    only = process.argv[2],
    run = streets.filter((q) => !only || q[0] === only);
  if (!run.length) throw Error('no street called ' + only);
  for (const q of run) bad += await check(...q);
} finally {
  await browser.close();
  site.close();
}
process.exit(bad ? 1 : 0);
