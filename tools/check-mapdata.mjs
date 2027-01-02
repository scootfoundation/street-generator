// A street must load when one map service is down or slow, and a failure of both must be reported, not waited on.
import { mapData } from '../js/real/mapdata.js';

const road = { elements: [{ type: 'way', tags: { highway: 'primary' } }] },
  say = (d, status = 200) => new Response(JSON.stringify(d), { status }),
  warn = console.warn;
let bad = 0,
  asked = [];

async function test(name, first, second, want) {
  asked = [];
  globalThis.fetch = (url, { signal }) => {
    const i = String(url).includes('dresel') ? 0 : 1;
    asked.push(i);
    return new Promise((done, fail) => {
      signal.addEventListener('abort', () => fail(signal.reason));
      const r = [first, second][i](asked.filter(a => a === i).length);
      if (r) done(r);
    });
  };
  let got;
  try {
    got = (await mapData(40, -74)).length;
  } catch {
    got = 'error';
  }
  const ok = got === want;
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${got}, asked ${asked.join()}`);
}
console.warn = () => {};
const down = () => say({}, 504),
  silent = () => null,
  good = () => say(road);
await test('first answers', good, down, 1);
await test('first down', down, good, 1);
await test('first silent', silent, good, 1);
await test('first cut short', () => say({ elements: [], remark: 'timed out' }), good, 1);
await test('first has another part of the world', () => say({ elements: [] }), good, 1);
await test('both down, then back', n => (n > 1 ? good() : down()), down, 1);
await test('both down', down, down, 'error');
console.warn = warn;
process.exit(bad ? 1 : 0);
