// Draws only what is in the picture, in as much detail as its distance needs.
import * as T from 'three';

/** send the graphics card only the first n entries of a list: the rest is not drawn */
export const send = (a, n) => {
  a.clearUpdateRanges();
  if (n) {
    a.addUpdateRange(0, n * a.itemSize);
    a.needsUpdate = true;
  }
};
export const seen = {
  /** pictures use every shape in full; the live view draws lighter shadows and lighter shapes far away */
  dress() {
    const full = this.fine > 1;
    if (full === this.full) return;
    this.full = full;
    for (const [q, g, l] of this.dual) q.geometry = full ? g : l;
  },

  /** put every shape in the scene in full, for a picture. Call before tracing or drawing one */
  detail() {
    const r = this.rendering;
    this.rendering = false;
    this.fine = 2.2;
    this.placeMoving();
    this.cull();
    this.rendering = r;
  },

  cull(force) {
    const c = this.cam.position;
    this.cam.updateMatrixWorld();
    const fr = new T.Frustum().setFromProjectionMatrix(
        new T.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse),
      ),
      sp = new T.Sphere();
    this.dress();
    const live = this.fine <= 1;
    const casts = this.casts();
    this.flock?.cull(this.cam, fr, this.fine, casts);
    for (const L of this.lod) {
      const src = L.q.m,
        col = L.q.c,
        sets = [
          [[], []],
          [[], []],
          [[], []],
        ]; // [casting a shadow, not casting] for near, distant and far copies
      for (let j = 0; j < L.n; j++) {
        const x = src[j * 16 + 12],
          y = src[j * 16 + 13],
          z = src[j * 16 + 14],
          d = Math.hypot(x - c.x, y - c.y, z - c.z);
        if (d > L.far) continue;
        sp.center.set(x, y + L.r * 0.6, z);
        sp.radius = L.r * 1.3;
        if (d > L.r * 2 + 22 && !fr.intersectsSphere(sp)) continue;
        sets[
          live && L.out?.length && d > L.off * this.fine
            ? 2
            : d < L.near * (this.fine || 1) || !L.lo.length
              ? 0
              : 1
        ][(d < L.r * 70 && casts(x, y, z, L.r)) || !live ? 0 : 1].push(j);
      }
      sets.forEach(([a, b], t) => {
        const js = a.concat(b);
        for (const q of [L.hi, L.lo, L.out || []][t]) {
          js.forEach((j, i) => {
            for (let k = 0; k < 16; k++) q.instanceMatrix.array[i * 16 + k] = src[j * 16 + k];
            if (q.instanceColor)
              for (let k = 0; k < 3; k++) q.instanceColor.array[i * 3 + k] = col[j * 3 + k];
          });
          q.count = js.length;
          q.casting = a.length;
          q.visible = js.length > 0;
          send(q.instanceMatrix, js.length);
          if (q.instanceColor) send(q.instanceColor, js.length);
        }
      });
    }
  },

  /** can a thing here throw a shadow into the part of the street the sun's shadow map covers? */
  casts() {
    const d = this.sunDir;
    if (!d) return () => true;
    const [p, R] = this.focus();
    return (x, y, z, r) => {
      x -= p.x;
      y -= p.y;
      z -= p.z;
      const a = x * d.x + y * d.y + z * d.z;
      return x * x + y * y + z * z - a * a < (R * 1.42 + r * 2) ** 2;
    };
  },
};
