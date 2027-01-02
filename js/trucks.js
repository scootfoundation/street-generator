// Trucks, trailers and shipping containers, of no particular make, within New Zealand's limits: 2.55 m wide, 4.3 m high.
// Each faces +z with its foot at y = 0 and its middle at z = 0. The driver is on the left, as in carmodels.js, and
// otherSide() there moves them over. So nothing here carries words: they would read backwards in New Zealand.
// Sizes are in truck-sizes.js. Materials are those of geoms.js. 'paint' and 'tint' take the colour of each copy; everything else keeps its own.
import * as T from 'three';
import { Bld } from './geoms.js';
import { place } from './figures.js';
import { objectOf } from './objects.js';
import { whenAsked } from './when-asked.js';

const DARK = '#1b1d1f';
const FRAME = '#26292b';
const STEEL = '#8d9295';
const PALE = '#dfe0dc';
const TAIL = '#740a08';
const HEAD = '#f1f4f4';
const AMBER = '#e59a2c';
const PLATE = '#e9e2c4';
const AXLE = new T.Matrix4().makeRotationZ(Math.PI / 2);

/** what one vehicle is built from: a list of triangles for each material. fine: false for the version seen from afar */
class Kit {
  constructor(fine) {
    this.fine = fine;
    this.part = {};
  }
  in(m) {
    return (this.part[m] ||= new Bld());
  }
  get parts() {
    return Object.entries(this.part).map(([m, B]) => ({ g: B.geo(), m }));
  }
}

/** a surface through rows of points, smooth in both directions. at(i, j): [x, y, z] */
function skin(rows, cols, at) {
  const p = [];
  const ix = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) p.push(...at(i, j));
  const w = cols + 1;
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const a = i * w + j;
      ix.push(a, a + w + 1, a + 1, a, a + w, a + w + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

/** a flat piece on the side x of a vehicle. pts: [z, y], in order round the piece */
function sidePiece(B, x, pts, col) {
  const s = Math.sign(x);
  const list = s > 0 ? pts.map(([z, y]) => [-z, y]) : pts;
  const turned = T.ShapeUtils.area(list.map(q => new T.Vector2(...q))) > 0 ? list : [...list].reverse();
  const g = new T.ShapeGeometry(new T.Shape(turned.map(q => new T.Vector2(...q))));
  g.rotateY((s * Math.PI) / 2).translate(x, 0, 0);
  B.add(g, col);
}

/** tyres and hubs at both ends of an axle. twin: two tyres a side, with the hub set deep in the outer one */
function axle(K, z, twin, r = 0.5) {
  const B = K.in('plain');
  const n = K.fine ? 26 : 9;
  const w = twin ? 0.56 : 0.3;
  for (const s of [-1, 1]) {
    const x = s * (1.24 - w / 2);
    const edge = r * 0.07;
    const line = [[r * 0.55, -w / 2], [r - edge, -w / 2], [r, -w / 2 + edge], [r, w / 2 - edge], [r - edge, w / 2], [r * 0.58, w / 2]];
    const tyre = new T.LatheGeometry(line.map(q => new T.Vector2(...q)), n);
    B.add(tyre, '#17181a', AXLE.clone().setPosition(x, r, z));
    const face = s * (1.24 - (twin ? 0.15 : 0.03));
    const disc = (radius, deep, at, col) =>
      B.add(new T.CylinderGeometry(radius, radius, deep, n), col, AXLE.clone().setPosition(at, r, z));
    disc(r * 0.57, 0.02, face, '#b3b6b6');
    if (!K.fine) continue;
    disc(r * 0.24, twin ? 0.12 : 0.07, face + s * 0.03, '#70757a');
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * 6.283;
      const q = [face + s * 0.02, r + Math.sin(a) * r * 0.36, z + Math.cos(a) * r * 0.36];
      B.box(...q, 0.04, 0.03, 0.03, '#5c6165');
    }
  }
  B.box(0, r, z, 1.9, 0.14, 0.14, FRAME);
}

/** a mudguard: an arc over the wheel at z */
function guard(K, z, r, w, from, to, col = DARK, m = 'plain') {
  const n = K.fine ? 10 : 4;
  for (const s of [-1, 1]) {
    const arc = skin(1, n, (i, j) => {
      const a = from + ((to - from) * j) / n;
      return [s * (1.245 - i * w), r + Math.sin(a) * (r + 0.09), z + Math.cos(a) * (r + 0.09)];
    });
    both(K.in(m), arc, col);
  }
}
/** a thin sheet, seen from either side */
function both(B, g, col) {
  B.add(g, col);
  const back = g.clone();
  const ix = back.index;
  for (let i = 0; i < ix.count; i += 3) {
    const t = ix.getX(i);
    ix.setX(i, ix.getX(i + 1));
    ix.setX(i + 1, t);
  }
  const n = back.attributes.normal;
  for (let i = 0; i < n.count * 3; i++) n.array[i] *= -1;
  B.add(back, col);
}

/**
 * A cab over the engine, its front at z. high: a sleeper with a raised roof. Returns where its back is.
 * The body is a stack of outlines, each a rectangle with its front corners rounded off.
 */
function cab(K, front, high) {
  const P = K.in('paint');
  const B = K.in('plain');
  const G = K.in('vglass');
  const long = high ? 2.15 : 1.75;
  const back = front - long;
  const top = high ? 3.62 : 2.92;
  // height, how far the front leans back, half the width
  const line = high
    ? [[1.02, 0.02, 1.2], [1.55, 0, 1.22], [1.95, 0.03, 1.22], [2.82, 0.2, 1.19], [3.3, 0.5, 1.15], [3.54, 0.74, 1.1], [top, 1, 1.0]]
    : [[1.02, 0.02, 1.16], [1.5, 0, 1.18], [1.85, 0.03, 1.18], [2.62, 0.17, 1.13], [2.8, 0.26, 1.09], [2.89, 0.4, 1.02], [top, 0.6, 0.92]];
  const level = y => {
    const i = Math.max(1, line.findIndex(q => q[0] >= y - 1e-6));
    const [a, b] = [line[i - 1], line[i]];
    const t = (y - a[0]) / (b[0] - a[0]);
    return [y, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
  const bends = K.fine ? 6 : 2;
  /** points round one outline, from the back on the right, across the front, to the back on the left */
  const ring = ([y, lean, half]) => {
    const r = 0.2;
    const z = front - lean;
    const list = [[-half, y, back]];
    for (let k = 0; k <= bends; k++) {
      const a = (k / bends) * 1.5708;
      list.push([-half + r - Math.cos(a) * r, y, z - r + Math.sin(a) * r]);
    }
    for (let k = 0; k <= bends; k++) {
      const a = 1.5708 - (k / bends) * 1.5708;
      list.push([half - r + Math.cos(a) * r, y, z - r + Math.sin(a) * r]);
    }
    list.push([half, y, back]);
    return list;
  };
  const rings = line.map(ring);
  const n = rings[0].length - 1;
  P.add(skin(line.length - 1, n, (i, j) => rings[i][n - j]), '#ffffff');
  // the roof, the back and the floor
  const lid = rings.at(-1);
  const flat = new T.ShapeGeometry(new T.Shape(lid.map(([x, , z]) => new T.Vector2(x, -z)).reverse()));
  P.add(flat.rotateX(-Math.PI / 2).translate(0, top, 0), '#ffffff');
  P.box(0, (1.02 + top - 0.25) / 2, back + 0.02, line[1][2] * 1.96, top - 1.27, 0.04, '#e6e6e6');
  B.box(0, 1.02, (front + back) / 2 - 0.05, 2.1, 0.06, long - 0.2, DARK);

  // windscreen, with a dark band round it
  const [w0, w1] = high ? [1.92, 2.84] : [1.8, 2.6];
  const pane = (y0, y1, half, out) =>
    skin(1, 1, (i, j) => {
      const q = level(i ? y1 : y0);
      return [(j ? -1 : 1) * Math.min(half, q[2] - 0.17), q[0], front - q[1] + out];
    });
  B.add(pane(w0 - 0.07, w1 + 0.05, 1.04, 0.006), DARK);
  G.add(pane(w0, w1, 0.98, 0.011), '#ffffff');
  // doors: a window that drops towards the front, the gap round the door, its handle
  const door = front - 0.28;
  const hinge = door - 1.02;
  for (const s of [-1, 1]) {
    const x = y => s * (level(y)[2] + 0.006);
    const mid = (w0 + w1) / 2;
    const win = [[door - 0.06, w0 - 0.1], [door - 0.2, w1 - 0.1], [hinge + 0.07, w1 - 0.1], [hinge + 0.07, w0 + 0.03], [door - 0.5, w0 + 0.02]];
    sidePiece(B, x(w0), win.map(([z, y]) => [z + Math.sign(z - (door + hinge) / 2) * 0.03, y + Math.sign(y - mid) * 0.03]), DARK);
    sidePiece(G, x(w0) + s * 0.005, win, '#ffffff');
    if (!K.fine) continue;
    for (const z of [door, hinge]) B.box(x(1.5), (1.06 + w1) / 2 - 0.05, z, 0.006, w1 - 1.06, 0.014, DARK);
    B.box(x(1.5), w1 - 0.02, (door + hinge) / 2, 0.006, 0.012, 1.02, DARK);
    B.box(x(1.5) + s * 0.012, 1.6, hinge + 0.14, 0.025, 0.05, 0.16, DARK);
    // mirrors on an arm, and a grab rail behind the door
    B.tube([s * 1.14, w1 - 0.02, front - 0.3], [s * 1.36, w1 - 0.1, front - 0.06], 0.018, DARK, 6);
    B.box(s * 1.37, w1 - 0.36, front - 0.06, 0.2, 0.5, 0.09, DARK);
    B.box(s * 1.37, w1 - 0.36, front - 0.107, 0.17, 0.44, 0.006, '#7c888c');
    B.tube([s * 1.24, 1.25, hinge - 0.07], [s * 1.24, 2.0, hinge - 0.07], 0.014, STEEL, 6);
  }
  // grille, badge bar and wipers
  const y = high ? 1.42 : 1.36;
  B.box(0, y, front + 0.004, 1.5, 0.52, 0.02, DARK);
  if (K.fine) {
    for (let k = 0; k < 5; k++) B.box(0, y - 0.19 + k * 0.095, front + 0.018, 1.44, 0.026, 0.018, '#4a4e51');
    for (const s of [-0.4, 0.4]) B.tube([s * 1.6, w0 - 0.02, front - 0.02], [s * 0.3, w0 + 0.1, front - 0.02], 0.01, DARK, 5);
    if (high) {
      const v = level(3.02);
      P.box(0, 3.0, front - v[1] + 0.13, 2.1, 0.05, 0.3, '#d8d8d8', 0.35);
      for (const x of [-0.9, 0.9]) B.box(x, 3.35, front - level(3.35)[1] + 0.02, 0.14, 0.05, 0.06, AMBER);
    }
  }
  // bumper, lamps and steps
  P.box(0, 0.74, front - 0.14, 2.36, 0.5, 0.32, '#ffffff');
  P.box(0, 0.95, front - 0.3, 2.3, 0.2, 0.3, '#ffffff');
  B.box(0, 0.44, front - 0.16, 2.3, 0.14, 0.26, DARK);
  B.box(0, 0.7, front + 0.022, 1.1, 0.22, 0.012, DARK);
  B.box(0, 0.56, front + 0.032, 0.36, 0.125, 0.012, PLATE);
  for (const s of [-1, 1]) {
    B.box(s * 0.86, 0.77, front + 0.02, 0.44, 0.22, 0.02, '#2b2f31');
    B.box(s * 0.82, 0.77, front + 0.032, 0.26, 0.15, 0.014, HEAD);
    B.box(s * 1.03, 0.77, front + 0.03, 0.08, 0.15, 0.014, AMBER);
    P.box(s * 1.13, 0.72, front - 0.52, 0.14, 0.58, 0.5, '#f4f4f4');
    for (const h of [0.5, 0.82]) B.box(s * 1.19, h, front - 0.52, 0.06, 0.05, 0.38, DARK);
  }
  guard(K, front - 1.4, 0.5, 0.36, 0.25, 2.9, '#ffffff', 'paint');
  // who drives, and now and then somebody beside them
  const X = P;
  place(X, 0.56, high ? 1.28 : 1.18, front - 0.92, 1, 1, 0, 0.95);
  place(X, -0.56, high ? 1.28 : 1.18, front - 0.92, 1, 0.12, 0, 0.95);
  return back;
}

/** the frame under a truck or trailer from z0 back to z1, its top at y */
function rails(K, z0, z1, y = 1.0) {
  const B = K.in('plain');
  for (const s of [-1, 1]) B.box(s * 0.42, y - 0.13, (z0 + z1) / 2, 0.09, 0.26, z0 - z1, FRAME);
  if (!K.fine) return;
  for (let z = z1 + 0.5; z < z0; z += 1.3) B.box(0, y - 0.13, z, 0.8, 0.16, 0.08, FRAME);
}

/** lamps, a plate and a bar to stop cars running under, across the back at z */
function stern(K, z, y = 0.95) {
  const B = K.in('plain');
  B.box(0, 0.55, z + 0.1, 2.3, 0.13, 0.1, STEEL);
  for (const s of [-1, 1]) {
    B.box(s * 0.85, 0.75, z + 0.12, 0.08, 0.5, 0.08, FRAME);
    B.box(s * 0.95, y - 0.12, z + 0.03, 0.5, 0.16, 0.05, '#26201f');
    B.box(s * 0.98, y - 0.12, z, 0.3, 0.11, 0.012, TAIL);
    B.box(s * 0.76, y - 0.12, z, 0.1, 0.11, 0.012, AMBER);
  }
  B.box(0, y - 0.14, z + 0.01, 0.36, 0.125, 0.014, PLATE);
}

/** rails along both sides under a body, and the tank and battery box behind a cab */
function skirts(K, z0, z1) {
  if (!K.fine) return;
  const B = K.in('plain');
  for (const s of [-1, 1]) {
    for (const y of [0.55, 0.82]) B.box(s * 1.19, y, (z0 + z1) / 2, 0.04, 0.09, z0 - z1, STEEL);
    for (const z of [z0 - 0.3, z1 + 0.3]) B.box(s * 1.16, 0.78, z, 0.05, 0.5, 0.07, FRAME);
  }
}
function tanks(K, z, l = 1.2) {
  const B = K.in('plain');
  const g = new T.CylinderGeometry(0.31, 0.31, l, K.fine ? 20 : 8).rotateX(Math.PI / 2);
  B.add(g, '#a9aeb0', new T.Matrix4().makeTranslation(0.88, 0.68, z));
  B.box(-0.88, 0.7, z, 0.58, 0.5, l * 0.8, '#2f3335');
  for (const e of [-0.3, 0.3]) if (K.fine) B.box(0.88, 0.68, z + e * l, 0.65, 0.65, 0.05, FRAME);
}

/** a hard-sided box body: pale panels, metal edges and two doors at the back */
function boxBody(K, z0, z1, y0, y1) {
  const B = K.in('plain');
  const [l, h, z, y] = [z0 - z1, y1 - y0, (z0 + z1) / 2, (y0 + y1) / 2];
  B.box(0, y, z, 2.44, h, l, PALE);
  for (const s of [-1, 1]) {
    for (const v of [y0 + 0.06, y1 - 0.05]) B.box(s * 1.21, v, z, 0.06, 0.12, l + 0.02, '#a8acad');
    for (const e of [z0, z1]) {
      B.box(s * 1.2, y, e, 0.08, h, 0.07, '#a8acad');
    }
    if (!K.fine) continue;
    for (let e = z1 + 1.2; e < z0 - 0.4; e += 1.2) B.box(s * 1.221, y, e, 0.006, h - 0.25, 0.02, '#c3c5c2');
  }
  if (!K.fine) return;
  B.box(0, y, z1 - 0.012, 0.03, h - 0.15, 0.02, '#55595b');
  for (const x of [-0.75, -0.3, 0.3, 0.75]) {
    B.tube([x, y0 + 0.05, z1 - 0.04], [x, y1 - 0.06, z1 - 0.04], 0.016, STEEL, 6);
    B.box(x, y0 + 1.0, z1 - 0.06, 0.2, 0.035, 0.03, STEEL);
  }
}

/** a curtain-sided body: a pale roof and front, and coloured curtains held down by straps */
function curtainBody(K, z0, z1, y0, y1) {
  const B = K.in('plain');
  const C = K.in('tint');
  const [l, h, z, y] = [z0 - z1, y1 - y0, (z0 + z1) / 2, (y0 + y1) / 2];
  B.box(0, y0 + 0.09, z, 2.5, 0.18, l, '#3a3e41');
  B.box(0, y1 - 0.06, z, 2.5, 0.12, l, PALE);
  B.box(0, y, z0 - 0.04, 2.5, h, 0.08, PALE);
  B.box(0, y, z1 + 0.04, 2.46, h, 0.07, PALE);
  C.box(0, y + 0.03, z, 2.46, h - 0.26, l - 0.12, '#ffffff');
  for (const s of [-1, 1]) for (const e of [z0 - 0.03, z1 + 0.03]) B.box(s * 1.22, y, e, 0.09, h, 0.09, '#a8acad');
  if (!K.fine) return;
  for (const s of [-1, 1]) {
    const n = Math.round(l / 0.62);
    for (let k = 1; k < n; k++) {
      const e = z1 + (l * k) / n;
      C.box(s * 1.233, y + 0.03, e, 0.008, h - 0.3, 0.045, '#d2d2d2');
      B.box(s * 1.245, y0 + 0.24, e, 0.012, 0.24, 0.035, '#2c2f31');
      B.box(s * 1.25, y0 + 0.3, e, 0.022, 0.07, 0.05, STEEL);
    }
  }
  B.box(0, y, z1 - 0.006, 0.03, h - 0.15, 0.02, '#55595b');
  for (const x of [-0.75, -0.3, 0.3, 0.75]) B.tube([x, y0 + 0.05, z1 - 0.03], [x, y1 - 0.06, z1 - 0.03], 0.016, STEEL, 6);
}

/**
 * A shipping container, its foot at y, its doors at the back. l: 6.06 or 12.19 long. high: 2.59, or 2.9 for a high cube.
 * m, col: a material that takes the colour of each copy, or a colour of its own.
 */
function container(K, l, high, y = 0, z = 0, m = 'tint', col = '#ffffff') {
  const B = K.in(m);
  const D = K.in('plain');
  const shade = k => '#' + new T.Color(col).multiplyScalar(k).getHexString();
  const [w, h] = [2.438, high];
  const post = 0.11;
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) B.box(s * (w / 2 - post / 2), y + h / 2, z + e * (l / 2 - post / 2), post, h, post, shade(0.9));
    for (const v of [0.08, h - 0.05]) B.box(s * (w / 2 - 0.04), y + v, z, 0.08, v < 1 ? 0.16 : 0.1, l - 0.2, shade(0.92));
  }
  for (const e of [-1, 1]) for (const v of [0.07, h - 0.06]) B.box(0, y + v, z + e * (l / 2 - 0.05), w - 0.2, 0.13, 0.1, shade(0.9));
  B.box(0, y + h - 0.03, z, w - 0.12, 0.03, l - 0.2, shade(0.96));
  B.box(0, y + 0.15, z, w - 0.14, 0.04, l - 0.2, shade(0.6));
  /* the walls: flat ribs and hollows, joined by slopes, 278 mm from one to the next */
  const wall = (span, at) => {
    const n = K.fine ? Math.round(span / 0.278) : 0;
    const line = [[-span / 2, 0]];
    for (let k = 0; k < n; k++) for (const [u, d] of [[0.1, 0], [0.35, 1], [0.6, 1], [0.85, 0]]) line.push([((k + u) / n - 0.5) * span, d * 0.036]);
    line.push([span / 2, 0]);
    const p = [];
    const ix = [];
    for (let i = 1; i < line.length; i++) {
      const o = p.length / 3;
      for (const [q, v] of [[i - 1, 0], [i, 0], [i, 1], [i - 1, 1]]) p.push(...at(line[q][0], y + (v ? h - 0.09 : 0.14), line[q][1]));
      ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    B.add(g, col);
  };
  const side = w / 2 - 0.012;
  wall(l - 0.2, (u, v, d) => [side - d, v, z - u]);
  wall(l - 0.2, (u, v, d) => [-side + d, v, z + u]);
  wall(w - 0.2, (u, v, d) => [u, v, z + l / 2 - 0.012 - d]);
  // doors
  const back = z - l / 2;
  B.box(0, y + h / 2, back + 0.05, w - 0.2, h - 0.24, 0.05, col);
  if (!K.fine) return;
  D.box(0, y + h / 2, back + 0.02, 0.025, h - 0.26, 0.012, '#202224');
  for (const x of [-0.86, -0.4, 0.4, 0.86]) {
    D.tube([x, y + 0.08, back + 0.005], [x, y + h - 0.06, back + 0.005], 0.017, STEEL, 6);
    D.box(x + 0.1, y + 1.05, back - 0.01, 0.26, 0.03, 0.025, STEEL);
  }
  for (const s of [-1, 1]) for (const e of [-1, 1]) for (const v of [0.06, h - 0.06]) B.box(s * (w / 2 - 0.085), y + v, z + e * (l / 2 - 0.08), 0.178, 0.122, 0.166, shade(0.72));
}

/** the front half of an articulated truck: its cab at `front`, and the plate the trailer rests on, 5.05 m behind */
function tractor(K, front) {
  const back = cab(K, front, true);
  const B = K.in('plain');
  rails(K, front - 0.5, front - 6.3);
  axle(K, front - 1.4, false);
  for (const z of [front - 4.55, front - 5.85]) {
    axle(K, z, true);
    guard(K, z, 0.5, 0.58, 0.45, 2.7);
  }
  tanks(K, front - 2.95, 1.5);
  B.box(0, 1.1, front - 5.15, 0.95, 0.1, 1, '#33373a');
  if (K.fine) {
    for (const s of [-1, 1]) B.box(s * 1.17, 2.2, back - 0.22, 0.04, 2.1, 0.5, '#3a3e41'); // fins that close the gap to the trailer
    B.tube([-0.95, 0.9, back - 0.28], [-0.95, 3.3, back - 0.28], 0.07, '#a4a9ab', 12);
  }
  for (const s of [-1, 1]) B.box(s * 0.95, 0.82, front - 6.42, 0.36, 0.12, 0.05, TAIL);
}

/** wheels, frame and legs of a semi-trailer from z0 back to z1. parked: standing on its legs */
function trailer(K, z0, z1, y, parked) {
  const B = K.in('plain');
  rails(K, z0 - 0.3, z1 + 0.05, y);
  for (let k = 0; k < 3; k++) {
    const z = z1 + 1.5 + k * 1.28;
    axle(K, z, true);
    if (K.fine) guard(K, z, 0.5, 0.58, 0.5, 2.64);
  }
  const leg = z0 - 2.9;
  for (const s of [-1, 1]) {
    const foot = parked ? 0.05 : 0.42;
    B.box(s * 0.78, (y - 0.1 + foot) / 2, leg, 0.12, y - 0.1 - foot, 0.12, STEEL);
    B.box(s * 0.78, foot, leg, 0.28, 0.05, 0.26, STEEL);
  }
  B.box(0, 0.75, leg, 1.5, 0.07, 0.07, STEEL);
  skirts(K, leg - 0.5, z1 + 5.2);
  stern(K, z1, y);
}

const BED = 1.25; // top of a trailer's frame

/** every model: what it is called, and what it is made of */
const MODELS = {
  /** a city delivery truck with a hard box, 8.6 m */
  truckbox(K) {
    const back = cab(K, 4.3, false);
    rails(K, 3.8, -4.1);
    axle(K, 2.9, false, 0.45);
    axle(K, -2.2, true, 0.45);
    guard(K, -2.2, 0.45, 0.58, 0.3, 2.84);
    tanks(K, 0.9);
    skirts(K, 0.1, -1.5);
    boxBody(K, back - 0.12, -4.3, 1.06, 3.55);
    stern(K, -4.3);
  },
  /** a rigid truck with curtain sides and two axles at the back, 10.4 m */
  truckcurtain(K) {
    const back = cab(K, 5.2, false);
    rails(K, 4.7, -5);
    axle(K, 3.8, false);
    for (const z of [-2.4, -3.72]) {
      axle(K, z, true);
      guard(K, z, 0.5, 0.58, 0.45, 2.7);
    }
    tanks(K, 1.8);
    skirts(K, 1, -1.7);
    curtainBody(K, back - 0.12, -5.2, 1.12, 4);
    stern(K, -5.2);
  },
  /** a flat deck with a load of packed timber, 8.8 m */
  truckdeck(K) {
    const back = cab(K, 4.4, false);
    const B = K.in('plain');
    rails(K, 3.9, -4.2);
    axle(K, 3, false, 0.45);
    axle(K, -2.3, true, 0.45);
    guard(K, -2.3, 0.45, 0.58, 0.3, 2.84);
    tanks(K, 1);
    skirts(K, 0.2, -1.6);
    const [z0, z1] = [back - 0.15, -4.4];
    B.box(0, 1.12, (z0 + z1) / 2, 2.45, 0.14, z0 - z1, '#3a3e41');
    B.box(0, 1.2, (z0 + z1) / 2, 2.36, 0.03, z0 - z1 - 0.1, '#77634c');
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) B.box(s * (1.1 - k * 0.55), 1.75, z0 - 0.05, 0.06, 1.1, 0.06, '#8a8f92');
    B.box(0, 2.28, z0 - 0.05, 2.3, 0.07, 0.07, '#8a8f92');
    for (const s of [-1, 1])
      for (const t of [0, 1]) {
        const y = 1.34 + t * 0.66;
        const l = 4.8 - t * 0.5;
        const z = z0 - 0.3 - l / 2;
        if (K.fine) for (const e of [-0.35, 0, 0.35]) B.box(s * 0.58, y - 0.05, z + e * l, 1.08, 0.09, 0.09, '#8a7150');
        const wood = ['#b99a6b', '#ad8d5f', '#c2a477', '#b39466'];
        const rows = K.fine ? 5 : 1;
        for (let r = 0; r < rows; r++) B.box(s * 0.58, y + 0.55 * ((r + 0.5) / rows), z + (r % 2) * 0.03, 1.08, 0.55 / rows - (K.fine ? 0.008 : 0), l, wood[(r + t) % 4]);
        if (K.fine) for (const e of [-0.3, 0.3]) B.box(s * 0.58, y + 0.275, z + e * l, 1.09, 0.56, 0.025, '#2c2f31');
      }
    stern(K, -4.4);
  },
  /** tractor and curtain-sided trailer, 17.4 m */
  trucksemi(K) {
    tractor(K, 8.7);
    const [z0, z1] = [5.9, -8.7];
    curtainBody(K, z0, z1, BED, 4.25);
    trailer(K, z0, z1, BED);
  },
  /** tractor and a 40 foot container, 15.3 m */
  truckcontainer(K) {
    tractor(K, 7.65);
    const [z0, z1] = [4.65, -7.65];
    container(K, 12.19, 2.59, BED, (z0 + z1) / 2, 'plain', '#8b4a3a');
    trailer(K, z0, z1, BED);
  },
  /** a tractor on its own, 6.4 m */
  trucktractor(K) {
    tractor(K, 3.2);
  },
  /** trailers left standing, without their trucks */
  trailercurtain(K) {
    curtainBody(K, 7.3, -7.3, BED, 4.25);
    trailer(K, 7.3, -7.3, BED, true);
  },
  trailerskeleton(K) {
    trailer(K, 6.15, -6.15, BED, true);
    for (const z of [6, 0, -6]) K.in('plain').box(0, BED + 0.02, z, 2.4, 0.12, 0.16, FRAME);
  },
  container20(K) {
    container(K, 6.06, 2.59);
  },
  container40(K) {
    container(K, 12.19, 2.59);
  },
};

/** adds every model to P, each with a lighter one under the same name with _lo. None is made before a street asks for it */
export function truckProps(P) {
  for (const k in MODELS)
    for (const fine of [true, false])
      whenAsked(P, k + (fine ? '' : '_lo'), () => {
        const K = new Kit(fine);
        MODELS[k](K);
        const parts = K.parts;
        for (const { g } of parts) g.userData.shade = objectOf(k).shade;
        return parts;
      });
}
