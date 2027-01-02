// The window's own page: takes the mouse and keys, tells the renderer where the camera is, and shows the pictures it sends back.
import * as T from 'three';
import { Camera } from './js/camera.js';

const canvas = document.getElementById('c');
const how = document.getElementById('how');
const pen = canvas.getContext('2d', { alpha: false });
const ACROSS = 96; // the renderer's coarse map of distances, see NEAR in engine.rs
const DOWN = 64;
let far = null;

class Mover extends Camera {
  /** metres to what is at a place on screen, from the map of distances that came with the last picture */
  depth(x, y) {
    if (!far) return null;
    const r = this.el.getBoundingClientRect();
    const i = Math.min(ACROSS - 1, Math.max(0, Math.floor(((x - r.left) / r.width) * ACROSS)));
    const j = Math.min(DOWN - 1, Math.max(0, Math.floor(((y - r.top) / r.height) * DOWN)));
    const d = far[j * ACROSS + i];
    return d > 0 ? d : null;
  }
}

// the app's own line to the page is the quickest; a browser that only looks on has to ask
const say = s => (window.ipc ? window.ipc.postMessage(s) : fetch('/say', { method: 'POST', body: s }));
if (location.search.includes('street=')) await (await import('./give.js')).give(new URLSearchParams(location.search), t => (how.textContent = t));

const first = await (await fetch('/first')).json();
const cam = new T.PerspectiveCamera(first.fov, 1, 0.1, 4000);
new T.Matrix4().fromArray(first.world).decompose(cam.position, cam.quaternion, cam.scale);
const middle = cam.position.clone();
const view = {
  cam,
  S: { L: 0, path: { pos: () => [middle.x, middle.z] } },
  H: () => 0,
  out: { boxes: [] },
};
const ctl = new Mover(view, canvas);
ctl.target.copy(cam.position).addScaledVector(cam.getWorldDirection(new T.Vector3()), 20);
const start = [cam.position.clone(), ctl.target.clone()];
ctl.home = () => {
  cam.position.copy(start[0]);
  ctl.target.copy(start[1]);
};

let note = ''; // shown for a while in place of how far the picture is
let told = '';
function tell() {
  const k = Math.min(1, Math.sqrt(2.1e6 / (canvas.clientWidth * canvas.clientHeight * devicePixelRatio ** 2)));
  const w = Math.max(64, Math.round(canvas.clientWidth * devicePixelRatio * k));
  const h = Math.max(64, Math.round(canvas.clientHeight * devicePixelRatio * k));
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  const now = JSON.stringify({ world: cam.matrixWorld.elements, fov: cam.fov, w, h });
  if (now !== told) say(now);
  told = now;
}
let was = performance.now();
function turn(t) {
  ctl.update(Math.min(0.1, (t - was) / 1000));
  was = t;
  tell();
  requestAnimationFrame(turn);
}
requestAnimationFrame(turn);

document.getElementById('save').onclick = async () => {
  note = await (await fetch('/save')).text();
  how.textContent = note;
  setTimeout(() => (note = ''), 6000);
};

let seq = 0;
for (;;) {
  const r = await fetch(`/picture?after=${seq}`).catch(() => null);
  if (!r?.ok) {
    await new Promise(f => setTimeout(f, 300));
    continue;
  }
  const b = await r.arrayBuffer();
  if (b.byteLength < 24) continue; // nothing new yet
  const [n, w, h, samples, ms, still] = new Uint32Array(b, 0, 6);
  seq = n;
  far = new Float32Array(b, 24, ACROSS * DOWN);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  pen.putImageData(new ImageData(new Uint8ClampedArray(b, 24 + ACROSS * DOWN * 4, w * h * 4), w, h), 0, 0);
  how.textContent = note ? note : still ? (samples >= 160 ? 'Finished picture' : `Sharpening, ${samples} of 160`) : `${Math.round(1000 / Math.max(1, ms))} pictures a second`;
}
