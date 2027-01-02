// A backpack: a soft bag lying flat on the back, and two flat straps that follow the shoulders and chest.
import * as T from 'three';

// where the straps run, measured from the middle of the back on our own people, who come in two builds: [out from the spine, up, forwards]
const STRAPS = {
  pack: [[0.085, 0.13, -0.01], [0.1, 0.175, 0.03], [0.115, 0.203, 0.08], [0.12, 0.21, 0.13], [0.122, 0.19, 0.18], [0.122, 0.13, 0.228], [0.12, 0.03, 0.262], [0.13, -0.07, 0.262], [0.155, -0.15, 0.2], [0.17, -0.2, 0.08]],
  packw: [[0.08, 0.13, -0.01], [0.095, 0.195, 0.025], [0.105, 0.205, 0.065], [0.108, 0.192, 0.11], [0.11, 0.15, 0.155], [0.112, 0.085, 0.195], [0.115, 0, 0.228], [0.125, -0.08, 0.215], [0.14, -0.15, 0.16], [0.15, -0.2, 0.06]],
};
const WIDE = 0.05;

/** a flat band along a line, its face turned away from the body */
function band(line) {
  const at = new T.CatmullRomCurve3(line.map(p => new T.Vector3(...p)));
  const n = 18;
  const pos = [];
  const index = [];
  for (let k = 0; k <= n; k++) {
    const p = at.getPoint(k / n);
    const t = at.getTangent(k / n);
    const wide = (k > n * 0.75 ? 0.5 : 1) * WIDE / 2;
    const side = new T.Vector3(Math.sign(p.x), 0, 0).addScaledVector(t, -t.x * Math.sign(p.x)).normalize();
    const out = new T.Vector3().crossVectors(side, t).normalize();
    if (out.dot(new T.Vector3(0, 0.6 - k / n, k / n - 0.1)) < 0) out.negate();
    for (const [a, b] of [[-1, 0], [-1, 0.01], [1, 0.01], [1, 0]]) pos.push(...p.clone().addScaledVector(side, a * wide).addScaledVector(out, b).toArray());
    if (k) for (let j = 0; j < 3; j++) {
      const [a, b, c, d] = [(k - 1) * 4 + j, (k - 1) * 4 + j + 1, k * 4 + j, k * 4 + j + 1];
      index.push(a, b, c, b, d, c);
    }
  }
  // wound so that the front shows
  const [a, b, c] = [1, 2, 5].map(i => new T.Vector3(...pos.slice(i * 3, i * 3 + 3)));
  const mid = at.getPoint(0.5 / n);
  const faces = b.clone().sub(a).cross(c.clone().sub(a)).dot(a.clone().add(b).multiplyScalar(0.5).sub(mid));
  const first = index.slice(6, 9).map(i => new T.Vector3(...pos.slice(i * 3, i * 3 + 3)));
  const seen = first[1].clone().sub(first[0]).cross(first[2].clone().sub(first[0])).dot(b.clone().sub(a).cross(c.clone().sub(a)));
  if (faces * seen < 0) index.reverse();
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(index);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** B: a Bld to add to; soft: the padded box from carried.js; kind: 'pack', or 'packw' for the slighter build */
export function backpack(B, soft, kind) {
  const at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);
  const shape = (x, y, z) => [x * (1 - 0.16 * Math.max(0, y) ** 2 - 0.12 * z * z * (z < 0 ? 1 : 0)), y - 0.1 * x * x * Math.max(0, y), z > 0 ? z : z * (1 - 0.4 * y * y)];
  B.add(soft(0.3, 0.46, 0.16, shape), '#ffffff', at(0, -0.07, -0.07));
  B.add(soft(0.24, 0.2, 0.07, shape), '#c8c8c8', at(0, -0.16, -0.165));
  B.box(0, 0, -0.152, 0.23, 0.012, 0.012, '#555555');
  for (const e of [-1, 1]) B.add(band(STRAPS[kind].map(([x, y, z]) => [x * e, y, z])), '#3c3c3c');
  return B;
}
