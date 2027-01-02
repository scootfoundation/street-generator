// Opens assets/models.bin, the packed people, trees and tables. tools/pack-models.mjs writes it from tools/models.
// Every number is kept as its difference from a close relative, high and low bytes apart, which zips far smaller.
// A person's surface directions are not stored at all: they are worked out from the shape.
export const STEP = 5; // people's positions are kept to half a millimetre

/** signed differences as unsigned bytes: small ones of either sign stay small */
const unzig = v => (v >>> 1) ^ -(v & 1);

/** for each corner, the closest corner before it that shares a triangle: the two move almost alike */
export function parents(ix, rest, v) {
  const par = new Int32Array(v),
    best = new Float64Array(v).fill(Infinity);
  for (let a = 1; a < v; a++) par[a] = a - 1;
  for (let t = 0; t < ix.length; t += 3)
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 3; k++) {
        const a = ix[t + j],
          c = ix[t + k];
        if (c >= a) continue;
        let d = 0;
        for (let q = 0; q < 3; q++) d += Math.abs(rest[a * 3 + q] - rest[c * 3 + q]);
        if (d < best[a]) {
          best[a] = d;
          par[a] = c;
        }
      }
  return par;
}

/** smooth surface directions for every frame, as signed bytes. P: positions, all frames one after another */
export function facing(ix, P, v, f) {
  const seen = new Map(),
    at = new Uint16Array(v); // corners in the same place share one direction, or every seam in the picture would show
  for (let a = 0; a < v; a++) {
    const k = P[a * 3] + ',' + P[a * 3 + 1] + ',' + P[a * 3 + 2];
    if (!seen.has(k)) seen.set(k, seen.size);
    at[a] = seen.get(k);
  }
  const out = new Int8Array(v * f * 3),
    N = new Float64Array(seen.size * 3),
    own = new Float64Array(v * 3); // the corner's own triangles alone
  for (let fr = 0; fr < f; fr++) {
    const o = fr * v * 3;
    N.fill(0);
    own.fill(0);
    for (let t = 0; t < ix.length; t += 3) {
      const a = o + ix[t] * 3,
        b = o + ix[t + 1] * 3,
        c = o + ix[t + 2] * 3,
        ux = P[b] - P[a],
        uy = P[b + 1] - P[a + 1],
        uz = P[b + 2] - P[a + 2],
        wx = P[c] - P[a],
        wy = P[c + 1] - P[a + 1],
        wz = P[c + 2] - P[a + 2],
        x = uy * wz - uz * wy,
        y = uz * wx - ux * wz,
        z = ux * wy - uy * wx;
      for (let j = 0; j < 3; j++) {
        const n = at[ix[t + j]] * 3;
        N[n] += x;
        N[n + 1] += y;
        N[n + 2] += z;
        const m = ix[t + j] * 3;
        own[m] += x;
        own[m + 1] += y;
        own[m + 2] += z;
      }
    }
    for (let a = 0; a < v; a++) {
      const n = at[a] * 3,
        m = a * 3,
        along = N[n] * own[m] + N[n + 1] * own[m + 1] + N[n + 2] * own[m + 2],
        size = own[m] ** 2 + own[m + 1] ** 2 + own[m + 2] ** 2;
      // locks of hair are two sheets back to back: shared, their directions cancel out, and no direction at all draws as white
      const [from, k] = along > 0.2 * size ? [N, n] : [own, m],
        l = Math.hypot(from[k], from[k + 1], from[k + 2]);
      if (!l) out[o + a * 3 + 1] = 127;
      else for (let q = 0; q < 3; q++) out[o + a * 3 + q] = Math.round((from[k + q] / l) * 127);
    }
  }
  return out;
}

/** reads `count` groups of `n` numbers, each the difference from the group before it */
function runs(src, o, count, n, out, at = 0) {
  const len = count * n;
  for (let q = 0; q < n; q++)
    for (let a = 0, s = 0; a < count; a++) {
      const i = o + q * count + a;
      s += unzig(src[i] | (src[i + len] << 8));
      out[at + a * n + q] = s;
    }
  return o + len * 2;
}

function person(src, o, { i, v, f, size }) {
  const buf = new ArrayBuffer(size),
    ix = new Uint16Array(buf, 0, i);
  let to = i * 2 + (i % 2 ? 2 : 0);
  o = runs(src, o, i, 1, ix);
  o = runs(src, o, v, 2, new Uint16Array(buf, to, v * 2));
  to += v * 4;
  const S = new Int32Array(v * f * 3),
    P = new Int16Array(buf, to, v * f * 3),
    len = v * (f - 1) * 3;
  o = runs(src, o, v, 3, S);
  const par = parents(ix, S, v),
    move = new Int32Array(v);
  for (let q = 0; q < 3; q++)
    for (let fr = 1; fr < f; fr++)
      for (let a = 0; a < v; a++) {
        const k = o + (q * (f - 1) + fr - 1) * v + a;
        move[a] = unzig(src[k] | (src[k + len] << 8)) + (a ? move[par[a]] : 0);
        S[(fr * v + a) * 3 + q] = S[((fr - 1) * v + a) * 3 + q] + move[a];
      }
  for (let k = 0; k < S.length; k++) P[k] = S[k] * STEP;
  new Int8Array(buf, to + v * f * 6, v * f * 3).set(facing(ix, S, v, f));
  return [buf, o + len * 2];
}

/** parts: [bytes from the start, kind of number, how many groups, numbers in a group] */
function mesh(src, o, { parts, size }) {
  const buf = new ArrayBuffer(size);
  for (const [at, kind, count, n] of parts)
    o = runs(src, o, count, n, new { u2: Uint16Array, u4: Uint32Array, i2: Int16Array, i1: Int8Array }[kind](buf, at, count * n));
  return [buf, o];
}

/** the unzipped pack: { name: ArrayBuffer } */
export function unpack(src) {
  const n = new DataView(src.buffer, src.byteOffset).getUint32(0, true),
    index = JSON.parse(new TextDecoder().decode(src.subarray(4, 4 + n))),
    out = {};
  let o = 4 + n;
  for (const [name, d] of Object.entries(index)) [out[name], o] = (d.f ? person : mesh)(src, o, d);
  return out;
}

/** progress(share) is called as it downloads */
export async function openPack(response, progress) {
  if (!response.ok) throw Error('models.bin ' + response.status);
  const size = +response.headers.get('content-length');
  let got = 0;
  const count = new TransformStream({
    transform(piece, out) {
      got += piece.length;
      if (size) progress?.(Math.min(1, got / size));
      out.enqueue(piece);
    },
  });
  const s = response.body.pipeThrough(count).pipeThrough(new DecompressionStream('gzip'));
  return unpack(new Uint8Array(await new Response(s).arrayBuffer()));
}
