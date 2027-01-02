// A number plate of its own for every vehicle near enough to read one.
import * as T from 'three';
import { chance } from './strewn.js';
import { canvas } from './textures.js';
const N = 20; // 400 plates, so that no two vehicles in sight share one
const TAXI = N * N - 2 * N; // the last two rows are taxis'
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const PLATE = new T.Color('#e9e2c4');
const text = (i, nz) => {
  const pick = (k, n) => (chance(i, k, 93) * n) | 0;
  const abc = [0, 1, 2].map(k => LETTERS[pick(k, 24)]).join('');
  const num = (from, n) => [...Array(n)].map((_, k) => pick(from + k, 10)).join('');
  if (nz) return abc.replace(/^./, 'CDEFGHJKLMNPQR'[pick(0, 14)]) + num(3, 3);
  return i >= TAXI ? pick(3, 10) + LETTERS[pick(4, 24)] + num(5, 2) : abc + '·' + num(3, 4);
};
function sheet(nz) {
  const W = 128; // pixels
  const H = nz ? 48 : 64;
  const map = new T.CanvasTexture(
    canvas(W * N, H * N, x => {
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      for (let i = 0; i < N * N; i++) {
        const X = (i % N) * W;
        const Y = ((i / N) | 0) * H;
        const cab = !nz && i >= TAXI;
        x.fillStyle = nz ? '#e9ebe6' : cab ? '#e8b53a' : '#e9ebe6';
        x.fillRect(X, Y, W, H);
        x.strokeStyle = nz ? '#6b6f70' : '#33467a';
        x.lineWidth = 2;
        x.strokeRect(X + 2.5, Y + 2.5, W - 5, H - 5);
        x.fillStyle = nz ? '#15171a' : '#1c2c5c';
        if (!nz) {
          x.font = '700 10px Arial, sans-serif';
          x.fillText(cab ? 'TAXI' : 'NEW YORK', X + W / 2, Y + 11);
        }
        x.font = `700 ${nz ? 32 : 27}px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif`;
        x.fillText(text(i, nz), X + W / 2, Y + (nz ? 26 : 37), W - 14);
      }
    }),
  );
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
export const plateMats = ({ M, std, cell }) => {
  for (const nz of [0, 1]) M[nz ? 'plates_nz' : 'plates_us'] = std({ map: sheet(nz), roughness: 0.5 }, cell(N));
};

/** where a vehicle's own blank plates are: [facing, middle height, distance out, half height, lean] */
function blanks(parts) {
  const found = [];
  for (const way of [1, -1]) {
    const at = [];
    for (const { g } of parts) {
      const C = g.attributes.color;
      const P = g.attributes.position;
      if (!C) continue;
      for (let i = 0; i < C.count; i++)
        if (P.getZ(i) * way > 0 && Math.abs(C.getX(i) - PLATE.r) + Math.abs(C.getY(i) - PLATE.g) + Math.abs(C.getZ(i) - PLATE.b) < 2e-4)
          at.push([P.getX(i), P.getY(i), P.getZ(i) * way]);
    }
    if (!at.length) continue;
    const ys = at.map(p => p[1]);
    const lo = Math.min(...ys);
    const hi = Math.max(...ys);
    const out = y => Math.max(...at.filter(p => Math.abs(p[1] - y) < 0.02).map(p => p[2]));
    found.push({ way, y: (lo + hi) / 2, h: (hi - lo) / 2, top: out(hi), low: out(lo) });
  }
  return found;
}

/** every plate near enough to read, drawn together */
export class Plates {
  constructor(view, max) {
    const nz = view.S.st.drive === 'left';
    const g = new T.PlaneGeometry(1, 1);
    this.at = {};
    this.props = view.props;
    this.nz = nz;
    this.wide = nz ? 0.335 : 0.3;
    this.im = view.mkInst(g, view.M[nz ? 'plates_nz' : 'plates_us'], max * 2, null, null, new Float32Array(max * 2));
    this.im.castShadow = false;
    this.im.count = 0;
    this.max = max * 2;
    this.m = new T.Matrix4();
  }
  begin() {
    this.im.count = 0;
  }
  /** put plates on a vehicle that stands at matrix e; id says which number it has */
  add(k, e, id) {
    const spots = (this.at[k] ||= blanks(this.props[k] || []));
    const cell = k === 'taxi' || k === 'cab' ? TAXI + (id % (2 * N)) : id % (this.nz ? N * N : TAXI);
    for (const { way, y, h, top, low } of spots) {
      if (this.im.count >= this.max) return;
      const lean = Math.atan2(low - top, h * 2);
      const tall = Math.min(h * 2, this.wide * 0.5) * 0.96;
      this.m.makeRotationX(-lean);
      if (way < 0) this.m.premultiply(new T.Matrix4().makeRotationY(Math.PI));
      this.m.scale(new T.Vector3(this.wide, tall, 1)).setPosition(0, y, way * ((top + low) / 2 + 0.014));
      this.m.premultiply(new T.Matrix4().fromArray(e));
      this.im.setMatrixAt(this.im.count, this.m);
      this.im.geometry.attributes.aCell.setX(this.im.count++, cell);
    }
  }
  end() {
    this.im.visible = this.im.count > 0;
    this.im.instanceMatrix.needsUpdate = true;
    this.im.geometry.attributes.aCell.needsUpdate = true;
  }
}
