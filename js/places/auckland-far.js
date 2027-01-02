// Auckland's trees from far off, over the roofs and up the volcanic cones: a dark middle under loose clumps of leaves,
// so the outline is leafy and the crown has depth. About 2 units high and 2 wide; whoever places one gives it its size.
import * as T from 'three';

const GOLD = 2.39996;
const rand = s => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** parts: middle and radius of each part of the crown. flat: height against width. leaf: colours of the clumps */
const KIND = {
  titoki: {
    parts: [[0, 1.2, 0, 0.66], [0.48, 1.05, 0.22, 0.46], [-0.46, 1.1, -0.16, 0.5], [-0.05, 1, 0.5, 0.46], [0.1, 1.02, -0.5, 0.46], [0.05, 1.58, 0.05, 0.42]],
    flat: 0.94,
    leaf: ['#3d5629', '#48632f', '#36502a', '#516b36'],
  },
  pohutukawa: {
    parts: [[0, 1.1, 0, 0.62], [0.58, 1.05, 0.25, 0.44], [-0.56, 1.12, 0.12, 0.46], [0.12, 1.08, -0.56, 0.46], [-0.16, 1.02, 0.58, 0.44], [0.2, 1.42, 0.1, 0.42]],
    flat: 0.84,
    leaf: ['#4a573b', '#566346', '#3f4b34', '#667255'],
    bloom: '#7c332b',
  },
  planetree: {
    parts: [[0, 1.3, 0, 0.58], [0.4, 1.1, 0.16, 0.42], [-0.38, 1.16, -0.14, 0.44], [0, 1.02, 0.42, 0.4], [0.06, 1.1, -0.42, 0.42], [0.02, 1.76, 0, 0.36]],
    flat: 1.08,
    leaf: ['#4b6a2e', '#587836', '#426029', '#64843f'],
  },
};

/** calm: 0 to 1, how far clumps next to each other keep to one colour. Large ones need it, or each is seen as a flat leaf */
export function crown({ parts, flat, leaf, bloom }, clumps, size, near, calm = 0) {
  const r = rand(clumps),
    pos = [], nor = [], col = [],
    c = new T.Color(),
    put = (p, n, k) => {
      pos.push(p.x, p.y, p.z);
      nor.push(n.x, n.y, n.z);
      col.push(c.r * k, c.g * k, c.b * k);
    },
    light = y => 0.42 + 0.66 * Math.min(1, Math.max(0, (y - 0.55) / 1.25)),
    out = (p, v) => new T.Vector3(p.x * 0.5, (p.y - 0.9) * 0.5 + 0.2, p.z * 0.5).addScaledVector(v, 0.7).normalize();
  const even = leaf.reduce((a, h) => a.add(new T.Color(h)), new T.Color(0, 0, 0)).multiplyScalar(1 / leaf.length);
  const all = parts.reduce((a, p) => a + p[3] ** 2, 0);
  parts.forEach(([x, y, z, R], q) => {
    const mid = new T.Vector3(x, y, z),
      g = new T.IcosahedronGeometry(R * 0.84, near && !q ? 1 : 0),
      P = g.attributes.position;
    c.set(leaf[2]);
    for (let i = 0; i < (near || q < 3 ? P.count : 0); i++) {
      const v = new T.Vector3().fromBufferAttribute(P, i),
        p = v.clone().multiply(new T.Vector3(1, flat, 1)).add(mid);
      put(p, out(p, v.normalize()), light(p.y) * 0.62);
    }
    const n = Math.round((clumps * R * R) / all),
      red = bloom && q % 2 === 1;
    for (let i = 0; i < n; i++) {
      const h = 1 - (1.72 * (i + 0.5)) / n,
        a = i * GOLD + q,
        e = Math.sqrt(1 - h * h),
        v = new T.Vector3(Math.cos(a) * e, h, Math.sin(a) * e),
        p = v.clone().multiply(new T.Vector3(1, flat, 1)).multiplyScalar(R * (0.88 + r() * 0.24)).add(mid),
        s = size * (0.65 + r() * 0.8),
        tilt = new T.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.1).add(v).normalize(),
        u = new T.Vector3().crossVectors(tilt, new T.Vector3(0.3, 1, 0.2)).normalize(),
        w = new T.Vector3().crossVectors(tilt, u),
        turn = r() * 6.283,
        N = out(p, v);
      c.set(red && h > 0.1 && r() < 0.16 ? bloom : leaf[(r() * 4) | 0]);
      if (calm) c.lerp(even, calm);
      const k = light(p.y) * (1 - 0.22 * (1 - calm) + r() * 0.44 * (1 - calm));
      for (let j = 0; j < 3; j++) {
        const t = turn + j * 2.094;
        put(p.clone().addScaledVector(u, Math.cos(t) * s).addScaledVector(w, Math.sin(t) * s), N, k);
      }
    }
  });
  // trunk, hidden behind the roofs from any further off
  const g = new T.CylinderGeometry(0.045, 0.07, 1, 5, 1, true).toNonIndexed();
  c.set('#6b6254');
  for (let i = 0; i < (near ? g.attributes.position.count : 0); i++)
    put(
      new T.Vector3().fromBufferAttribute(g.attributes.position, i).add(new T.Vector3(0, 0.5, 0)),
      new T.Vector3().fromBufferAttribute(g.attributes.normal, i),
      1,
    );
  const o = new T.BufferGeometry(),
    n = pos.length / 3;
  o.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  o.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  o.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
  o.setIndex(Array.from({ length: n }, (_, i) => i));
  return o;
}

/** blob_ for the middle distance, farblob_ beyond that and for middle-distance trees in the live view */
export function farTrees(P) {
  for (const k in KIND) {
    P['blob_' + k] = [{ g: crown(KIND[k], 620, 0.135, true), m: 'tint' }];
    P['farblob_' + k] = [{ g: crown(KIND[k], 150, 0.225), m: 'tint' }];
  }
}
