// Which way a surface picture runs across each shape, needed wherever a picture of bumps is laid on it. three.js works this out too, with the
// same sums, but makes two small objects for every corner: some 300 MB of them for a whole street, just when memory is tightest.
import * as T from 'three';
import { release } from './spare.js';

/** a shape's numbers as they are kept, or a plain copy when they are kept in another way */
function list(a) {
  if (a.array && !a.normalized && !a.isInterleavedBufferAttribute) return a.array;
  const n = a.itemSize;
  const r = new Float64Array(a.count * n);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) r[i * n + k] = a.getComponent(i, k);
  return r;
}

/** in place of a shape's own computeTangents() */
export function tangents() {
  const { position, normal, uv } = this.attributes;
  const count = position.count;
  const P = list(position);
  const N = list(normal);
  const U = list(uv);
  const I = list(this.index);
  const [p, n, u] = [position.itemSize, normal.itemSize, uv.itemSize];
  const along = new Float64Array(count * 3);
  const across = new Float64Array(count * 3);
  const used = new Uint8Array(count);
  const end = this.index.count;
  for (let j = 0; j < end; j += 3) {
    const i = I[j];
    const k = I[j + 1];
    const l = I[j + 2];
    used[i] = used[k] = used[l] = 1;
    const u0 = U[i * u];
    const v0 = U[i * u + 1];
    const qx = U[k * u] - u0;
    const qy = U[k * u + 1] - v0;
    const rx = U[l * u] - u0;
    const ry = U[l * u + 1] - v0;
    const f = 1 / (qx * ry - rx * qy);
    if (!isFinite(f)) continue; // the picture is squashed to a line here
    for (let e = 0; e < 3; e++) {
      const a = P[i * p + e];
      const b = P[k * p + e] - a;
      const c = P[l * p + e] - a;
      const s = (b * ry + c * -qy) * f;
      const t = (c * qx + b * -rx) * f;
      along[i * 3 + e] += s;
      along[k * 3 + e] += s;
      along[l * 3 + e] += s;
      across[i * 3 + e] += t;
      across[k * 3 + e] += t;
      across[l * 3 + e] += t;
    }
  }
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    if (!used[i]) continue;
    const nx = N[i * n];
    const ny = N[i * n + 1];
    const nz = N[i * n + 2];
    const sx = along[i * 3];
    const sy = along[i * 3 + 1];
    const sz = along[i * 3 + 2];
    const d = nx * sx + ny * sy + nz * sz;
    const x = sx - nx * d;
    const y = sy - ny * d;
    const z = sz - nz * d;
    const m = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    out[i * 4] = x * m;
    out[i * 4 + 1] = y * m;
    out[i * 4 + 2] = z * m;
    const side = (ny * sz - nz * sy) * across[i * 3] + (nz * sx - nx * sz) * across[i * 3 + 1] + (nx * sy - ny * sx) * across[i * 3 + 2];
    out[i * 4 + 3] = side < 0 ? -1 : 1;
  }
  release(along.buffer);
  release(across.buffer);
  this.setAttribute('tangent', new T.BufferAttribute(out, 4));
}

/** every shape in a scene is to work it out this way */
export const leanTangents = S => S.traverse(m => m.geometry && (m.geometry.computeTangents = tangents));
