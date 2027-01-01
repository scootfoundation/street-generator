// The top-down plan: draw the street, place cross sections and side streets, aim the 3D camera.
import { TYPES, resolve, PRESETS, preset, id, armOf } from './model.js';
let probe; const css = n => { if (!probe) { probe = document.createElement('i'); probe.hidden = true; document.body.append(probe) } probe.style.color = `var(${n})`; return getComputedStyle(probe).color };
export class Plan {
  constructor(cv, app) {
    this.cv = cv; this.g = cv.getContext('2d'); this.app = app; this.z = 3; this.c = { x: 0, z: 0 }; this.tool = 'move'; this.ptr = new Map(); this.draft = null;
    cv.addEventListener('pointerdown', e => this.down(e)); cv.addEventListener('pointermove', e => this.move(e)); for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => this.up(e)); cv.addEventListener('pointerleave', () => { this.hov = null; this.draw() });
    cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); this.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016))) }, { passive: false }); cv.addEventListener('dblclick', () => this.draft && this.finish());
    new ResizeObserver(() => { const p = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; if (!w) return; const first = !this.w; this.w = w; this.h = h; cv.width = w * p; cv.height = h * p; this.p = p; if (first) this.fit(); this.draw() }).observe(cv);
  }
  X(x) { return (x - this.c.x) * this.z + this.w / 2 } Y(z) { return (z - this.c.z) * this.z + this.h / 2 } inv(px, py) { return { x: (px - this.w / 2) / this.z + this.c.x, z: (py - this.h / 2) / this.z + this.c.z } }
  zoomAt(px, py, f) { const a = this.inv(px, py); this.z = Math.min(14, Math.max(.5, this.z * f)); const b = this.inv(px, py); this.c.x += a.x - b.x; this.c.z += a.z - b.z; this.draw() }
  fit() { const P = this.app.st.pts, xs = P.map(p => p.x), zs = P.map(p => p.z), a = Math.min(...xs) - 34, b = Math.max(...xs) + 34, c = Math.min(...zs) - 22, d = Math.max(...zs) + 22; if (!this.w) return; this.c = { x: (a + b) / 2, z: (c + d) / 2 }; this.z = Math.min(this.w / (b - a), this.h / (d - c), 9); this.draw() }
  setTool(t) { this.tool = t; this.draft = t === 'draw' ? [] : null; this.cv.style.cursor = t === 'move' ? 'grab' : 'crosshair'; this.draw() }
  finish() { const d = this.draft?.filter((p, i, a) => !i || Math.hypot(p.x - a[i - 1].x, p.z - a[i - 1].z) > 4); this.draft = null; if (d?.length > 1) this.app.edit(st => { st.pts = d; st.cross = st.cross.filter(() => true) }); this.app.tool('move'); this.fit() }
  hit(px, py) {
    const R = this.R, st = this.app.st, near = (x, z, r = 15) => Math.hypot(this.X(x) - px, this.Y(z) - py) < r; const cam = this.app.camera?.(); if (cam && near(cam.x, cam.z, 16)) return { k: 'cam' };
    for (const s of R.secs) { const p = this.tag(s); if (Math.hypot(p[0] - px, p[1] - py) < 20) return { k: 'sec', id: s.id } }
    for (let i = 0; i < st.pts.length; i++) if (near(st.pts[i].x, st.pts[i].z, 14)) return { k: 'pt', i };
    for (const c of R.cross) if (!c.ghost) { const a = this.tagC(c); if (Math.hypot(a[0] - px, a[1] - py) < 18) return { k: 'cross', id: c.id } }
    return null;
  }
  edgePt(s, x) { const p = this.R.path.pos(s, x); return [this.X(p[0]), this.Y(p[1])] }
  tag(s) { const a = this.edgePt(s.s, -this.R.bl), b = this.edgePt(s.s, this.R.bl), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] - (b[0] - a[0]) / l * 24, a[1] - (b[1] - a[1]) / l * 24] }
  tagC(c) { const a = this.edgePt(c.s, this.R.bl), b = this.edgePt(c.s, -this.R.bl), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] - (b[0] - a[0]) / l * 26, a[1] - (b[1] - a[1]) / l * 26] }
  pos(e) { const r = this.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  down(e) {
    this.cv.setPointerCapture(e.pointerId); const [px, py] = this.pos(e); this.ptr.set(e.pointerId, [px, py]); if (this.ptr.size === 2) { const [a, b] = [...this.ptr.values()]; this.pin = Math.hypot(a[0] - b[0], a[1] - b[1]); this.drag = null; return } const w = this.inv(px, py), A = this.app;
    if (this.tool === 'draw') { this.draft.push(w); this.draw(); A.hint?.(); return }
    if (this.tool !== 'move') { const q = this.R.path.nearest(w.x, w.z); if (q.d > 30) return; const u = q.s / this.R.L; if (this.tool === 'sec') A.addSection(u); else if (this.tool === 'cross') A.addCross(u); else if (this.tool === 'bend') { const s = A.st.pts.map(p => this.R.path.nearest(p.x, p.z).s); let i = s.findIndex(v => v > q.s); if (i < 1) i = A.st.pts.length - 1; const f = this.R.path.at(q.s); A.edit(st => st.pts.splice(i, 0, { x: f.x, z: f.z })) } A.tool('move'); return }
    const h = this.hit(px, py); this.drag = h ? { ...h, sx: px, sy: py } : { k: 'pan', px, py }; if (h?.k === 'sec') A.select({ sec: h.id }); else if (h?.k === 'cross') A.select({ cross: h.id }); else if (h?.k === 'pt') A.select({ pt: h.i }); if (h && h.k !== 'cam') A.begin(); this.cv.style.cursor = 'grabbing';
  }
  move(e) {
    const [px, py] = this.pos(e); if (this.ptr.has(e.pointerId)) this.ptr.set(e.pointerId, [px, py]);
    if (this.ptr.size === 2) { const [a, b] = [...this.ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); this.zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / this.pin); this.pin = d; return }
    const w = this.inv(px, py); this.hov = [px, py]; const D = this.drag, A = this.app; if (!D) { if (this.tool === 'move') this.cv.style.cursor = this.hit(px, py) ? 'pointer' : 'grab'; else this.draw(); return }
    if (D.k === 'pan') { this.c.x -= (px - D.px) / this.z; this.c.z -= (py - D.py) / this.z; D.px = px; D.py = py; this.draw(); return } if (!D.on && Math.hypot(px - D.sx, py - D.sy) < 4) return; D.on = 1;
    if (D.k === 'cam') { A.moveCamera(w.x, w.z); this.draw(); return } const u = Math.min(.995, Math.max(.005, this.R.path.nearest(w.x, w.z).s / this.R.L));
    A.live(st => { if (D.k === 'pt') st.pts[D.i] = w; else if (D.k === 'sec') { const q = st.ver[st.active].find(s => s.id === D.id); if (q) q.u = u } else { const q = st.cross.find(s => s.id === D.id); if (q) q.u = u } });
  }
  up(e) { this.ptr.delete(e.pointerId); const d = this.drag; this.drag = null; if (d && d.k !== 'pan' && d.k !== 'cam') this.app.commit(!!d.on); if (this.tool === 'move') this.cv.style.cursor = 'grab' }
  poly(a, b, xa, xb, step = 3) { const g = this.g, n = Math.max(1, Math.ceil((b - a) / step)); g.beginPath(); for (let i = 0; i <= n; i++) { const s = a + (b - a) * i / n; g.lineTo(...this.edgePt(s, xa(s))) } for (let i = n; i >= 0; i--) { const s = a + (b - a) * i / n; g.lineTo(...this.edgePt(s, xb(s))) } g.closePath() }
  draw() {
    const g = this.g, A = this.app; if (!this.w || !A.st) return; const R = this.R = A.R, { L, bl } = R, ink = css('--ink'), paper = css('--plan'), acc = css('--acc'), blk = css('--block'); g.setTransform(this.p, 0, 0, this.p, 0, 0); g.fillStyle = paper; g.fillRect(0, 0, this.w, this.h);
    if (A.under) { const u = A.under, w = u.m * this.z, h = w * u.img.height / u.img.width; g.globalAlpha = .75; g.drawImage(u.img, this.X(u.x) - w / 2, this.Y(u.z) - h / 2, w, h); g.globalAlpha = 1 }
    const t = s => () => s, a0 = 0, al = A.under ? .8 : 1; g.globalAlpha = al; // blocks of buildings
    for (const s of [-1, 1]) { const ed = [-40, ...R.cross.filter(c => !c.ghost && armOf(c, s)).flatMap(c => { const A = armOf(c, s); return [c.s + A.o - A.hw - A.fw, c.s + A.o + A.hw + A.fw] }), L + 40]; for (let i = 0; i < ed.length; i += 2) { const a = Math.max(0, ed[i]), b = Math.min(L, ed[i + 1]); if (b - a < 2) continue; g.fillStyle = blk; if (!A.under) { this.poly(a, b, t(s * bl), t(s * (bl + 22))); g.fill() } g.strokeStyle = paper; g.lineWidth = 1.5; for (let k = a + 9; k < b; k += 9 + (k * 7 % 5)) { g.beginPath(); g.moveTo(...this.edgePt(k, s * bl)); g.lineTo(...this.edgePt(k, s * (bl + 22))); g.stroke() } } }
    for (const c of R.cross) if (!c.ghost) for (const s of [-1, 1]) { const A = armOf(c, s); if (!A) continue; for (const [w, col] of [[A.hw + A.fw, TYPES.foot.c], [A.hw, TYPES.lane.c]]) { g.fillStyle = col; g.beginPath(); for (const [e, x] of [[-1, bl], [-1, bl + 34], [1, bl + 34], [1, bl]]) g.lineTo(...this.edgePt(c.s + A.o + e * w + A.k * (x - bl), s * x)); g.fill() } }
    g.fillStyle = TYPES.lane.c; this.poly(0, L, t(-bl), t(bl)); g.fill();
    for (let i = 0; i < R.breaks.length - 1; i++) {
      const a = Math.max(0, R.breaks[i]), b = Math.min(L, R.breaks[i + 1]); if (b - a < .05) continue; const m = (a + b) / 2, jn = R.cross.some(c => Math.abs(m - c.s) < c.hw), T = R.layout(m), at = (s, k) => R.layout(Math.min(b - .001, Math.max(a + .001, s)))[k];
      T.forEach((q, k) => { if (jn && q.t !== 'bike' && q.t !== 'bus') return; g.fillStyle = TYPES[q.t].c; this.poly(a, b, s => at(s, k).x0, s => at(s, k).x1, 2); g.fill(); if (this.z > 2 && !jn) { g.strokeStyle = q.t === 'lane' || q.t === 'bus' ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.16)'; g.lineWidth = 1; g.beginPath(); for (let s = a; s <= b; s += 2) g.lineTo(...this.edgePt(s, at(s, k).x1)); g.stroke() }
        if (!jn && /furn|green|plaza/.test(q.t)) { g.fillStyle = 'rgba(62,112,48,.55)'; for (let s = Math.ceil((a - 2) / 8) * 8 + 2; s < b; s += 8) { if (R.cross.some(c => Math.abs(s - c.s) < c.hw + 7)) continue; const l = at(s, k); g.beginPath(); g.arc(...this.edgePt(s, (l.x0 + l.x1) / 2), Math.max(2, 2.5 * this.z), 0, 7); g.fill() } }
        if (!jn && TYPES[q.t].dir && q.w > 1.2 && b - a > 14) { const l = at(m, k), p = this.edgePt(m, (l.x0 + l.x1) / 2), f = R.path.at(m), an = Math.atan2(f.tz * q.d, f.tx * q.d), r = Math.min(7, q.w * this.z * .28); if (r > 2 && q.t !== 'park') { g.save(); g.translate(...p); g.rotate(an); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.moveTo(r, 0); g.lineTo(-r * .7, r * .7); g.lineTo(-r * .7, -r * .7); g.fill(); g.restore() } } });
    }
    for (const c of R.cross) if (!c.ghost && !c.minor) { g.fillStyle = 'rgba(255,255,255,.85)'; for (const d of [-1, 1]) for (let x = -bl + 5; x < bl - 5; x += 1.3) { const s = c.s + d * (c.hw + 1.9); this.poly(Math.min(s, s + d * 3.2), Math.max(s, s + d * 3.2), t(x), t(x + .6), 4); g.fill() } } g.globalAlpha = 1;
    // handles
    g.font = '600 13px Overpass, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const S = A.sel || {}; g.strokeStyle = acc; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); for (let s = 0; s <= L; s += 3) g.lineTo(...this.edgePt(s, 0)); g.stroke(); g.setLineDash([]);
    A.st.pts.forEach((p, i) => { g.beginPath(); g.arc(this.X(p.x), this.Y(p.z), S.pt === i ? 8 : 6, 0, 7); g.fillStyle = S.pt === i ? acc : '#fff'; g.fill(); g.strokeStyle = acc; g.lineWidth = 2.5; g.stroke() });
    for (const c of R.cross) if (!c.ghost) { const p = this.tagC(c), on = S.cross === c.id, lb = c.name || 'St', w = Math.max(30, g.measureText(lb).width + 14); g.beginPath(); g.roundRect(p[0] - 15, p[1] - 11, w, 22, 4); g.fillStyle = on ? acc : '#1f6b45'; g.fill(); g.fillStyle = '#fff'; g.fillText(lb, p[0] - 15 + w / 2, p[1] + 1) }
    R.secs.forEach((s, i) => { const on = S.sec === s.id, a = this.edgePt(s.s, -bl), b = this.edgePt(s.s, bl), p = this.tag(s); g.strokeStyle = on ? acc : ink; g.lineWidth = on ? 3.5 : 2; g.beginPath(); g.moveTo(...p); g.lineTo(...b); g.stroke(); g.beginPath(); g.arc(p[0], p[1], 14, 0, 7); g.fillStyle = on ? acc : ink; g.fill(); g.fillStyle = on ? '#fff' : css('--panel'); g.fillText(String.fromCharCode(65 + i), p[0], p[1] + 1) });
    const cam = A.camera?.(); if (cam) { const x = this.X(cam.x), y = this.Y(cam.z); g.save(); g.translate(x, y); g.rotate(Math.atan2(cam.dz, cam.dx)); g.fillStyle = 'rgba(240,180,0,.28)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 62, -.45, .45); g.fill(); g.fillStyle = '#f2b705'; g.strokeStyle = '#1d1f20'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 10, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#1d1f20'; g.beginPath(); g.moveTo(6, 0); g.lineTo(-3, 4.5); g.lineTo(-3, -4.5); g.fill(); g.restore() }
    if (this.draft) { const D = this.draft; g.strokeStyle = acc; g.lineWidth = 3; g.beginPath(); D.forEach(p => g.lineTo(this.X(p.x), this.Y(p.z))); if (this.hov) g.lineTo(...this.hov); g.stroke(); for (const p of D) { g.beginPath(); g.arc(this.X(p.x), this.Y(p.z), 6, 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke() } if (D.length && this.hov) { const w = this.inv(...this.hov), q = D.at(-1); this.label(`${Math.hypot(w.x - q.x, w.z - q.z).toFixed(0)} m`, this.hov[0] + 30, this.hov[1] - 16) } }
    else if (/sec|cross|bend/.test(this.tool) && this.hov) { const w = this.inv(...this.hov), q = R.path.nearest(w.x, w.z); if (q.d < 30) { g.strokeStyle = acc; g.lineWidth = 3; g.beginPath(); g.moveTo(...this.edgePt(q.s, -bl)); g.lineTo(...this.edgePt(q.s, bl)); g.stroke(); this.label(`${q.s.toFixed(0)} m`, this.hov[0] + 30, this.hov[1] - 16) } }
    const m = [5, 10, 20, 50, 100].find(v => v * this.z > 60) || 200, x0 = 16, y0 = this.h - 18; g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0 - 5); g.lineTo(x0, y0); g.lineTo(x0 + m * this.z, y0); g.lineTo(x0 + m * this.z, y0 - 5); g.stroke(); this.label(`${m} m`, x0 + m * this.z / 2, y0 - 14);
  }
  label(t, x, y) { const g = this.g, w = g.measureText(t).width + 14; g.fillStyle = css('--panel'); g.beginPath(); g.roundRect(x - w / 2, y - 11, w, 21, 4); g.fill(); g.fillStyle = css('--ink'); g.fillText(t, x, y + 1) }
}
