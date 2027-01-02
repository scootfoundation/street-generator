// A tree seen from the air, as trees of the street's own kinds. Close to, the plain shapes of shapes.js are flat shards;
// these models have branches and leaves. A crown much wider than a model is several trees grown together, or its leaves
// would be as big as plates. Used for what stands by the street, and in finished pictures for all that is not far off. No renderer.

/** those models: height, radius of the crown */
const MODEL = {
  titoki: [7.6, 2.8],
  pohutukawa: [7.2, 2.9],
  planetree: [10.2, 3.3],
  oakA: [10.4, 3.9],
  locustB: [10.6, 3.6],
};
/** for each kind a region plants, the models it may be and the share of each. The pōhutukawa model is in full flower. In early January most
 * of Auckland's gardens are green with a red crown here and there, so few are that; the rest stand for pūriri, karaka and the like */
const KINDS = {
  nz: {
    round: [['titoki', 1]],
    broad: [['titoki', 0.5], ['planetree', 0.3], ['pohutukawa', 0.2]],
    airy: [['planetree', 1]],
  },
  rest: {
    round: [['oakA', 1]],
    broad: [['oakA', 1]],
    airy: [['locustB', 1]],
  },
};
/** leaves of different trees, against those of the model: plain, deep, olive, fresh, grey-green, dark and glossy */
const GREENS = [[1, 1, 1], [0.72, 0.84, 0.8], [0.98, 0.9, 0.7], [1.06, 1.14, 0.8], [0.88, 0.94, 1.1], [0.6, 0.72, 0.66]];
const WIDEST = 1.75; // times its own width
export const REACH = 320; // metres from the camera; beyond, a shard is smaller than two dots of a large picture
/** the same through a given lens: a long one brings far trees as close as a wide one has near trees. fov: degrees, top to bottom */
export const reach = fov => REACH * Math.min(2.5, Math.max(1, Math.tan((50 * Math.PI) / 360) / Math.tan((fov * Math.PI) / 360)));
/** how much further off a crown of radius r needs leaves: those of a plain shape are as large for its size, whatever its size */
const stretch = r => Math.min(2.5, Math.max(1, r / 6.5));
const hash = (x, z, k) => {
  const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * x, z: middle of the crown. r, h: its radius and height. a: which way it is turned. col: the colour a plain shape would have.
 * Returns [{ name, x, z, a, size: [across, up, across], col }], or nothing where no model fits
 */
export function grove(reg, kind, { x, z, r, h, a }, col) {
  const kinds = (KINDS[reg] || KINDS.rest)[kind];
  if (!kinds || h < 2) return null;
  let u = hash(x, z, 40);
  const name = (kinds.find(([, share]) => (u -= share) < 0) || kinds[0])[0],
    [high, wide] = MODEL[name],
    green = name === 'pohutukawa' ? GREENS[0] : GREENS[(hash(x, z, 41) * GREENS.length) | 0], // a tint would spoil the flowers
    w = (r * 1.05) / wide,
    n = w <= WIDEST ? 1 : Math.min(7, Math.max(3, Math.round((w / 1.35) ** 2))),
    ring = n > 4 ? n - 1 : n, // five or more have one in the middle
    out = [];
  for (let i = 0; i < n; i++) {
    const mid = n === 1 || i === ring,
      t = a + ((i + (hash(x, z, i) - 0.5) * 0.5) / ring) * 6.283,
      side = n === 1 ? w : (ring === n ? 0.6 : 0.5) * w * (0.9 + hash(x, z, i + 9) * 0.25),
      off = mid ? 0 : r - side * wide * 0.95,
      up = (h / high) * (mid ? 1 : 0.8 + hash(x, z, i + 19) * 0.2),
      tone = n === 1 ? 1 : 0.92 + hash(x, z, i + 29) * 0.16;
    out.push({
      name,
      x: x + Math.cos(t) * off,
      z: z + Math.sin(t) * off,
      a: a + i * 2.4,
      size: [side, Math.max(up, side * 0.6), side],
      col: col.map((v, k) => (0.35 + v * 0.65) * tone * green[k]),
    });
  }
  return out;
}

/**
 * For a finished picture. mesh: copies of one plain tree. Those near the camera are added to `into` as models,
 * { name: { m, c } }, and the rest come back as { A, C, n }.
 */
export function regrow(mesh, v, into) {
  const A = mesh.instanceMatrix.array,
    C = mesh.instanceColor.array,
    eye = v.cam.position,
    far = [],
    most = reach(v.cam.fov),
    kind = mesh.userData.around.replace('tree_', '');
  for (let i = 0; i < mesh.count; i++) {
    const m = A.subarray(i * 16, i * 16 + 16),
      tree = { x: m[12], z: m[14], r: Math.hypot(m[0], m[2]) / 1.12, h: m[5] * 2, a: Math.atan2(m[2], m[0]) },
      near = Math.hypot(m[12] - eye.x, m[13] - eye.y, m[14] - eye.z) < most * stretch(tree.r),
      all = near && grove(v.out.rec.reg, kind, tree, [...C.subarray(i * 3, i * 3 + 3)]);
    if (!all) {
      far.push(i);
      continue;
    }
    for (const t of all) {
      const q = (into[t.name] ||= { m: [], c: [] });
      const [w, up] = t.size,
        c = Math.cos(t.a) * w,
        s = Math.sin(t.a) * w;
      q.m.push(c, 0, -s, 0, 0, up, 0, 0, s, 0, c, 0, t.x, m[13], t.z, 1);
      q.c.push(...t.col);
    }
  }
  const n = far.length,
    a = new Float32Array(n * 16),
    c = new Float32Array(n * 3);
  far.forEach((i, j) => {
    a.set(A.subarray(i * 16, i * 16 + 16), j * 16);
    c.set(C.subarray(i * 3, i * 3 + 3), j * 3);
  });
  return { A: a, C: c, n };
}
