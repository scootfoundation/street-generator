// The published page asks at once only for what the first screen needs. Street files competing with it made a first visitor
// look at an empty page for 13 seconds. Runs tools/preload.mjs on a copy of index.html.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'),
  at = mkdtempSync(join(tmpdir(), 'page-'));
let bad = 0;
const fail = t => {
  bad++;
  console.log(t);
};
try {
  for (const d of ['js', 'vendor', 'assets']) symlinkSync(join(root, d), join(at, d));
  writeFileSync(join(at, 'index.html'), readFileSync(join(root, 'index.html')));
  execFileSync(process.execPath, [join(root, 'tools/preload.mjs'), join(at, 'index.html')]);
  const html = readFileSync(join(at, 'index.html'), 'utf8'),
    now = [...html.matchAll(/^<link rel="(?:modulepreload|preload)"[^>]*href="([^"]+)">/gm)].map(m => m[1]),
    size = now.reduce((n, f) => n + gzipSync(readFileSync(join(at, f))).length, 0) / 1000;
  for (const f of now) if (/^assets|three|view3d/.test(f)) fail(f + ' is for the street, but the first screen would wait for it');
  if (size > 450) fail(`the first screen asks for ${size | 0} kB of code; keep it under 450`);
  if (!/function fetchStreet/.test(html) || !html.includes('assets/models.bin')) fail('the street files are not listed for later');
  console.log(now.length, 'files,', size | 0, 'kB for the first screen');
} finally {
  rmSync(at, { recursive: true });
}
process.exit(bad ? 1 : 0);
