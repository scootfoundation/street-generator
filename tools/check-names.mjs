// Finds names that are used but never defined, and other slips that only show once that line of code runs: a function called after it
// was moved to another file, an import that was forgotten, a key given twice. Needs the network the first time, to fetch ESLint.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// what the browser itself provides. Add one here when new code uses it
const BROWSER = `AbortController AbortSignal Blob ClipboardItem CSS Element Event File FileReader FontFace GPUBufferUsage HTMLElement Image ImageData
  MutationObserver OffscreenCanvas Path2D ResizeObserver Response TextDecoder TextEncoder TransformStream URL URLSearchParams Worker
  addEventListener atob btoa caches clearInterval clearTimeout console createImageBitmap crypto devicePixelRatio document fetch
  getComputedStyle getSelection globalThis history innerHeight innerWidth localStorage location matchMedia navigator onmessage onresize
  performance postMessage process queueMicrotask removeEventListener requestAnimationFrame self sessionStorage setInterval setTimeout
  structuredClone window DecompressionStream`.split(/\s+/);
const RULES = `no-undef no-dupe-keys no-dupe-args no-dupe-else-if no-duplicate-case no-const-assign no-func-assign no-import-assign
  no-redeclare no-self-assign no-self-compare no-unreachable no-unsafe-negation no-unsafe-optional-chaining use-isnan
  no-constant-binary-expression`.split(/\s+/);

const config = [
  {
    files: ['**/*.js'],
    languageOptions: { ecmaVersion: 2025, sourceType: 'module', globals: Object.fromEntries(BROWSER.map(k => [k, 'readonly'])) },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: Object.fromEntries(RULES.map(k => [k, 'error'])),
  },
];
const dir = mkdtempSync(join(tmpdir(), 'names-'));
try {
  const file = join(dir, 'eslint.config.mjs');
  writeFileSync(file, 'export default ' + JSON.stringify(config));
  const r = spawnSync('npx', ['--yes', 'eslint@9.39.1', '--config', file, 'js'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    encoding: 'utf8',
    shell: process.platform === 'win32', // npx is a script there
  });
  console.log(r.stdout || r.stderr || 'names ok');
  process.exitCode = r.status ? 1 : 0;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
