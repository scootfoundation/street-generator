// The shade under vehicles in the live view. Hardly any light from the sky gets beneath a car, and without that the road
// runs on pale right under it and the car seems to float. Traced pictures work this out for themselves, so it is not in them.
import * as T from 'three';

const PAST = 0.55; // how far the shade reaches beyond the body, in metres
const FAR = 120;
const LIFT = 0.018;

const material = () =>
  new T.ShaderMaterial({
    uniforms: { k: { value: 1 } },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: `attribute vec4 half_;varying vec2 p,h,w;
void main() {
  h = half_.xy;
  w = half_.zw;
  p = position.xz * 2. * (h + ${PAST.toFixed(2)});
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(p.x, position.y, p.y, 1.);
}`,
    // dark under the body, fading past its edge, and darkest where the tyres touch the road
    fragmentShader: `uniform float k;
varying vec2 p,h,w;
void main() {
  vec2 q = abs(p) - h + .35;
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
  float a = 1. - smoothstep(-.25, .35 + ${PAST.toFixed(2)}, d);
  vec2 t = vec2(abs(p.x) - h.x + .14, min(abs(p.y - w.x), abs(p.y - w.y)));
  float tyre = exp(-dot(t * vec2(4.2, 2.6), t * vec2(4.2, 2.6)));
  gl_FragColor = vec4(0., 0., 0., k * (1. - (1. - .88 * pow(a, 1.4)) * (1. - .6 * tyre)));
}`,
  });

/**
 * How far a vehicle reaches to each side and along, from its middle, and where its front and back wheels are.
 * Mirrors stick out, so the width is taken low down.
 */
function halves(parts) {
  const touch = [[], []];
  let x = 0,
    z = 0;
  for (const { g } of parts) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0.7) continue;
      x = Math.max(x, Math.abs(p.getX(i)));
      z = Math.max(z, Math.abs(p.getZ(i)));
      if (p.getY(i) < 0.03) touch[+(p.getZ(i) < 0)].push(p.getZ(i));
    }
  }
  const mid = (l, or) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : or);
  return [x, z, mid(touch[0], z * 0.6), mid(touch[1], -z * 0.6)];
}

export class Undercar {
  constructor(view, max) {
    const g = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, LIFT, 0);
    this.view = view;
    this.size = {};
    this.half = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    g.setAttribute('half_', this.half);
    this.im = new T.InstancedMesh(g, material(), Math.max(1, max));
    this.im.frustumCulled = false;
    this.im.renderOrder = 1;
    this.im.userData.liveOnly = true; // trace.js leaves it out
    this.im.onBeforeRender = () => {
      this.im.material.uniforms.k.value = view.rendering ? 0 : 1;
      this.im.material.uniformsNeedUpdate = true;
    };
    this.m = new T.Matrix4();
    view.world.add(this.im);
  }
  begin() {
    this.im.count = 0;
    this.im.visible = false;
  }
  /** shade under a vehicle of this kind that stands at matrix e */
  add(k, e) {
    const c = this.view.cam.position;
    if (this.im.count >= this.half.count) return;
    if (Math.hypot(e[12] - c.x, e[14] - c.z) > FAR) return;
    const [x, z, front, back] = (this.size[k] ||= halves(this.view.props[k] || []));
    if (x < 0.5) return; // bicycles
    this.half.setXYZW(this.im.count, x, z, front, back);
    this.im.setMatrixAt(this.im.count++, this.m.fromArray(e));
  }
  end() {
    this.im.visible = this.im.count > 0;
    this.im.instanceMatrix.needsUpdate = true;
    this.half.needsUpdate = true;
  }
}
