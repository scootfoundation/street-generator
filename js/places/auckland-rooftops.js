// What is up on each flat roof of auckland-dense.js: a lift or a stair, machines, and then panels, a garden or next to nothing,
// so that no two neighbours look alike from above. Models are in auckland-roof-props.js. No renderer.
const SHRUBS = ['bushA', 'bushB', 'plant_flax', 'plant_grass', 'plant_shrub', 'plant_flaxlow'];
const SHADE = [
  [0.55, 0.52, 0.46],
  [0.14, 0.2, 0.28],
  [0.33, 0.14, 0.1],
  [0.2, 0.27, 0.2],
];
const RENDER = [
  [0.42, 0.41, 0.39],
  [0.3, 0.3, 0.3],
  [0.19, 0.2, 0.21],
  [0.5, 0.47, 0.42],
];

/**
 * w, d: size of the roof. at(a, b): the point a metres along its front and b metres back. U, N: along the front, and out to the
 * street. top: its height. tone: the colour of the building. r: numbers of its own. far: too far off for plants and people
 */
export function rooftop(o, { w, d, at, U, N, top, tone, r, far }) {
  const pick = l => l[(r() * l.length) | 0],
    // turn 0 faces the street, 1 to 3 are quarter turns
    put = (name, a, b, turn = 0, size = [1, 1, 1], col) => {
      const p = at(a, b),
        z = [N, U, [-N[0], -N[1]], [-U[0], -U[1]]][turn & 3],
        x = [z[1], -z[0]];
      o.put(name, [x[0] * size[0], 0, x[1] * size[0], 0, 0, size[1], 0, 0, z[0] * size[2], 0, z[1] * size[2], 0, p[0], top, p[1], 1], col);
    };
  if (w < 6 || d < 8) return;
  const hut = r() < 0.62,
    u = w * (0.28 + r() * 0.44),
    wall = r() < 0.5 ? tone.map(v => v * 0.85 + 0.02) : pick(RENDER);
  put(hut ? 'liftroom' : 'stairhut', u, d * (0.58 + r() * 0.06), (r() * 4) | 0, [0.85 + r() * 0.3, 0.85 + r() * 0.3, 0.85 + r() * 0.25], wall);
  // machines stand together at the back, in one row
  const many = 1 + ((r() * Math.min(4, w / 4)) | 0),
    from = 1.6 + r() * Math.max(0, w - 3.2 - many * 2),
    k = 0.6 + r() * 0.35,
    steel = 0.3 + r() * 0.2,
    turned = (r() * 2) | 0;
  for (let i = 0; i < many && from + i * 1.9 < w - 1; i++) put('hvac', from + i * 1.9, d * 0.86, turned, [k, k, k], [steel, steel * 1.01, steel * 1.02]);
  const use = r(),
    deep = d * 0.58 - 2.8; // what is free in front of the hut
  if (use < 0.34 && w > 8) {
    // panels face north, which is -z
    let turn = 0,
      best = 9;
    [N, U, [-N[0], -N[1]], [-U[0], -U[1]]].forEach((z, i) => z[1] < best && ((best = z[1]), (turn = i)));
    const along = turn % 2 ? [2.1, 4.5] : [4.5, 2.1],
      cols = Math.floor((w - 2) / along[0]),
      rows = Math.max(1, Math.floor(deep / along[1])),
      skip = r() * 0.3;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (r() > skip) put('solar', w / 2 + (i - (cols - 1) / 2) * along[0], 1.3 + along[1] * (j + 0.5), turn);
  } else if (use < 0.72 && w > 8) {
    const sit = 2.6 + r() * (w - 5.2),
      v = 1.4 + deep * 0.62;
    if (r() < 0.6) put('pergola', sit, v, (r() * 2) | 0);
    else if (!far) put('brolly', sit, v, 0, [1, 1, 1], pick(SHADE));
    if (far) return;
    put('cafe', sit, v, (r() * 2) | 0);
    const n = (r() * 4) | 0;
    for (let i = 0; i < n; i++) {
      const p = at(sit + (i % 2 ? 1.5 : -1.5) + r() * 0.5, v + (i > 1 ? 1 : -0.4));
      o.people.push({ x: p[0], y: top, z: p[1], a: r() * 6.3, pose: pick(['talk', 'cup', 'idle', 'look']), seat: 0, r: r() });
    }
    // beds of different lengths along the front edge, planted thickly and each with its own mix
    for (let a = 1; a < w - 2; ) {
      const l = Math.min(w - 1 - a, 1.4 + r() * 3.2),
        kinds = [pick(SHRUBS), pick(SHRUBS)];
      put('box', a + l / 2, 1.9, 0, [l, 0.5, 0.95], [0.3, 0.27, 0.23]);
      for (let e = 0.35; e < l - 0.2; e += 0.55) {
        const p = at(a + e, 1.42 + (r() - 0.5) * 0.3),
          kind = kinds[+(r() < 0.4)],
          z = /^bush/.test(kind) ? 0.8 + r() * 0.9 : 0.9 + r() * 0.5;
        o.at(kind, p[0], top + 0.42, p[1], r() - 0.5, r() - 0.5, z, [0.9, 0.95, 0.85]);
      }
      if (r() < 0.25) {
        const p = at(a + l / 2, 1.42);
        o.at(pick(['titoki', 'pohutukawa']), p[0], top + 0.42, p[1], r() - 0.5, r() - 0.5, 0.34 + r() * 0.14, [1, 1, 1]);
      }
      a += l + 0.6 + r() * 2.4;
    }
  } else for (let i = 0; i < 3; i++) if (r() < 0.6) put('rooflight', 2 + r() * (w - 4), 2.4 + i * 3 < deep + 1 ? 2.4 + i * 3 : 2.4, (r() * 2) | 0, [0.8, 1, 0.8]);
}
