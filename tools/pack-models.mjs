// Packs tools/models (the full-size people, trees and tables) into assets/models.bin, which js/unpack.js opens.
// Run it after changing anything in tools/models: node tools/pack-models.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { facing, parents, STEP } from '../js/unpack.js';

const root = new URL('..', import.meta.url),
  read = f => readFileSync(new URL(f, root), 'utf8'),
  json = f => JSON.parse(read(f));

/** everything in tools/models: { name: ArrayBuffer } */
export function sources() {
  const out = {};
  for (const p of ['models', 'models2']) {
    const b = Buffer.from(read(`tools/models/${p}.txt`), 'base64');
    for (const [k, [at, n]] of Object.entries(json(`tools/models/${p}.json`)))
      if (k.endsWith('.bin')) out[k] = new Uint8Array(b.subarray(at, at + n)).buffer;
  }
  return out;
}

const zig = v => (v << 1) ^ (v >> 31);

/** low bytes, then high bytes */
function bytes(d) {
  const out = new Uint8Array(d.length * 2);
  d.forEach((v, i) => {
    const z = zig(v);
    if (z > 65535 || z < 0) throw Error('a step too large to pack: ' + v);
    out[i] = z & 255;
    out[i + d.length] = z >> 8;
  });
  return out;
}

function runs(a, count, n) {
  const d = [];
  for (let q = 0; q < n; q++) for (let i = 0; i < count; i++) d.push(a[i * n + q] - (i ? a[(i - 1) * n + q] : 0));
  return bytes(wrap(d, a));
}
/** unsigned 16-bit numbers may take the short way round: reading them back wraps to the same value */
const wrap = (d, a) => (a instanceof Uint16Array || a instanceof Int16Array ? d.map(v => (v << 16) >> 16) : d);

function person(b, { i, v, f }) {
  const ix = new Uint16Array(b, 0, i);
  let o = i * 2 + (i % 2 ? 2 : 0);
  const uv = new Uint16Array(b, o, v * 2);
  o += v * 4;
  const S = Int32Array.from(new Int16Array(b, o, v * f * 3), x => Math.round(x / STEP)),
    par = parents(ix, S, v),
    d = [];
  for (let q = 0; q < 3; q++)
    for (let fr = 1; fr < f; fr++) {
      const move = a => S[(fr * v + a) * 3 + q] - S[((fr - 1) * v + a) * 3 + q];
      for (let a = 0; a < v; a++) d.push(move(a) - (a ? move(par[a]) : 0));
    }
  // directions the shape cannot give: where sheets lie back to back, and the few that would be out by over 15 degrees
  const N = new Int8Array(b, o + v * f * 6, v * f * 3),
    M = facing(ix, S, v, f),
    at = [],
    real = [];
  for (let a = 0; a < v * f; a++) {
    const p = N.subarray(a * 3, a * 3 + 3),
      q = M.subarray(a * 3, a * 3 + 3);
    if ((p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / (Math.hypot(...p) * Math.hypot(...q)) > 0.966) continue;
    at.push(a);
    real.push(...p);
  }
  return [
    { i, v, f, size: b.byteLength, kept: at.length },
    [
      runs(ix, i, 1),
      runs(uv, v, 2),
      runs(S, v, 3),
      bytes(d),
      runs(Uint16Array.from(at), at.length, 1),
      runs(Int8Array.from(real), at.length, 3),
    ],
  ];
}

const pad = n => n + ((4 - (n % 4)) % 4);
/** one or more shapes in a row, as view3d.js reads them: triangles, positions, directions, picture corners */
function mesh(b, list) {
  const parts = [],
    out = [];
  let o = 0;
  const add = (kind, K, count, n) => {
    parts.push([o, kind, count, n]);
    out.push(runs(new K(b, o, count * n), count, n));
    o += count * n * K.BYTES_PER_ELEMENT;
  };
  for (const { v, i } of list) {
    v > 65535 ? add('u4', Uint32Array, i, 1) : add('u2', Uint16Array, i, 1);
    o = pad(o);
    add('i2', Int16Array, v, 3);
    o = pad(o);
    add('i1', Int8Array, v, 3);
    o = pad(o);
    add('i2', Int16Array, v, 2);
  }
  if (o !== b.byteLength) throw Error(`read ${o} of ${b.byteLength} bytes`);
  return [{ parts, size: b.byteLength }, out];
}

export function pack() {
  const src = sources(),
    index = {},
    body = [],
    put = (name, [d, out]) => {
      index[name] = d;
      body.push(...out);
    };
  for (const m of json('assets/people.json')) put(m.n + '.bin', person(src[m.n + '.bin'], m));
  for (const t of json('assets/trees.json')) put(t.n + '.bin', mesh(src[t.n + '.bin'], [t.b, t.l]));
  put('cafe.bin', mesh(src['cafe.bin'], json('assets/cafe.json')));
  const head = Buffer.from(JSON.stringify(index)),
    n = Buffer.alloc(4);
  n.writeUInt32LE(head.length);
  return gzipSync(Buffer.concat([n, head, ...body]), { level: 9 });
}

if (process.argv[1]?.endsWith('pack-models.mjs')) {
  const b = pack();
  writeFileSync(new URL('assets/models.bin', root), b);
  console.log(`assets/models.bin ${(b.length / 1e6).toFixed(2)} MB`);
}
