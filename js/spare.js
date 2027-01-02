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
  // the shadows and the screen's own buffers are drawn afresh anyway
  for (const { shadow } of [view.sun, view.sky]) {
    shadow.map?.dispose();
    shadow.map = null;
  }
  view.R.shadowMap.needsUpdate = true;
  if (view.post) {
    view.post.a?.dispose();
    view.post.b?.dispose();
    view.post.w = 0;
  }
  view.R.getContext().finish(); // or the browser would only get round to it when it next draws
}

/**
 * Gives a buffer's memory back now. Left alone it would go in the end, but browsers tidy up late, and a street's worth
 * of finished buffers was most of what a render held.
 */
export const release = b => {
  if (b instanceof ArrayBuffer && b.byteLength) b.transfer?.(0);
};
const empty = a => {
  const { buffer, byteLength } = a.array,
    own = byteLength === buffer.byteLength;
  a.array = new a.array.constructor(0);
  if (own) release(buffer);
};

/**
 * Lets each of a scene's own shapes go as soon as the tracer has packed it, rather than after the last one.
 * vendor/pathtracer.js calls userData.packed, and only then makes room for the search trees, which are half as large again. Both are our changes to it.
 */
export function shed(S) {
  S.traverse(m => {
    const g = m.geometry;
    if (!g) return;
    const packed = () => {
      for (const k in g.attributes) empty(g.attributes[k]);
      if (g.index) empty(g.index);
    };
    g.userData = { ...g.userData, packed }; // its own: three.js gives a copied shape the same userData as the first
  });
}

/** once the tracer is ready it needs none of the search trees it was built from */
export function fell(S, P) {
  P._bvhData.getAllObjectInfo(); // notes how many triangles each thing has, which it reads from the trees
  S.traverse(m => {
    const b = m.geometry?.boundsTree;
    if (!b) return;
    b._roots.forEach(release);
    b._roots = b._roots.map(() => new ArrayBuffer(0));
    if (b._indirectBuffer) b._indirectBuffer = new Uint32Array(0);
  });
}

const PIECE = 16 * 2 ** 20;
/** copies numbers to the card a piece at a time. In one go, the browser would hold them twice more on the way */
async function send(R, a) {
  const { device } = R.backend,
    { buffer, byteOffset, byteLength } = a.array,
    S = GPUBufferUsage,
    there = device.createBuffer({
      label: a.name,
      size: Math.ceil(byteLength / 4) * 4,
      usage: S.STORAGE | S.VERTEX | S.COPY_SRC | S.COPY_DST,
    });
  for (let at = 0; at < byteLength; at += PIECE) {
    device.queue.writeBuffer(there, at, buffer, byteOffset + at, Math.min(PIECE, byteLength - at));
    if (at % (PIECE * 4) === 0) await device.queue.onSubmittedWorkDone();
  }
  R.backend.get(a).buffer = there; // three.js makes its own only when it finds none
  empty(a);
}

/**
 * Gives the card the packed shapes and where everything is, and lets the page's copies go. Returns what to call each time
 * something has moved. That needs only the top of the search tree, which says where each thing is.
 */
export async function handOver(R, P) {
  const { bvh, storage } = P._bvhData,
    nodes = storage.nodes.proxyNode.value,
    top = bvh._roots.reduce((n, r) => n + (r.byteLength / 32) * 64, 0); // 64 bytes a node on the card, 32 here
  await send(R, storage.geometry.proxyNode.value);
  const kept = nodes.array.slice(0, top / 4);
  await send(R, nodes);
  nodes.array = kept;
  const there = R.backend.get(nodes).buffer;
  return () => R.backend.device.queue.writeBuffer(there, 0, nodes.array);
}

const WORKING = /^(Shadow )?Ray (Data|Queue|Intersections)$/;
/**
 * The tracer's own working space starts out blank and only the card ever uses it, yet a copy as large was made here each time
 * it grew. At 1600 pixels wide that was some 400 MB a time. Now the card makes its own.
 */
export function workOnCard(R) {
  const maker = R.backend.attributeUtils,
    make = maker.createAttribute;
  maker.createAttribute = function (a, usage) {
    if (!WORKING.test(a.name) || a.itemSize < 4) return make.call(this, a, usage);
    const own = R.backend.get(a);
    own.buffer ??= R.backend.device.createBuffer({ label: a.name, size: a.array.byteLength, usage });
    empty(a);
  };
}

const AT_ONCE = 2;
/** the card's programs are large while they are being made, so only a few are made at a time */
export function takeTurns(device) {
  const make = device.createComputePipelineAsync.bind(device),
    waiting = [];
  let busy = 0;
  const next = () => {
    if (busy >= AT_ONCE || !waiting.length) return;
    busy++;
    const [d, done, failed] = waiting.shift();
    make(d)
      .then(done, failed)
      .finally(() => {
        busy--;
        next();
      });
  };
  device.createComputePipelineAsync = d =>
    new Promise((done, failed) => {
      const { module, entryPoint, constants } = d.compute; // three.js clears its own copy as soon as it has asked
      waiting.push([{ label: d.label, layout: d.layout, compute: { module, entryPoint, ...(constants && { constants }) } }, done, failed]);
      next();
    });
}

const BATCH = 48 * 2 ** 20;
/**
 * The tracer draws every picture onto one large sheet, all in one go, so the card holds each of them twice until the last is
 * done. This puts that off, and returns a function that does it a few pictures at a time. used(image) is called once the card has one.
 */
export function inBatches(R, P, used, size1 = BATCH) {
  const sheet = P.getShadingModel().textureAtlas,
    draw = sheet._renderTextures;
  let job;
  sheet._renderTextures = (_, pictures, places) => (job = [pictures, places]);
  return async () => {
    delete sheet._renderTextures;
    if (!job) return;
    const [pictures, places] = job;
    try {
      for (let i = 0; i < pictures.length; ) {
        let n = i,
          size = 0;
        while (n < pictures.length && (n === i || size < size1)) size += pictures[n].width * pictures[n++].height * 4;
        await draw.call(sheet, R, pictures.slice(i, n), places.slice(i, n)); // only the native app's takes a while, see native.js
        R.clear = () => {}; // it wipes the whole sheet each time, which only the first batch should do
        if (size1 === BATCH) await R.backend.device.queue.onSubmittedWorkDone();
        if (used) {
          const later = new Set(pictures.slice(n).map(p => p.image));
          for (const { image } of pictures.slice(i, n)) if (!later.has(image)) used(image);
        }
        i = n;
      }
      // drawing a picture counts as changing it, so note them as they are now, or the sheet is drawn again in one go
      sheet.hashes = pictures.map((p) => `${p.source.uuid}:${p.source.version}:${p.colorSpace}`);
    } finally {
      delete R.clear;
    }
  };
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
