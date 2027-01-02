// Writes down everything the browser hands the graphics card for one finished picture: the tracing program, and every
// buffer and picture it reads. The native test in native/ draws from that, so both start from exactly the same street.
//   node native/capture/capture.mjs <folder> "<address options as for trace.html>"
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { launch, serve, ROOT } from '../../tools/browser.mjs';

const [out, query] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
// the page posts its files here; they are too large to pass through Playwright
const box = http.createServer((q, r) => {
  r.setHeader('access-control-allow-origin', '*');
  const f = fs.createWriteStream(path.join(out, path.basename(q.url.split('?')[0])), { flags: q.url.includes('?more') ? 'a' : 'w' });
  q.pipe(f).on('finish', () => r.end());
});
await new Promise(f => box.listen(0, '127.0.0.1', f));

const site = await serve(undefined, { '/capture': fs.readFileSync(new URL('./page.html', import.meta.url), 'utf8') });
const browser = await launch(['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--disable-gpu-watchdog', '--js-flags=--max-old-space-size=8000']);
const page = await browser.newPage();
page.on('console', m => /ClusteredBVH|GL Driver|Canvas2D/.test(m.text()) || console.log(m.text().slice(0, 300)));
page.on('pageerror', e => console.log('ERROR', e.stack));
// the one-program version of the tracer, and a call for each moment of the long exposure
await page.route('**/js/trace.js', async route => {
  let s = fs.readFileSync(path.join(ROOT, 'js/trace.js'), 'utf8');
  const put = (at, more) => {
    if (!s.includes(at)) throw Error('trace.js has changed: ' + at);
    s = s.replace(at, at + more);
  };
  put('P.setBVHWorker(BvhWorker);', 'P.useMegakernel(true);');
  put("stage('shapes on the card, compiling next');", 'await globalThis.captured(R, P, { v, N, per, S, pose, follow, air, W, H, cam, F });');
  await route.fulfill({ contentType: 'text/javascript', body: s });
  await page.unroute('**/js/trace.js'); // or Playwright passes on all that the page sends, which is too much for it
});
await page.goto(`${site.url}/capture?${query}&box=${box.address().port}`);
await page.waitForFunction('window.done', null, { timeout: 1.5e6, polling: 1000 });
await browser.close();
site.close();
box.close();
