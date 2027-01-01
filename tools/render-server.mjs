// Serves the app and saves finished path-traced pictures. No dependencies: `node tools/render-server.mjs [port]`,
// then open http://localhost:8123/trace.html?save=name (see the top of trace.html for the options). Pictures go to renders/.
import { createServer } from 'node:http'; import { readFile, writeFile, mkdir } from 'node:fs/promises'; import { join, normalize, extname, resolve, sep } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = resolve(fileURLToPath(import.meta.url), '../..'), port = +process.argv[2] || 8123, type = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x');
  if (q.method === 'POST' && u.pathname === '/save') { const n = (u.searchParams.get('name') || 'render').replace(/[^\w.-]/g, '_'), b = []; for await (const c of q) b.push(c); await mkdir(join(root, 'renders'), { recursive: true }); await writeFile(join(root, 'renders', n), Buffer.concat(b)); console.log('saved renders/' + n); return r.end('ok') }
  const f = normalize(join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname))); if (!f.startsWith(root + sep)) { r.statusCode = 403; return r.end() }
  try { const d = await readFile(f); r.setHeader('content-type', type[extname(f)] || 'application/octet-stream'); r.setHeader('cache-control', 'no-store'); r.end(d) } catch { r.statusCode = 404; r.end() }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/trace.html`));
