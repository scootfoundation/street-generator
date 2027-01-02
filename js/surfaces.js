// How surfaces look in a path-traced picture: material changes from the live view, joints, wear and stains, and trees.
import * as T from 'three';
import { tree, bush, SPECIES } from './trees.js';
import { aklTree } from './places/auckland-trees.js';
import { MATTER, weather, groundWeather } from './matter.js';
import { dull, tramBase } from './tram-finish.js';
const EARTH = /^(flags|slab|plaza|pavers|kerb)$/,
  ROAD = /^(asphalt|footseal|repair|bike|bus|white|yellow|tactile|bluestone|granite)$/;
/** paving photograph with its joints and marks drawn in more strongly */
const paved = (tex, t, n) => {
  if (tex.has(t)) return tex.get(t);
  const i = t.image,
    e = document.createElement('canvas'),
    w = (e.width = i.width),
    h = (e.height = i.height),
    x = e.getContext('2d'),
    L = w / 1536;
  x.drawImage(i, 0, 0);
  x.strokeStyle = 'rgba(38,35,31,.62)';
  x.lineWidth = 5 * L;
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * w;
    x.beginPath();
    x.moveTo(a, 0);
    x.lineTo(a, h);
    x.moveTo(0, a);
    x.lineTo(w, a);
    x.stroke();
  }
  for (let k = 0; k < 150; k++) {
    const r = j => Math.abs(Math.sin(k * 91.3 + j * 17.7) * 9731) % 1;
    x.fillStyle = `rgba(40,37,34,${0.12 + r(3) * 0.3})`;
    x.beginPath();
    x.ellipse(r(1) * w, r(2) * h, (2 + r(4) * 4) * L, (2 + r(5) * 3) * L, r(6) * 3, 0, 7);
    x.fill();
  }
  const c = t.clone();
  c.source = new T.Source(e);
  c.needsUpdate = true;
  tex.set(t, c);
  return c;
};
/** how shiny each spot is, at half size: nobody sees the difference, and these take as much memory as the colours do */
const half = (t, tex) => {
  const key = t.uuid + 'half';
  if (tex.has(key)) return tex.get(key);
  const i = t.image,
    c = t.clone();
  if (i?.width > 256) {
    const e = document.createElement('canvas');
    e.width = i.width / 2;
    e.height = i.height / 2;
    e.getContext('2d').drawImage(i, 0, 0, e.width, e.height);
    c.source = new T.Source(e);
  }
  c.needsUpdate = true;
  tex.set(key, c);
  return c;
};
const COAT = /^(paint|gloss)$/;
/** road dust on painted vehicles: thickest along the sills, gone by window height */
export const grime = k =>
  COAT.test(k)
    ? g => {
        const p = g.attributes.position,
          c = g.attributes.color;
        for (let i = 0; i < p.count; i++) {
          const f =
              0.15 * (1 - step(0.1, 1.05, p.getY(i))) * (0.75 + 0.25 * hash(Math.round(p.getZ(i) * 3), 7)),
            d = [0.3, 0.27, 0.23];
          for (let j = 0; j < 3; j++) {
            const a = c.array[i * 4 + j];
            c.array[i * 4 + j] = a * (1 - f) + Math.min(a, d[j]) * f;
          }
        }
      }
    : null;
/** path-tracer version of live material m, called k; map() copies a texture, dark = lights are on */
export const surface = (m, k, map, tex, dark) => dull(finish(m, tramBase(k), map, tex, dark), k, dark);
function finish(m, k, map, tex, dark) {
  k = k.replace(/_(old|fresh)$/, '');
  const q = new T.MeshPhysicalMaterial({
    color: m.color,
    map: map(m.map),
    roughness: Math.max(0.05, m.roughness),
    metalness: m.metalness,
    vertexColors: m.vertexColors,
    side: k === 'roadsign' ? T.FrontSide : T.DoubleSide,
  });
  if (m.normalMap) {
    q.normalMap = map(m.normalMap);
    q.normalScale.setScalar(m.normalScale.x);
    q.bumpScale = m.normalScale.y; // how deep it is: see relief.js
  }
  if (m.roughnessMap) q.roughnessMap = half(m.roughnessMap, tex);
  if (m.alphaMap) q.alphaMap = map(m.alphaMap);
  if (dark && k === 'vglass') {
    q.emissive.set(1, 0.85, 0.6);
    q.emissiveIntensity = 0.02;
  }
  if (/^tram(dest2?|time)$/.test(k)) {
    // tramdest2: where the ones that go the other way are heading
    q.emissive.set(1, 1, 1);
    q.emissiveMap = q.map;
    q.emissiveIntensity = k === 'tramtime' ? (dark ? 5 : 2) : dark ? 9 : 12; // the ones on the tram are read through tinted glass, in full sun
  }
  if (/^(flags|slab|plaza)$/.test(k)) q.map = paved(tex, m.map, k === 'plaza' ? 6 : 4);
  if (k === 'lawn') q.color.set('#67743f'); // in full light the live colour looks like plastic
  if (EARTH.test(k)) q.color.multiplyScalar(0.62);
  else if (ROAD.test(k)) q.color.multiplyScalar(0.8);
  if (COAT.test(k)) {
    q.metalness = 0;
    q.roughness = 0.6;
    q.color.multiplyScalar(0.8);
    q.clearcoat = 1;
    q.clearcoatRoughness = k === 'paint' ? 0.015 : 0.03;
  } // painted metal: a duller colour under a clear coat that mirrors the street
  if (k === 'vglass') {
    q.metalness = 0;
    q.roughness = 0.02;
    q.ior = 2;
  }
  if (k === 'vpane') {
    q.color.set('#d3dcd7');
    q.roughness = 0;
    q.metalness = 0;
    q.ior = 1.45;
    q.transmission = 1;
    q.thinWall = true;
    q.transparent = false;
    q.opacity = 1;
    return q;
  }
  if (/^leaf/.test(k)) {
    q.alphaTest = 0.4;
    q.roughness = 0.6;
    q.specularIntensity = 0.4;
    q.color.set(0.95, 0.88, 0.72);
  } else if (m.alphaTest) q.alphaTest = 0.5;
  if (dark && /^signs_/.test(k)) {
    q.emissive.set(1, 1, 1);
    q.emissiveMap = q.map;
    q.emissiveIntensity = 0.55;
  }
  if (k === 'foliage') {
    q.roughness = 0.55;
    q.specularIntensity = 0.5;
    q.transmission = 0.3;
    q.ior = 1.4;
    q.thinWall = true;
  }
  if (m.transparent) {
    q.transparent = true;
    q.opacity = m.opacity;
  }
  return q;
}

/* ---- wear: large surfaces get their unevenness, stains and dirt from a fine mesh of colours ---- */
export const hash = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  },
  vn = (x, y) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      f = x - i,
      g = y - j,
      u = f * f * (3 - 2 * f),
      w = g * g * (3 - 2 * g);
    return (
      (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - w) +
      (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * w
    );
  },
  fbm = (x, y) => {
    let s = 0,
      a = 0.5;
    for (let i = 0; i < 4; i++) {
      s += a * vn(x, y);
      x = x * 2.03 + 17;
      y = y * 2.03 + 17;
      a *= 0.5;
    }
    return s;
  },
  step = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
const FLOOR = /^(buslane|aklpaint|track|tactile|tactileY)$/,
  LAID = /^(tar|wear|decal|service|groove|rail|edge)$/; // LAID: thin things on the road that keep their own colour
export function wear(g, k, eye, H) {
  const age = MATTER[k]?.age || 1,
    wall = !!MATTER[k] && !MATTER[k].lies;
  if (!MATTER[k] && !FLOOR.test(k) && !LAID.test(k)) return g;
  const A = g.attributes,
    ix = g.index ? g.index.array : null,
    n = ix ? ix.length : A.position.count,
    has = ['position', 'normal', 'uv', 'color'],
    out = { position: [], normal: [], uv: [], color: [], up: [] },
    size = Object.fromEntries(has.map(q => [q, A[q].itemSize]));
  const get = i => {
      const r = {};
      for (const q of has) {
        const a = A[q].array,
          s = size[q];
        r[q] = Array.from(a.subarray(i * s, i * s + s));
      }
      r.i = i;
      r.up = r.position[1] - H(r.position[0], r.position[2], r.position[1]);
      return r;
    },
    mid = (a, b) => {
      const r = { up: (a.up + b.up) / 2 };
      for (const q of has) r[q] = a[q].map((v, i) => (v + b[q][i]) / 2);
      return r;
    },
    d2 = (a, b) =>
      (a.position[0] - b.position[0]) ** 2 +
      (a.position[1] - b.position[1]) ** 2 +
      (a.position[2] - b.position[2]) ** 2;
  const plain = LAID.test(k),
    shade = v => {
      if (plain) return v.color;
      const [x, y, z] = v.position,
        c = v.color.slice();
      let m,
        warm = 0;
      if (wall) {
        [m, warm] = weather(x + z * 1.07, y, y - H(x, z), age, fbm);
      } else {
        [m, warm] = groundWeather(x, z, fbm);
      }
      c[0] *= m * (1 + warm * 0.5);
      c[1] *= m;
      c[2] *= m * (1 - warm);
      return c;
    };
  const coarse = k === 'trim' ? 3 : 1,
    order = [],
    kept = new Map(); // mouldings are long thin strips: cut finely they make a million slivers
  let count = 0; // corners of pieces small enough to leave whole are shared, as mouldings have a great many
  const put = (a, b, c) => {
    for (const v of [a, b, c]) {
      if (v.i != null) {
        if (kept.has(v.i)) {
          order.push(kept.get(v.i));
          continue;
        }
        kept.set(v.i, count);
      }
      order.push(count++);
      for (const q of ['position', 'normal', 'uv']) out[q].push(...v[q]);
      out.up.push(v.up);
      out.color.push(...shade(v));
    }
  };
  const cut = (a, b, c, depth) => {
    const e = [d2(a, b), d2(b, c), d2(c, a)],
      w = e[0] > e[1] ? (e[0] > e[2] ? 0 : 2) : e[1] > e[2] ? 1 : 2,
      L = Math.sqrt(e[w]),
      P = a.position,
      far = Math.max(0, Math.hypot(P[0] - eye.x, P[1] - eye.y, P[2] - eye.z) - L),
      lim = coarse * Math.max(0.6, far * 0.035);
    if (L <= lim || depth > 15) return put(a, b, c);
    if (w === 0) {
      const m = mid(a, b);
      cut(a, m, c, depth + 1);
      cut(m, b, c, depth + 1);
    } else if (w === 1) {
      const m = mid(b, c);
      cut(a, b, m, depth + 1);
      cut(a, m, c, depth + 1);
    } else {
      const m = mid(c, a);
      cut(a, b, m, depth + 1);
      cut(m, b, c, depth + 1);
    }
  };
  // most pieces need no cutting: measure them straight from the arrays and make each corner once
  const Q = A.position.array,
    seen = new Int32Array(A.position.count).fill(-1),
    long = (i, j) => {
      const x = Q[i] - Q[j],
        y = Q[i + 1] - Q[j + 1],
        z = Q[i + 2] - Q[j + 2];
      return x * x + y * y + z * z;
    };
  for (let i = 0; i < n; i += 3) {
    const t = [0, 1, 2].map(j => (ix ? ix[i + j] : i + j)),
      [a, b, c] = t.map(v => v * 3),
      L = Math.sqrt(Math.max(long(a, b), long(b, c), long(c, a)));
    if (
      L >
      coarse * Math.max(0.6, (Math.hypot(Q[a] - eye.x, Q[a + 1] - eye.y, Q[a + 2] - eye.z) - L) * 0.035)
    ) {
      cut(...t.map(get), 0);
      continue;
    }
    for (const v of t) {
      if (seen[v] < 0) {
        seen[v] = kept.get(v) ?? -1;
        if (seen[v] < 0) {
          const q = get(v);
          kept.set(v, (seen[v] = count++));
          for (const k of ['position', 'normal', 'uv']) out[k].push(...q[k]);
          out.up.push(q.up);
          out.color.push(...shade(q));
        }
      }
      order.push(seen[v]);
    }
  }
  // the live view keeps layers on the road up to 27 mm apart so they don't flicker; seen from low down in a picture each would be a raised sheet
  // with a dark gap under it. Here they lie within about 1 mm of each other, and further apart only where that is too small to see.
  const O = out.position,
    N = out.normal;
  for (let i = 0; i < O.length; i += 3) {
    if (N[i + 1] < 0.9) continue; // sides
    const up = out.up[i / 3],
      path = up > 0.14 && up < 0.17,
      on = path && (plain || /^tactile/.test(k)) ? 0.15 : 0,
      paint = /^(white|yellow)/.test(k) ? 0.00025 : 0, // clear of the dust at the gutter: at one height, rays slip between the two and the line turns black
      g = H(O[i], O[i + 2], O[i + 1]) + on + paint,
      h = up - on;
    if (path && !on) {
      O[i + 1] = g + up; // the paving itself follows the ground as closely as what lies on it, or that sinks in
      continue;
    }
    if (k === 'service' && up > 0.155) continue; // sprayed over uneven slabs
    if (h > -0.022 && h < 0.018)
      O[i + 1] =
        g +
        h *
          Math.min(
            1,
            (h < 0 ? 0.02 : 0.07) + Math.hypot(O[i] - eye.x, O[i + 1] - eye.y, O[i + 2] - eye.z) * 0.002,
          );
  }
  const r = new T.BufferGeometry();
  for (const q of has) r.setAttribute(q, new T.BufferAttribute(Float32Array.from(out[q]), size[q]));
  r.setIndex(new T.BufferAttribute(Uint32Array.from(order), 1));
  return r;
}

/** trees with modelled leaves, in the places the live view has its simpler ones: a few of each kind, turned and tinted differently */
const grown = new Map();
/** let the grown trees go: they are the largest shapes in a picture */
export const forget = () => grown.clear();
export function plant(v, S, inst, mat, more = {}) {
  const leaf = new T.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.55,
    specularIntensity: 0.5,
    side: T.DoubleSide,
    transmission: 0.42,
    ior: 1.4,
  });
  leaf.thinWall = true;
  const bark = mat(v.M.bark, 'bark');
  const far = 0.03,
    eye = v.cam.position;
  for (const k in v.as.trees) {
    const sp = SPECIES[k],
      bu = /^bush/.test(k),
      own = v.out.inst[k],
      near = more[k],
      q = near ? { m: [...(own?.m || []), ...near.m], c: [...(own?.c || []), ...near.c] } : own;
    if (!q || !(sp || bu)) continue;
    const N = sp === k ? 1 : 2, // the Auckland trees have some 300,000 triangles each, and every copy is turned and stretched anyway
      by = Array.from({ length: N }, () => [[], []]),
      n = q.m.length / 16;
    for (let i = 0; i < n; i++) {
      const m = q.m.slice ? q.m.slice(i * 16, i * 16 + 16) : [],
        d = Math.hypot(m[12] - eye.x, m[14] - eye.z);
      if (bu && d > 170) continue;
      const h = Math.abs(Math.sin(m[12] * 12.9 + m[14] * 78.2) * 43758.5) % 1,
        b = by[(h * N) | 0];
      b[0].push(...m);
      const c = q.c?.slice(i * 3, i * 3 + 3) || [1, 1, 1],
        t = (h * 7) % 1;
      b[1].push(c[0] * (0.85 + t * 0.4), c[1] * (0.92 + t * 0.2), c[2] * (1.1 - t * 0.2));
    }
    by.forEach(([m, c], i) => {
      if (!m.length) return;
      const id = k + i;
      if (!grown.has(id)) grown.set(id, bu ? bush(k, i + 1) : sp === k ? aklTree(k, i + 1) : tree(sp, i + 1));
      const g = grown.get(id),
        c8 = m.length / 16;
      inst(g.b, sp === k ? mat(v.M['bark_' + k], 'bark_' + k) : bark, m, c8, null);
      inst(g.l, leaf, m, c8, c);
    });
  }
}
