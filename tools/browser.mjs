// What every check that opens a page needs: this folder served over HTTP, and a browser that can draw 3D without a graphics card.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };

/** serve a folder. pages: pages that are not files, as { '/scene': html }. Returns { url, close } */
export async function serve(root = ROOT, pages = {}) {
  const server = http.createServer((q, r) => {
    const name = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (Object.hasOwn(pages, name)) {
      r.writeHead(200, { 'content-type': 'text/html' });
      return r.end(pages[name]);
    }
    const f = path.join(root, path.normalize(name));
    fs.readFile(name.endsWith('/') ? path.join(f, 'index.html') : f, (e, d) => {
      r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || (name.endsWith('/') ? 'text/html' : 'application/octet-stream') });
      r.end(d);
    });
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}

/** Chrome on GitHub's machines, otherwise the Chromium that comes with Playwright */
export async function launch(args = []) {
  const need = createRequire(import.meta.url);
  let pw;
  try {
    pw = need('playwright-core');
  } catch {
    pw = need('playwright');
  }
  return pw.chromium.launch({
    ...(process.env.CI ? { channel: 'chrome' } : {}),
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...args],
  });
}
