// Finds names that are used but never defined, and other slips that only show once that line of code runs: a function called after it
// was moved to another file, an import that was forgotten or that the other file does not export, a key given twice. Needs the network the first time, to fetch ESLint.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// what the browser itself provides. Add one here when new code uses it
const BROWSER = `AbortController AbortSignal Blob ClipboardItem CSS Element Event File FileReader FontFace GPUBufferUsage GPUCommandEncoder GPUComputePassEncoder GPUDevice GPUMapMode GPUTexture GPUTextureUsage HTMLElement Image ImageData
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
// a name asked for from another of our files must be given out there
const root = new URL('../js/', import.meta.url);
const files = new Map(readdirSync(root, { recursive: true }).filter(f => f.endsWith('.js')).map(f => [new URL(f.replaceAll('\\', '/'), root).href, readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8')]));
const listed = l => l.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '').split(',').map(n => n.trim()).filter(Boolean);
const given = text => {
  const names = new Set();
  for (const m of text.matchAll(/\bexport\s*\{([^}]*)\}/g)) for (const n of listed(m[1])) names.add(n.split(/\s+as\s+/).at(-1));
  for (const m of text.matchAll(/\bexport\s+(?:async\s+)?(?:function\*?|class)\s+(\w+)/g)) names.add(m[1]);
  // export const a = …, b = …: any name given a value in the statement counts, which is a little generous
  for (const m of text.matchAll(/\bexport\s+(?:const|let|var)\s+([\s\S]*?)(?=\n(?:export|import|const|let|function|class|async|\/[/*])|$)/g)) for (const q of m[1].matchAll(/(\w+)\s*(?==[^=>])/g)) names.add(q[1]);
  for (const m of text.matchAll(/\bexport\s+(?:const|let|var)\s*[{[]([^}\]]*)[}\]]\s*=/g)) for (const n of listed(m[1])) names.add(n.split(':').at(-1).trim());
  return names;
};
const gives = new Map([...files].map(([f, text]) => [f, given(text)]));
let missing = 0;
for (const [f, text] of files)
  for (const m of text.matchAll(/\b(?:import|export)\s*(?:\w+\s*,\s*)?\{([^}]*)\}\s*from\s*'(\.[^']+)'/g)) {
    const to = new URL(m[2], f).href;
    if (!to.startsWith(root.href)) continue;
    const say = what => {
      missing++;
      console.log(`${f.slice(root.href.length)}: ${what}`);
    };
    if (!gives.has(to)) say(`there is no ${m[2]}`);
    else for (const n of listed(m[1])) if (!gives.get(to).has(n.split(/\s+as\s+/)[0])) say(`${m[2]} does not export ${n.split(/\s+as\s+/)[0]}`);
  }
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
  process.exitCode = r.status || missing ? 1 : 0;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
