// What a picture needs again each time something in it moves. The tracer reads all of the search trees and packed shapes
// for that, which is most of the street, but uses very little of them: one box for each thing, and the corners of
// whatever glows. Those are noted here, so that the rest can go (spare.js).
import * as T from 'three';

/** call once the scene is set, and before anything is let go */
export function keep(P) {
  const data = P._bvhData;
  boxes(data.bvh);
  glows(data, P.getShadingModel());
}

/** the box round each part of each thing, in its own space */
function boxes(tree) {
  const { primitiveBuffer: parts, primitiveBufferStride: stride } = tree,
    n = parts.length / stride,
    box = new Float32Array(n * 6),
    place = new T.Matrix4(),
    into = new T.Matrix4(),
    b = new T.Box3();
  for (let i = 0; i < n; i++) {
    const a = parts[i * stride],
      at = parts[i * stride + 1],
      thing = tree.objects[tree.getObjectId(a)],
      own = tree.bvhMap.get(thing)[tree.getInstanceId(a)],
      root = own._roots[tree.getBVHRootIndex(at)];
    box.set(new Float32Array(root, tree.getBVHNodeIndex(at) * 4, 6), i * 6);
  }
  tree.writePrimitiveBounds = (i, out, o) => {
    const a = parts[i * stride],
      thing = tree.objects[tree.getObjectId(a)];
    if (thing.isInstancedMesh || thing.isBatchedMesh) {
      thing.getMatrixAt(tree.getInstanceId(a), place);
      place.premultiply(thing.matrixWorld);
    } else place.copy(thing.matrixWorld);
    place.premultiply(into.copy(tree.matrixWorld).invert());
    b.min.fromArray(box, i * 6);
    b.max.fromArray(box, i * 6 + 3);
    b.applyMatrix4(place);
    b.min.toArray(out, o);
    b.max.toArray(out, o + 3);
  };
}

/** the corners of everything that gives off light, which is sampled as a lamp wherever it has moved to */
function glows(data, model) {
  const { stride, members } = data.attributeLayout,
    at = members.find(m => m.name === 'position').offset,
    packed = data.storage.geometry.proxyNode.value.array,
    real = new Float32Array(packed.buffer, packed.byteOffset, packed.length),
    kept = new Map(),
    shared = new Map(); // a hundred of the same lamp have the same corners
  for (const o of data.getAllObjectInfo()) {
    if (!(model.getEmissiveLuminance(data.getMaterial(o)) > 0)) continue;
    const { indexOffset, attributesOffset, primitiveOffset: first, primitiveCount: n } = o,
      name = [indexOffset, first, n].join();
    let p = shared.get(name);
    if (!p) {
      p = new Float32Array(n * 9);
      for (let i = 0; i < n * 3; i++) {
        const c = attributesOffset + at + packed[indexOffset + first * 3 + i] * stride;
        for (let k = 0; k < 3; k++) p[i * 3 + k] = real[c + k];
      }
      shared.set(name, p);
    }
    kept.set(o.objectIndex, { first, n, p });
  }
  const tri = new T.Triangle(),
    place = new T.Matrix4(),
    size = data.storage.objects.proxyNode.value.array.length / data._packedObjects.length;
  data.forEachTriangle = (i, then) => {
    const { first, n, p } = kept.get(i),
      list = data.storage.objects.proxyNode.value.array;
    place.fromArray(new Float32Array(list.buffer, list.byteOffset, list.length), i * size);
    for (let j = 0; j < n; j++) {
      tri.a.fromArray(p, j * 9).applyMatrix4(place);
      tri.b.fromArray(p, j * 9 + 3).applyMatrix4(place);
      tri.c.fromArray(p, j * 9 + 6).applyMatrix4(place);
      then(tri, first + j);
    }
  };
}
