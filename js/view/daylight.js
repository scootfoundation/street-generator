// The sun, the sky and the light that bounces between walls.
import * as T from 'three';
import { Bounce, skyRadiance } from '../gi.js';
import { lowness } from '../golden.js';
import { Sky } from '../sky.js';
import { SKY, SUN } from '../still.js';
import { sunOver, sunsetOver } from '../sun.js';

const clampI = (v, a, b) => Math.min(b, Math.max(a, v));
export const daylight = {
  setSun(u) {
    const d = (this.sunDir = new T.Vector3(...sunOver(this.S, u)));
    const el = Math.asin(d.y);
    this.skyU.sunDir.value.copy(d);
    this.R.toneMappingExposure = this.exposure * (1 + 0.4 * lowness(d.y)); // as a camera opens up when the light goes
    this.skyU.k.value = 0.5 * (1 + 0.5 * lowness(d.y)); // the sky darkens less than the street does
    const w = (this.warm = this.S.st.sunFrom && u > 0.9 ? 1 : clampI((0.62 - el) / 0.34, 0, 1)); // a sun put where it never sets is as gold as one that is setting
    this.sun.color.setRGB(1, 0.9 - w * 0.16, 0.74 - w * 0.3);
    this.sunAt = u;
    this.skyWant = performance.now();
    this.skyRow = null;
    this.moved = true;
  },

  /** the sky over this street at a time of day; the same clouds every time, so today and proposed compare fairly */
  skyAt(tod = 'day', o = {}) {
    this.skyGen ||= new Sky(this.R);
    const nz = this.S.where.nzKit;
    return this.skyGen.set({
      sun: tod === 'dusk' ? sunsetOver(this.S, this.sunDir.toArray()) : this.sunDir.toArray(),
      tod,
      cover: nz ? 0.56 : 0.5,
      haze: nz ? 0.9 : 1.4,
      seed: 2,
      ...(this.S.st.sunFrom && this.sunAt > 0.9 && { low: Math.min(this.sunDir.y, 0.2) }), // about 11 degrees: as gold as the real golden hour
      ...o,
    });
  },

  /** the live sky: a small one at once, then a sharp one in strips over the next frames */
  skyDraw() {
    const a = this.skyAt(),
      lo = (this.skyLo ||= a.target(1024, 192, T.HalfFloatType));
    a.draw(lo, 0, 1);
    this.skyU.map.value = lo.texture;
    this.skyRow = 0;
    this.scene.fog.color.setRGB(...a.edge.map(c => c * 0.44));
  },

  sunRest() {
    this.skyWant = 0;
    this.skyDraw();
    this.relight();
  },

  skyStep() {
    const now = performance.now();
    if (this.skyWant && !this.rendering) {
      // the sun is being moved: the small sky follows a few times a second, the rest waits until it stops
      if (now - this.skyWant > 220) {
        this.sunRest();
        this.capture();
        this.moved = true;
      } else if (now - (this.skyLast || 0) > 90) {
        this.skyDraw();
        this.skyRow = null;
        this.skyLast = now;
        this.moved = true;
      }
      return;
    }
    if (this.skyRow == null || this.rendering) return;
    const a = this.skyGen,
      hi = (this.skyHi ||= a.target(
        Math.min(globalThis.skyWidth || 4096, this.R.capabilities.maxTextureSize),
        768,
        T.HalfFloatType,
      )),
      n = 32;
    this.skyAt();
    a.draw(hi, 0, 2, null, [this.skyRow, this.skyRow + n]);
    this.skyRow += n;
    if (this.skyRow >= hi.height) {
      this.skyRow = null;
      this.skyU.map.value = hi.texture;
      this.moved = true;
    }
  },

  /** light volumes: traced once per street, relit whenever the sun moves */
  bounceStart() {
    const p = this.S.path,
      L = this.S.L,
      bl = this.S.bl,
      P = [];
    for (let s = -70; s <= L + 70; s += 5) P.push(p.pos(s, 0));
    const m = bl + 9,
      xs = P.map(q => q[0]),
      zs = P.map(q => q[1]);
    this.bn = new Bounce(this.out.boxes, (x, z) => P.some(q => Math.hypot(q[0] - x, q[1] - z) < m + 2), [
      Math.min(...xs) - m,
      Math.min(...zs) - m,
      Math.max(...xs) + m,
      Math.max(...zs) + m,
    ]);
    this.bnT = this.bn.trace();
    this.bnL = null;
  },

  relight() {
    this.bnL = null;
    this.bnNext = true;
  },

  bounceStep(ms) {
    // does a slice of work; true when everything is up to date
    const t = performance.now();
    while (true) {
      if (this.bnT) {
        if (this.bnT.next().done) this.bnT = null;
      } else if (this.bnNext) {
        const c = this.sun.color,
          k = SUN;
        this.bnNext = false;
        this.bnL = this.bn.light(this.sunDir.toArray(), [c.r * k, c.g * k, c.b * k], this.warm, SKY);
      } else if (this.bnL) {
        if (this.bnL.next().done) {
          this.bnL = null;
          this.bounceUse();
        }
      } else return true;
      if (performance.now() - t > ms) return false;
    }
  },

  bounceUse() {
    const b = this.bn,
      g = this.gi,
      mk = A => {
        const t = new T.Data3DTexture(b.pack(A, T.DataUtils.toHalfFloat), b.nx, b.ny, b.nz * 6);
        t.type = T.HalfFloatType;
        t.minFilter = t.magFilter = T.LinearFilter;
        t.needsUpdate = true;
        return t;
      };
    g.giSky.value.dispose();
    g.giSun.value.dispose();
    g.giSky.value = mk(b.sky);
    g.giSun.value = mk(b.sun);
    g.giO.value.fromArray(b.o);
    g.giN.value.set(b.nx, b.ny, b.nz);
    g.giC.value = b.cell;
    const c = skyRadiance(0.5, this.warm);
    g.giOut.value.set(...c.map(v => v * SKY * 2));
    this.moved = true;
  },

  aimLight(l, d, c, r) {
    l.target.position.copy(c);
    l.position.copy(c).addScaledVector(d, 420);
    const s = l.shadow.camera;
    s.left = s.bottom = -r;
    s.right = s.top = r;
    s.near = 20;
    s.far = 800;
    l.shadow.radius = this.rendering ? 0 : 0.5 / r;
    s.updateProjectionMatrix();
    l.target.updateMatrixWorld();
    l.updateMatrixWorld();
  },

  focus() {
    const c = this.cam,
      f = c.getWorldDirection(new T.Vector3());
    f.y = 0;
    f.normalize();
    const reach = clampI((c.position.y - this.H(c.position.x, c.position.z)) * 2.2 + 40, 50, 130),
      p = c.position.clone().addScaledVector(f, reach * 0.8);
    p.y = this.H(p.x, p.z);
    return [p, reach * 1.25];
  },
};
