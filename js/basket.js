// A hanging basket: a lined bowl on three chains, leaves that mound up and spill over the edge, and open five-petalled flowers facing out.
import * as T from 'three';
import { Bld } from './geoms.js';

const LEAF = ['#4c6f34', '#5f8440', '#3c5a2c', '#56783a'];
const FLOWER = [['#c8477c', '#d96a98'], ['#efeae0', '#e6dccb'], ['#6f4a9a', '#8660ae']]; // petunias, in patches as they are planted

/** a flower lying open towards +z, slightly cupped; or a leaf, when there are only four corners */
function petals(n, deep) {
  const g = new T.CircleGeometry(1, n * 2);
  const p = g.attributes.position;
  for (let i = 1; i < p.count; i++) {
    const k = i % 2 ? 1 : 0.72; // petals, and the nicks between them
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, deep);
  }
  g.computeVertexNormals();
  return g;
}

/** hangs from 0.42 above its middle */
export function basket() {
  let seed = 91;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const of = l => l[(r() * l.length) | 0];
  const B = new Bld();
  const flower = petals(5, 0.3);
  const leaf = new T.BufferGeometry();
  leaf.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 0.55, 0, -0.18, 0, 1, 0, -0.55, 0, -0.18], 3));
  leaf.setIndex([0, 1, 2, 0, 2, 3]);
  leaf.computeVertexNormals();
  const facing = (g, x, y, z, out, size, col) => {
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), out.normalize());
    q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), r() * 6.283));
    B.add(g, new T.Color(col).multiplyScalar(0.85 + r() * 0.3), new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(size, size, size)));
  };

  B.add(new T.SphereGeometry(0.2, 14, 7, 0, 6.3, 1.57, 1.57), '#4a3a2a', new T.Matrix4());
  for (let i = 0; i < 3; i++) {
    const a = i * 2.09;
    B.tube([Math.cos(a) * 0.19, 0.02, Math.sin(a) * 0.19], [0, 0.42, 0], 0.005, '#22252a', 3);
  }
  for (let i = 0; i < 230; i++) {
    const bloom = i >= 165;
    const a = r() * 6.283;
    const d = (bloom ? 0.1 + 0.9 * Math.sqrt(r()) : Math.sqrt(r())) * 0.31;
    const hang = d > 0.2 ? (d - 0.2) * (0.5 + r() * 1.7) : 0;
    const y = 0.14 * (1 - (d / 0.31) ** 2) - hang + (bloom ? 0.022 : 0);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const out = new T.Vector3(x * 4 + (r() - 0.5) * 0.9, 0.75 - hang * 3 + (r() - 0.5) * 0.5, z * 4 + (r() - 0.5) * 0.9);
    if (bloom) facing(flower, x * 1.05, y, z * 1.05, out, 0.027 + r() * 0.01, of(FLOWER[((a / 2.095) | 0) % 3]));
    else facing(leaf, x, y, z, out, 0.045 + r() * 0.02, of(LEAF));
  }
  return B.geo();
}
