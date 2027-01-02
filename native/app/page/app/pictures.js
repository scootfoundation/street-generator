// The traced picture, laid over the browser app's own 3D view. The view underneath still has the camera and takes the mouse and keys;
// while the traced picture covers it, it draws nothing. Whenever the two differ, after an edit say, the view underneath shows.
const ACROSS = 96; // the renderer's coarse map of distances, see NEAR in engine.rs
const DOWN = 64;
const MOST = 2.1e6; // dots in the live picture

// the app's own line to the page is the quickest; a browser that only looks on has to ask
const say = s => (window.ipc ? window.ipc.postMessage(s) : fetch('/say', { method: 'POST', body: s }));

export class Traced {
  /** want(): the number of the street that is on show, or 0 if none is to be traced */
  constructor(view, want) {
    Object.assign(this, { view, want, street: -1, samples: 0, still: false, ms: 0, far: null, told: '' });
    const gl = (this.gl = view.R.domElement);
    const c = (this.canvas = document.createElement('canvas'));
    c.id = 'traced';
    gl.after(c);
    this.pen = c.getContext('2d', { alpha: false });
    const draw = view.draw;
    view.draw = () => this.covers || draw.call(view);
    const depth = view.ctl.depth;
    view.ctl.depth = (x, y) => (this.covers ? this.depth(x, y) : depth.call(view.ctl, x, y));
    this.show();
    this.take();
  }

  /** metres to what is at a place on screen, from the map of distances that came with the last picture */
  depth(x, y) {
    if (!this.far) return null;
    const r = this.gl.getBoundingClientRect();
    const i = Math.min(ACROSS - 1, Math.max(0, Math.floor(((x - r.left) / r.width) * ACROSS)));
    const j = Math.min(DOWN - 1, Math.max(0, Math.floor(((y - r.top) / r.height) * DOWN)));
    const d = this.far[j * ACROSS + i];
    return d > 0 ? d : null;
  }

  /** every frame: where the camera is, and which of the two pictures shows */
  show() {
    requestAnimationFrame(() => this.show());
    const { view, gl } = this;
    const on = !!this.want() && !!view.S && !view.hidden && !view.rendering;
    if (on && gl.clientWidth && gl.clientHeight) {
      const r = devicePixelRatio * Math.min(1, Math.sqrt(MOST / (gl.clientWidth * gl.clientHeight * devicePixelRatio ** 2)));
      const { cam } = view;
      cam.updateMatrixWorld();
      const size = k => Math.max(64, Math.round(k * r));
      const now = JSON.stringify({ world: cam.matrixWorld.elements, fov: cam.fov, w: size(gl.clientWidth), h: size(gl.clientHeight) });
      if (now !== this.told) say(now);
      this.told = now;
    }
    const covers = on && this.want() === this.street && Math.abs(this.canvas.width / this.canvas.height / view.cam.aspect - 1) < 0.02;
    if (covers === this.covers) return;
    this.covers = covers;
    this.canvas.hidden = !covers;
    if (covers) {
      this.moves = view.motion;
      view.motion = false; // the traced street stands still, and the one underneath need not be worked out
    } else {
      if (this.moves) view.motion = true;
      view.moved = true;
    }
    this.onchange?.();
  }

  async take() {
    for (let seq = 0; ; ) {
      const r = await fetch(`/picture?after=${seq}`).catch(() => null);
      if (!r?.ok) {
        await new Promise(f => setTimeout(f, 300));
        continue;
      }
      const b = await r.arrayBuffer();
      if (b.byteLength < 28) continue; // nothing new yet
      const [n, w, h, samples, ms, still, street] = new Uint32Array(b, 0, 7);
      seq = n;
      Object.assign(this, { samples, ms, still: !!still, street, far: new Float32Array(b, 28, ACROSS * DOWN) });
      const { canvas } = this;
      if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
      this.pen.putImageData(new ImageData(new Uint8ClampedArray(b, 28 + ACROSS * DOWN * 4, w * h * 4), w, h), 0, 0);
      this.onchange?.();
    }
  }

  /** whichever picture is on show, for a small copy of it */
  get shown() {
    return this.covers ? this.canvas : this.gl;
  }
}
