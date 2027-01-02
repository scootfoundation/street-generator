// Moving the camera: mouse, trackpad, touch and keyboard. Everything works from the point under the pointer: dragging turns
// around it, sliding keeps it under the hand, and the wheel heads for it. Walls and ground never stop a turn: where the
// camera cannot swing any further it turns on the spot instead.
import * as T from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), UP = new T.Vector3(0, 1, 0), LIMIT = 1.55;
const TURN = .0055, LOOK = .0032; // radians for each pixel dragged, around a point and on the spot
const FLY = { KeyW: [0, 0, 1], KeyS: [0, 0, -1], KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyE: [0, 1, 0], KeyQ: [0, -1, 0] }, GAZE = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

/** `target` is a point straight ahead. Code elsewhere may set it and cam.position at any time; update() then faces the one from the other. */
export class Camera extends T.EventDispatcher {
  constructor(view, el) {
    super(); this.view = view; this.cam = view.cam; this.el = el; this.target = new T.Vector3(); this.yaw = this.pitch = 0; this.ahead = 30; this.at = new T.Vector3(NaN); this.to = new T.Vector3(); this.q = new T.Quaternion(); this.e = new T.Euler(0, 0, 0, 'YXZ');
    this.ptr = new Map(); this.keys = new Set(); this.vel = new T.Vector3(); this.gaze = new T.Vector2(); this.zoom = 0; this.aim = null; this.wheelAt = 0;
    const on = (t, f, o) => el.addEventListener(t, f, o); on('pointerdown', e => this.down(e)); on('pointermove', e => this.move(e)); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) on(t, e => this.up(e)); on('wheel', e => this.wheel(e), { passive: false }); on('contextmenu', e => e.preventDefault()); on('mousedown', e => e.preventDefault()); on('auxclick', e => e.preventDefault()); // the middle button would start the browser's own scrolling
    el.style.touchAction = 'none'; el.style.cursor = 'grab';
    addEventListener('keydown', e => this.key(e)); addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
  }
  /** no moving while a picture is being made, or when the view is not on screen */
  get off() { const v = this.view; return !v.S || v.rendering || v.paused || v.hidden }

  /* ---- what is under the pointer ---- */
  ray(x, y) { this.cam.updateMatrixWorld(); const r = this.el.getBoundingClientRect(); return new T.Vector3((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2, .5).unproject(this.cam).sub(this.cam.position).normalize() }
  height() { const p = this.cam.position; return Math.max(0, p.y - this.view.H(p.x, p.z)) }
  inside(x, y, z) { y -= this.view.H(x, z); return this.view.out.boxes.some(b => { if (y > b.h) return false; const a = x - b.x, c = z - b.z, u = a * b.ux + c * b.uz, v = a * b.uz - c * b.ux; return u > -.3 && u < b.w + .3 && v > -.3 && v < b.d + .3 }) }
  /** metres to what is drawn at a place on screen, or null for open sky */
  depth(x, y) {
    const V = this.view, R = V.R, tex = V.q < 2 && V.hdrOK && V.post?.a?.depthTexture, r = this.el.getBoundingClientRect(), d = this.ray(x, y); let z = null;
    if (tex) { // nine readings a few pixels apart, so that a wire or a gap between leaves does not decide it
      const P = this.pick ||= (() => { const m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { d: { value: null }, p: { value: new T.Vector2() }, px: { value: new T.Vector2() } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform highp sampler2D d;uniform vec2 p,px;void main(){float i=floor(gl_FragCoord.x);gl_FragColor=vec4(texture2D(d,p+(vec2(mod(i,3.),floor(i/3.))-1.)*px*3.).r);}' }), q = new T.Mesh(new T.PlaneGeometry(2, 2), m), s = new T.Scene(); q.frustumCulled = false; s.add(q); return { m, s, c: new T.OrthographicCamera(), rt: new T.WebGLRenderTarget(9, 1, { type: T.FloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), out: new Float32Array(36) } })();
      P.m.uniforms.d.value = tex; P.m.uniforms.p.value.set((x - r.left) / r.width, 1 - (y - r.top) / r.height); P.m.uniforms.px.value.set(1 / r.width, 1 / r.height); R.setRenderTarget(P.rt); R.render(P.s, P.c); R.setRenderTarget(null); R.readRenderTargetPixels(P.rt, 0, 0, 9, 1, P.out);
      const { near: n, far: f } = this.cam, l = []; for (let i = 0; i < 36; i += 4) if (P.out[i] < 1) l.push(n * f / (f - P.out[i] * (f - n))); if (l.length > 4) z = l.sort((a, b) => a - b)[l.length >> 1] / d.dot(this.cam.getWorldDirection(new T.Vector3()));
    } else { const p = this.cam.position; for (let t = .5; t < 900; t *= 1.03) { const X = p.x + d.x * t, Y = p.y + d.y * t, Z = p.z + d.z * t; if (Y < V.H(X, Z) || this.inside(X, Y, Z)) { z = t; break } } } // slower graphics cards keep no depth: use the ground and plain blocks
    return z
  }
  /** the point to work from: what is under the pointer, or something at a middling distance under open sky. Low down, far things count as nearer, so a small drag is never a long trip */
  grab(x, y, far) { const r = this.el.getBoundingClientRect(), z = this.depth(x, y) ?? this.depth(r.left + r.width / 2, r.top + r.height / 2) ?? 60; return this.cam.position.clone().addScaledVector(this.ray(x, y), clamp(z, .5, far)) }

  /* ---- ways of moving ---- */
  face() { this.pitch = clamp(this.pitch, -LIMIT, LIMIT); this.cam.quaternion.setFromEuler(this.e.set(this.pitch, this.yaw, 0)); this.cam.updateMatrixWorld() }
  /** turn around a point, or on the spot when there is none. `free` is where the camera would be if there were no ground, so dragging back undoes a drag */
  turn(dx, dy, c) {
    const p = this.cam.position, q0 = this.q.copy(this.cam.quaternion).invert(); this.yaw -= dx; this.pitch -= dy; this.face(); if (!c) return;
    const free = (this.free || p).clone().sub(c).applyQuaternion(q0).applyQuaternion(this.cam.quaternion).add(c), n = free.clone(); n.y = Math.max(n.y, this.view.H(n.x, n.z) + Math.min(1.6, this.height()));
    if (!this.inside(n.x, n.y, n.z) || this.inside(p.x, p.y, p.z)) { p.copy(n); if (this.free) this.free.copy(free) } this.fence()
  }
  /** slide across the view, so that a point at this distance stays under the hand */
  slide(dx, dy, z) { const k = 2 * z * Math.tan(this.cam.fov * Math.PI / 360) / this.el.clientHeight; this.cam.position.add(new T.Vector3(-dx * k, dy * k, 0).applyQuaternion(this.cam.quaternion)); this.fence() }
  /** go towards what is at x, y on screen (n > 0) or back from it. There is always some movement, so it never gets stuck against a wall */
  dolly(n, x, y) {
    const p = this.cam.position, d = this.ray(x, y), least = Math.abs(n) * 3; let z = this.aim ? this.aim.clone().sub(p).dot(d) : 0; if (z < .6) { this.aim = this.grab(x, y, this.reach(20)); z = this.aim.distanceTo(p) }
    p.addScaledVector(d, n > 0 ? Math.max((1 - Math.exp(-n)) * z, least) : -Math.max((Math.exp(-n) - 1) * Math.max(z, 4), least)); this.fence()
  }
  reach(low) { return Math.max(low, this.height() * 5) }
  /** above the ground, and near enough to find the street again */
  fence() {
    const p = this.cam.position, S = this.view.S; if (!S) return; const c = S.path.pos(S.L / 2, 0), R = S.L / 2 + 300, d = Math.hypot(p.x - c[0], p.z - c[1]); if (d > R) { p.x = c[0] + (p.x - c[0]) * R / d; p.z = c[1] + (p.z - c[1]) * R / d }
    const g = this.view.H(p.x, p.z); p.y = clamp(p.y, g + .6, g + 300)
  }

  /* ---- mouse and touch ---- */
  down(e) {
    if (this.off) return; if (/INPUT|SELECT/.test(document.activeElement?.tagName)) document.activeElement.blur(); // so that the keys fly the camera again
    try { this.el.setPointerCapture(e.pointerId) } catch { } if (this.ptr.size && e.pointerType !== 'touch') return; // a second mouse button does not change what the first began
    this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.zoom = 0; this.begin(e); this.dispatchEvent({ type: 'start' })
  }
  begin(e) {
    const P = [...this.ptr.values()], x = P.reduce((s, p) => s + p.x, 0) / P.length, y = P.reduce((s, p) => s + p.y, 0) / P.length, mid = e.button === 1, mod = e.ctrlKey || e.metaKey;
    this.mode = P.length > 1 ? 'touch' : mid && mod ? 'zoom' : e.button === 2 || e.shiftKey || mod ? 'slide' : 'turn'; this.el.style.cursor = this.mode === 'slide' ? 'move' : 'grabbing'; this.from = [x, y]; this.free = this.mode === 'turn' ? this.cam.position.clone() : null;
    this.hold = this.grab(x, y, this.reach(this.mode === 'turn' ? 6 : 15)); this.aim = this.mode === 'turn' ? null : this.hold; this.holdZ = this.hold.clone().sub(this.cam.position).dot(this.cam.getWorldDirection(new T.Vector3()))
  }
  move(e) {
    const p = this.ptr.get(e.pointerId); if (!p) return; if (this.off) { this.drop(); return } const was = [...this.ptr.values()].map(q => ({ ...q })), dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (!dx && !dy) return; this.sync();
    if (this.mode === 'turn') { const k = this.flying ? LOOK : TURN; this.turn(dx * k, dy * k, this.flying ? null : this.hold) } else if (this.mode === 'slide') this.slide(dx, dy, this.holdZ); else if (this.mode === 'zoom') this.dolly(-dy * .008, ...this.from);
    else { // two fingers: slide, pinch and twist together
      const now = [...this.ptr.values()], mid = l => [(l[0].x + l[1].x) / 2, (l[0].y + l[1].y) / 2], gap = l => Math.max(20, Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y)), way = l => Math.atan2(l[1].y - l[0].y, l[1].x - l[0].x), a = mid(was), b = mid(now), t = way(now) - way(was);
      this.slide(b[0] - a[0], b[1] - a[1], this.holdZ); const n = Math.log(gap(now) / gap(was)); if (n) this.dolly(n, ...b); this.turn(-Math.atan2(Math.sin(t), Math.cos(t)), 0, this.hold); this.holdZ = Math.max(.5, this.hold.clone().sub(this.cam.position).dot(this.cam.getWorldDirection(new T.Vector3())))
    }
    this.done()
  }
  up(e) { if (!this.ptr.delete(e.pointerId)) return; if (this.ptr.size && !this.off) this.begin(e); else this.drop() }
  drop() { this.ptr.clear(); this.free = null; this.el.style.cursor = 'grab' }
  /** wheel, two fingers on a trackpad, and pinch (which arrives as a wheel with Ctrl held) */
  wheel(e) {
    e.preventDefault(); if (this.off) return; const now = performance.now(), fresh = now - this.wheelAt > 220, u = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1, x = e.deltaX * u, y = e.deltaY * u; this.wheelAt = now; if (fresh) this.across = Math.abs(x) > Math.abs(y); this.sync();
    if (fresh || !this.wp || Math.hypot(e.clientX - this.wp[0], e.clientY - this.wp[1]) > 6) { this.aim = this.grab(e.clientX, e.clientY, this.reach(20)); this.wz = this.aim.distanceTo(this.cam.position) } this.wp = [e.clientX, e.clientY];
    if (this.across && !e.ctrlKey) { this.slide(-x, 0, this.wz); this.done() } else { const n = -clamp(y * (e.ctrlKey && Math.abs(y) < 50 ? .01 : .0016), -.4, .4); this.zoom = n * this.zoom < 0 ? n : clamp(this.zoom + n, -1.2, 1.2) } if (fresh) this.dispatchEvent({ type: 'start' })
  }

  /* ---- keyboard ---- */
  get flying() { for (const k of this.keys) if (FLY[k]) return true; return false }
  key(e) {
    if (/^Shift/.test(e.code)) this.keys.add(e.code); if (e.ctrlKey || e.metaKey || e.altKey || this.off || !this.el.clientWidth || e.target.isContentEditable || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.code === 'Home') { e.preventDefault(); this.home?.(); return } if (!FLY[e.code] && !GAZE[e.code]) return; if (GAZE[e.code]) e.preventDefault(); if (!e.repeat) { this.keys.add(e.code); this.dispatchEvent({ type: 'start' }) }
  }

  /* ---- each frame ---- */
  /** take in a position or target set from outside */
  sync() { const p = this.cam.position; if (p.equals(this.at) && this.target.equals(this.to)) return false; const d = this.target.clone().sub(p); this.ahead = Math.max(.5, d.length()); if (d.lengthSq() > 1e-6) { this.yaw = Math.atan2(-d.x, -d.z); this.pitch = Math.asin(clamp(d.y / d.length(), -1, 1)) } this.face(); this.at.copy(p); this.to.copy(this.target); this.dispatchEvent({ type: 'change' }); return true }
  done() { this.face(); this.at.copy(this.cam.position); this.target.copy(this.cam.getWorldDirection(this.to)).multiplyScalar(this.ahead).add(this.at); this.to.copy(this.target); this.dispatchEvent({ type: 'change' }) }
  update(dt = 0) {
    this.sync(); if (!this.off) this.tip ||= help(this); if (this.off) { this.zoom = 0; this.vel.set(0, 0, 0); this.gaze.set(0, 0); this.keys.clear(); return } const p = this.cam.position, ease = 1 - Math.exp(-dt * 11), y0 = p.y; let moved = false;
    if (this.zoom) { const n = Math.abs(this.zoom) < .004 ? this.zoom : this.zoom * (1 - Math.exp(-dt * 16)); if (n) { this.zoom -= n; this.dolly(n, ...this.wp); moved = true } }
    const want = new T.Vector3(), gz = new T.Vector2(); for (const k of this.keys) { if (FLY[k]) want.add(new T.Vector3(...FLY[k])); if (GAZE[k]) gz.add(new T.Vector2(...GAZE[k])) }
    want.multiplyScalar((5 + Math.min(60, this.height() * .7)) * (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') ? 3 : 1)); this.vel.lerp(want, ease); this.gaze.lerp(gz, ease); if (!want.lengthSq() && this.vel.lengthSq() < .0025) this.vel.set(0, 0, 0); if (!gz.lengthSq() && this.gaze.lengthSq() < 1e-4) this.gaze.set(0, 0);
    if (this.gaze.lengthSq()) { this.turn(-this.gaze.x * dt * 1.3, -this.gaze.y * dt * .9); moved = true }
    if (this.vel.lengthSq()) { const g = this.view.H(p.x, p.z), v = new T.Vector3(this.vel.x, this.vel.y, -this.vel.z).applyAxisAngle(UP, this.yaw); p.addScaledVector(v, dt); p.y += this.view.H(p.x, p.z) - g; moved = true } // forward is where you face, level with the ground, and keeps its height up and down hills
    if (!moved) { this.fence(); moved = Math.abs(p.y - y0) > 1e-6 || !p.equals(this.at) } if (moved) { if (this.free) { this.free.copy(p); this.hold = p.clone().add(this.cam.getWorldDirection(new T.Vector3()).multiplyScalar(6)) } this.done() }
  }
}

/** a button in the corner of the view: the basics until the camera first moves, then a list of every control */
function help(ctl) {
  const touch = matchMedia('(pointer:coarse)').matches, list = [['Turn', 'Drag', 'One finger'], ['Slide', 'Right-drag, or Shift and drag', 'Two fingers'], ['Zoom', 'Scroll or pinch', 'Pinch'], ['Fly', 'W A S D, with Q and E for down and up. Shift is faster', 0], ['Look around', 'Arrow keys, or drag while flying', 0], ['Back to the start', 'Home, or pick a view above', 'Pick a view above'], ['As in Blender', 'Middle button turns, with Shift slides, with Ctrl zooms', 0]].filter(l => !touch || l[2]);
  const d = document.createElement('div'), b = document.createElement('button'), p = document.createElement('dl'), c = document.createElement('style'); d.id = 'keys'; b.type = 'button'; b.textContent = touch ? 'Drag to turn, two fingers to slide and zoom' : 'Drag to turn, right-drag to slide, scroll to zoom'; p.hidden = true; b.setAttribute('aria-expanded', false);
  for (const [n, m, t] of list) { const a = document.createElement('dt'), o = document.createElement('dd'); a.textContent = n; o.textContent = touch ? t : m; p.append(a, o) }
  c.textContent = '#keys{position:absolute;left:12px;bottom:12px;max-width:min(400px,calc(100% - 24px));display:grid;gap:6px;justify-items:start}#keys button,#keys dl{background:var(--panel);box-shadow:0 1px 3px rgba(0,0,0,.18)}#keys button{max-width:100%;overflow:hidden;text-overflow:ellipsis}#keys dl{margin:0;padding:12px 14px 10px;border-radius:8px;display:grid;grid-template-columns:auto 1fr;gap:6px 14px}#keys dt{font-weight:800}#keys dd{margin:0}[data-screen=design] #keys,.wait #keys,#prog:not([hidden])~#keys{display:none}@media(max-width:899px){#keys{bottom:34px}}';
  b.onclick = () => { const on = p.hidden; p.hidden = !on; b.setAttribute('aria-expanded', on); b.textContent = on ? 'Close' : 'Controls' }; ctl.addEventListener('start', () => { p.hidden = true; b.setAttribute('aria-expanded', false); b.textContent = 'Controls' }); d.append(c, p, b); ctl.el.parentElement.append(d); return d;
}
