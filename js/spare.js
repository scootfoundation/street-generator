// Gives memory back while a picture is made. A whole street in full detail is large, and without this the browser
// holds it several times over: for the live view, as shapes, as search trees, and packed for the graphics card.

/**
 * Takes the live view's shapes and pictures off the graphics card. Nothing is lost: three.js keeps its own copy of each
 * and puts it back the next time it draws. Pictures that were drawn on the card itself are left, as they have no copy.
 */
export function park(view) {
  const seen = new Set(),
    drop = x => {
      if (!x || seen.has(x)) return;
      seen.add(x);
      x.dispose();
    };
  view.scene.traverse(m => {
    if (m.geometry) drop(m.geometry);
    for (const q of [m.material].flat())
      for (const k in q || {}) if (q[k]?.isTexture && q[k].image && !q[k].isRenderTargetTexture) drop(q[k]);
  });
}

const empty = a => {
  a.array = new a.array.constructor(0);
};

/**
 * Lets each of a scene's own shapes go as soon as the tracer has packed it, rather than after the last one.
 * vendor/pathtracer.js calls userData.packed.
 */
export function shed(S) {
  S.traverse(m => {
    const g = m.geometry;
    if (!g) return;
    g.userData.packed = () => {
      for (const k in g.attributes) empty(g.attributes[k]);
      if (g.index) empty(g.index);
    };
  });
}

/** once the tracer is ready it needs none of the search trees it was built from */
export function fell(S, P) {
  P._bvhData.getAllObjectInfo(); // notes how many triangles each thing has, which it reads from the trees
  S.traverse(m => {
    const b = m.geometry?.boundsTree;
    if (!b) return;
    b._roots = b._roots.map(() => new ArrayBuffer(0));
    if (b._indirectBuffer) b._indirectBuffer = new Uint32Array(0);
  });
}

/** once the card has drawn with them it has its own copy of the packed shapes and of where things are. Only for a picture in which nothing moves */
export function handOver(P) {
  const { geometry, nodes } = P._bvhData.storage;
  empty(geometry.proxyNode.value);
  empty(nodes.proxyNode.value);
}

/** pictures at half their size, a quarter of the memory, for computers that are short of it */
export function half(image) {
  const { width: w, height: h } = image || {};
  if (!(w >= 512 && h >= 512) || image.data) return image;
  const c = document.createElement('canvas');
  c.width = w >> 1;
  c.height = h >> 1;
  c.getContext('2d').drawImage(image, 0, 0, c.width, c.height);
  return c;
}

/** does this computer say it has little memory? Browsers that keep quiet are taken to have enough */
export const short = () => (navigator.deviceMemory || 8) <= 4;
