// Models for auckland-clutter.js. Each faces +z, in metres, with its foot at y = 0. The paintings on the cabinets are our own designs.
import * as T from 'three';
import { Bld } from '../geoms.js';

const at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);
const flat = (pts, z) => new T.ShapeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p)))).translate(0, 0, z);

/** street litter bin: dark steel slats round a liner, a hood with an opening front and back, and a green band */
function bin() {
  const B = new Bld(),
    DARK = '#23272a';
  B.box(0, 0.04, 0, 0.5, 0.08, 0.5, '#15181a').box(0, 0.47, 0, 0.44, 0.78, 0.44, '#101213');
  for (const q of [-1, 1])
    for (let i = -3; i <= 3; i++) {
      B.box(i * 0.07, 0.47, q * 0.245, 0.05, 0.8, 0.016, DARK);
      B.box(q * 0.245, 0.47, i * 0.07, 0.016, 0.8, 0.05, DARK);
    }
  for (const x of [-0.24, 0.24]) for (const z of [-0.24, 0.24]) B.box(x, 0.62, z, 0.045, 1.2, 0.045, DARK);
  B.box(0, 0.89, 0, 0.53, 0.05, 0.53, DARK);
  for (const x of [-1, 1]) B.box(x * 0.25, 1.05, 0, 0.02, 0.3, 0.46, DARK);
  B.box(0, 1.23, 0, 0.58, 0.06, 0.58, DARK).box(0, 1.265, 0, 0.5, 0.02, 0.5, '#2e3337');
  for (const q of [-1, 1]) {
    B.box(0, 1.155, q * 0.25, 0.46, 0.1, 0.014, '#3f7d3a');
    B.add(flat([[-0.07, 1.15], [0, 1.185], [0.07, 1.15], [0.03, 1.15], [0.03, 1.125], [-0.03, 1.125], [-0.03, 1.15]], 0), '#e9ece8',
      q > 0 ? at(0, 0, 0.258) : at(0, 0, -0.258).multiply(new T.Matrix4().makeRotationY(Math.PI)));
  }
  return [{ g: B.geo(), m: 'tint' }];
}
/** roadside telecom cabinet on a concrete plinth. art: 0 is plain, the rest are painted over by an artist */
function cabinet(art) {
  const B = new Bld(),
    W = 1.16,
    H = 1.2,
    D = 0.42,
    base = ['#7d8a80', '#1d5f74', '#e0a63c', '#27304f'][art];
  B.box(0, 0.06, 0, W + 0.12, 0.12, D + 0.12, '#9a9892');
  B.box(0, 0.12 + H / 2, 0, W, H, D, base).box(0, 0.14 + H, 0, W + 0.05, 0.05, D + 0.05, art ? base : '#87948a');
  for (const q of [1, -1]) {
    const turn = m => (q > 0 ? m : new T.Matrix4().makeRotationY(Math.PI).multiply(m));
    const add = (g, c) => B.add(g, c, turn(at(0, 0.12, D / 2)));
    if (art === 1) {
      // the sea, with a mountain behind and a sun
      add(new T.CircleGeometry(0.17, 24).translate(0.26, 0.86, 0.003), '#f2c14b');
      add(flat([[-0.58, 0.42], [-0.3, 0.72], [-0.16, 0.78], [-0.02, 0.77], [0.14, 0.68], [0.58, 0.42]], 0.005), '#123f43');
      for (const [i, c] of ['#2f93a5', '#8fd0cf', '#eef4ec'].entries()) {
        const w = [[-0.58, 0], [0.58, 0]];
        for (let k = 12; k >= 0; k--) w.push([-0.58 + (k / 12) * 1.16, 0.4 - i * 0.14 + 0.03 * Math.sin(k * 1.5 + i * 2)]);
        add(flat(w, 0.007 + i * 0.002), c);
      }
    } else if (art === 2) {
      // flax and its seed heads
      for (let k = 0; k < 11; k++) {
        const a = (k - 5) * 0.16,
          l = 0.95 - Math.abs(k - 5) * 0.07,
          x = Math.sin(a) * l,
          y = Math.cos(a) * l,
          nx = Math.cos(a) * 0.035,
          ny = -Math.sin(a) * 0.035;
        const clamp = v => Math.max(-0.57, Math.min(0.57, v));
        add(flat([[-nx, 0.02 - ny], [clamp(x * 0.6 - nx), y * 0.6 - ny], [clamp(x), y], [clamp(x * 0.6 + nx), y * 0.6 + ny], [nx, 0.02 + ny]], 0.003 + k * 0.0006), ['#1f5b3a', '#2f7a46', '#184a3a'][k % 3]);
      }
      for (const [x, y] of [[-0.3, 0.96], [0.05, 1.08], [0.34, 0.92]]) add(new T.CircleGeometry(0.055, 12).translate(x, y, 0.011), '#a3302a');
    } else if (art === 3) {
      // a bird on a branch, under the stars
      add(flat([[-0.58, 0.3], [0.58, 0.42], [0.58, 0.47], [-0.58, 0.34]], 0.003), '#8a5a35');
      add(new T.CircleGeometry(0.19, 24).scale(1, 1.15, 1).translate(0, 0.64, 0.005), '#2f8f6b');
      add(new T.CircleGeometry(0.13, 24).translate(0.11, 0.86, 0.007), '#37a57c');
      add(flat([[0.22, 0.9], [0.34, 0.84], [0.22, 0.82]], 0.009), '#e2913a');
      add(flat([[-0.1, 0.58], [-0.42, 0.3], [-0.24, 0.3], [0.02, 0.46]], 0.006), '#1f6c64');
      add(new T.CircleGeometry(0.022, 10).translate(0.14, 0.89, 0.01), '#f2f2ea');
      for (let k = 0; k < 9; k++) add(new T.CircleGeometry(0.014, 6).translate(-0.5 + ((k * 0.37) % 1), 0.98 + ((k * 0.61) % 0.17), 0.004), '#f3e9bf');
    } else {
      for (const x of [-0.29, 0.29]) {
        add(new T.PlaneGeometry(0.54, H - 0.1).translate(x, H / 2, 0.003), '#76837a');
        for (let i = 0; i < 6; i++) add(new T.PlaneGeometry(0.3, 0.012).translate(x, 0.98 - i * 0.028, 0.005), '#4b554e');
      }
    }
    add(new T.PlaneGeometry(0.008, H - 0.06).translate(0, H / 2, 0.014), '#2b312e');
    B.box(0.05, 0.72, q * (D / 2 + 0.012), 0.025, 0.12, 0.02, '#2a2d2f');
  }
  return [{ g: B.geo(), m: 'tint' }];
}
/** a 240 litre wheelie bin. Its lid is white here, so the colour it is given tints the lid alone */
function wheelie() {
  const B = new Bld(),
    L = new Bld(),
    body = '#2a2f2e',
    g = new T.BoxGeometry(1, 1, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const up = p.getY(i) > 0;
    p.setXYZ(i, p.getX(i) * (up ? 0.57 : 0.46), up ? 0.99 : 0.07, p.getZ(i) * (up ? 0.66 : 0.48) + (up ? 0.02 : 0.03));
  }
  const q = g.toNonIndexed();
  q.computeVertexNormals();
  q.setIndex([...Array(q.attributes.position.count).keys()]);
  B.add(q, body).box(0, 0.97, 0.02, 0.6, 0.05, 0.7, body);
  for (const s of [-1, 1]) B.wheel(s * 0.25, -0.24, 0.1, 0.05, '#3a3e3f');
  B.tube([-0.24, 1, -0.37], [0.24, 1, -0.37], 0.016, body, 8);
  L.box(0, 1.03, 0.02, 0.6, 0.05, 0.72, '#ffffff', 0.05).box(0, 1.065, 0.02, 0.44, 0.03, 0.54, '#ffffff', 0.05);
  return [
    { g: B.geo(), m: 'plain' },
    { g: L.geo(), m: 'tint' },
  ];
}
export function clutterProps(P) {
  P.binnz = bin();
  P.wheelie = wheelie();
  for (const k of [0, 1, 2, 3]) P['cabinetnz' + (k || '')] = cabinet(k);
}
