// Which way a surface picture runs across each shape, needed wherever a picture of bumps is laid on it. three.js works this out too, with the
// same sums, but makes two small objects for every corner: some 300 MB of them for a whole street, just when memory is tightest.
import * as T from 'three';
import { release } from './spare.js';

const [a, b, c, s, t, n, flat, side] = Array.from({ length: 8 }, () => new T.Vector3());
const [p, q, r] = Array.from({ length: 3 }, () => new T.Vector2());

/** in place of a shape's own computeTangents() */
export function tangents() {
  const { position, normal, uv } = this.attributes;
  const count = position.count;
  const along = new Float64Array(count * 3);
  const across = new Float64Array(count * 3);
  const used = new Uint8Array(count);
  const add = (list, i, v) => {
    list[i * 3] += v.x;
    list[i * 3 + 1] += v.y;
    list[i * 3 + 2] += v.z;
  };
  const end = this.index.count;
  for (let j = 0; j < end; j += 3) {
    const corners = [this.index.getX(j), this.index.getX(j + 1), this.index.getX(j + 2)];
    const [i, k, l] = corners;
    used[i] = used[k] = used[l] = 1;
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, k).sub(a);
    c.fromBufferAttribute(position, l).sub(a);
    p.fromBufferAttribute(uv, i);
    q.fromBufferAttribute(uv, k).sub(p);
    r.fromBufferAttribute(uv, l).sub(p);
    const f = 1 / (q.x * r.y - r.x * q.y);
    if (!isFinite(f)) continue; // the picture is squashed to a line here
    s.copy(b).multiplyScalar(r.y).addScaledVector(c, -q.y).multiplyScalar(f);
    t.copy(c).multiplyScalar(q.x).addScaledVector(b, -r.x).multiplyScalar(f);
    for (const v of corners) {
      add(along, v, s);
      add(across, v, t);
    }
  }
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    if (!used[i]) continue;
    n.fromBufferAttribute(normal, i);
    s.fromArray(along, i * 3);
    t.fromArray(across, i * 3);
    side.crossVectors(n, s);
    flat.copy(s).sub(n.multiplyScalar(n.dot(s))).normalize();
    flat.toArray(out, i * 4);
    out[i * 4 + 3] = side.dot(t) < 0 ? -1 : 1;
  }
  release(along.buffer);
  release(across.buffer);
  this.setAttribute('tangent', new T.BufferAttribute(out, 4));
}

/** every shape in a scene is to work it out this way */
export const leanTangents = S => S.traverse(m => m.geometry && (m.geometry.computeTangents = tangents));
