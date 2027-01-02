// Finished pictures of a View. The app's Render button and trace.html both come through traced(), so a picture is
// made the same way everywhere. Anything a picture needs belongs here or in trace.js, never in a page.
import * as T from 'three';
import { CREDIT } from './places/valley-road-map.js';
import { skyRadiance } from './gi.js';
import { clearFor } from './vista.js';
import { roomFor } from './elbow-room.js';
import { siteOf } from './real/landmarks.js';
import { surveyed } from './around/survey.js';
import { open, shut } from './lapse.js';
import { short } from './spare.js';
import { timeFor } from './golden.js';

/** strength of the sun and of the sky in the live view and in averaged pictures */
export const SUN = 4.5, SKY = 1.3;

/** map data credit, on pictures of streets laid out from OpenStreetMap */
export function credit(view, cv, W, H) { if (!view.S.st.lots && !view.S.geo && !view.S.sky?.length) return cv; const credit = CREDIT + (!view.G?.real ? '' : view.S.geo ? '. Heights: Terrain Tiles' : '. Heights © LINZ, CC BY 3.0 NZ' + (surveyed(siteOf(view.S.st)) ? '. Roofs and trees © LINZ, Auckland Council, CC BY 4.0' : '')), k = document.createElement('canvas'); k.width = W; k.height = H; const g = k.getContext('2d'), z = Math.max(11, Math.round(W / 110)); g.drawImage(cv, 0, 0, W, H); g.font = `600 ${z}px Overpass, sans-serif`; g.textAlign = 'right'; const w = g.measureText(credit).width; g.fillStyle = 'rgba(255,255,255,.72)'; g.fillRect(W - w - z * 1.2, H - z * 1.8, w + z * 1.2, z * 1.8); g.fillStyle = '#222'; g.fillText(credit, W - z * .6, H - z * .6); return k; }

/** the same shape, no wider than most */
const within = (w, h, most) => ({ width: Math.min(w, most), height: Math.round(h * Math.min(1, most / w)) });

/** give the picture its own shape (width over height), whatever shape the view on screen is. Returns a way back */
function frameTo(view, shape, fov) {
  const c = view.cam, was = [c.aspect, c.fov];
  if (shape) {
    c.aspect = shape;
    if (fov || shape > 1) c.fov = fov || view.wide || 45;
    c.updateProjectionMatrix();
  }
  return () => {
    [c.aspect, c.fov] = was;
    c.updateProjectionMatrix();
  };
}

/**
 * Picture by path tracing: real light bounces, on graphics cards with WebGPU.
 * shape is width over height; height in pixels gives it instead. fov keeps that lens whatever the shape.
 * people: a long exposure of people only, by its name in lapse.js. Any other option goes to trace(). done(r) sees the raw result before it is thrown away.
 */
export async function traced(view, { width: wide = 2400, height, samples = 128, shutter = 0, tod = 'day', shape, fov, people, on, done, ...rest }) {
  const { trace } = await import('./trace.js');
  const t0 = performance.now(), fine0 = view.fine;
  const time = timeFor(view, tod);
  const back = frameTo(view, height ? wide / height : shape, fov);
  const W = Math.round(wide), H = height || Math.round(wide / view.cam.aspect);
  view.rendering = false;
  view.stop = false;
  view.fine = 2.2; // every shape in full
  clearFor(view); // no bus or truck beside the camera hiding the street
  roomFor(view);
  open(view, people, samples);
  view.placeMoving();
  view.rendering = true;
  view.cull();
  try {
    const o = { ...rest, samples, shutter, tod: time.tod, stop: () => view.stop, on };
    let lite = short(),
      r;
    try {
      r = await trace(view, { ...o, width: W, height: H, lite });
    } catch (e) {
      if (lite || view.stop) throw e;
      console.warn('Trying again with less memory:', e);
      lite = true;
      r = await trace(view, { ...o, ...within(W, H, 1600), lite });
    }
    const c = document.createElement('canvas');
    const { width, height } = r.image;
    c.width = width;
    c.height = height;
    c.getContext('2d').putImageData(r.image, 0, 0);
    done?.(r);
    const blob = await new Promise(f => credit(view, c, width, height).toBlob(f, 'image/png'));
    return { blob, W: width, H: height, n: samples, lite, secs: (performance.now() - t0) / 1000, times: r.times, exposure: r.exposure };
  } finally {
    back();
    shut(view);
    view.fine = fine0;
    view.rendering = false;
    time.putBack();
    view.clock.getDelta();
    view.cull();
    view.moved = true;
  }
}

/** picture by averaging many lighting samples, for browsers that cannot path trace */
export async function averaged(view, { width = 2400, samples = 320, shape, people, on }) {
  const back = frameTo(view, shape), R = view.R, cam = view.cam, asp = cam.aspect, W = Math.round(width), H = Math.round(width / asp), old = R.getPixelRatio(); view.rendering = false; view.stop = false; const fine0 = view.fine; view.fine = 2.2; R.shadowMap.autoUpdate = true; clearFor(view); roomFor(view); open(view, people, samples); view.placeMoving(); view.rendering = true; view.cull();
  R.setPixelRatio(1); R.setSize(W, H, false); const opt = { type: T.HalfFloatType, depthBuffer: true }, hdr = new T.WebGLRenderTarget(W, H, opt), ft = R.extensions.has('EXT_color_buffer_float') ? T.FloatType : T.HalfFloatType, acc = [0, 1].map(() => new T.WebGLRenderTarget(W, H, { type: ft, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }));
  const q = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); q.frustumCulled = false; qs.add(q); const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const mix = new T.ShaderMaterial({ depthTest: false, uniforms: { a: { value: null }, b: { value: hdr.texture }, k: { value: 1 } }, vertexShader: vs, fragmentShader: 'varying vec2 u;uniform sampler2D a,b;uniform float k;void main(){gl_FragColor=mix(texture2D(a,u),min(texture2D(b,u),vec4(9.)),k);}' });
  const show = new T.ShaderMaterial({ depthTest: false, uniforms: { a: { value: null }, px: { value: new T.Vector2(1 / W, 1 / H) } }, vertexShader: vs, fragmentShader: `varying vec2 u;uniform sampler2D a;uniform vec2 px;void main(){vec3 c=texture2D(a,u).rgb;vec3 b=vec3(0.);float t=0.;for(int i=0;i<40;i++){float f=float(i),r=sqrt(f+.5)*2.6,an=f*2.4;float w=exp(-f*.06);vec3 h=min(max(texture2D(a,u+vec2(cos(an),sin(an))*r*px).rgb-1.1,0.),1.5);b+=mix(vec3(dot(h,vec3(.33))),h,.5)*w;t+=w;}c+=b/t*.35;c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.06);vec2 v=u-.5;c*=1.-dot(v,v)*.28;gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
  const halt = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b) } return r }, [ctr, rad] = view.focus(), t0 = performance.now(), up = new T.Vector3(0, 1, 0), sd = new T.Vector3(), tm = new T.Vector3(), bt = new T.Vector3(); tm.crossVectors(view.sunDir, up).normalize(); bt.crossVectors(tm, view.sunDir); view.sky.visible = true; if (view.skyWant) view.sunRest(); view.bounceStep(1e9); view.sun.intensity = SUN; view.gi.giK.value = 0; view.hemi.intensity = .05; let last = 0, n = 0;
  for (let i = 0; i < samples && !view.stop; i++) {
    cam.setViewOffset(W, H, halt(i + 1, 2) - .5, halt(i + 1, 3) - .5, W, H);
    const r = Math.sqrt(halt(i + 1, 5)) * .042, a = halt(i + 1, 7) * 6.2832; sd.copy(view.sunDir).addScaledVector(tm, Math.cos(a) * r).addScaledVector(bt, Math.sin(a) * r).normalize(); view.aimLight(view.sun, sd, ctr, rad);
    const y = .03 + .97 * halt(i + 1, 2), ph = halt(i + 1, 3) * 6.2832, c = Math.sqrt(1 - y * y), d = new T.Vector3(c * Math.cos(ph), y, c * Math.sin(ph)); view.aimLight(view.sky, d, ctr, rad * 1.1); const s8 = Math.max(0, d.dot(view.sunDir)) ** 4 * .25, c3 = skyRadiance(y, view.warm), L = SKY * 6.2832; view.sky.color.setRGB(c3[0] + s8, c3[1] + s8 * .85, c3[2] + s8 * .6); view.sky.intensity = L;
    if (view.lapse) { view.lapse.at(i); view.placeMoving() }
    R.setRenderTarget(hdr); R.render(view.scene, cam); mix.uniforms.a.value = acc[i % 2].texture; mix.uniforms.k.value = 1 / (i + 1); q.material = mix; R.setRenderTarget(acc[(i + 1) % 2]); R.render(qs, qc); R.setRenderTarget(null); n = i + 1;
    if (i === samples - 1 || performance.now() - last > 350) { q.material = show; show.uniforms.a.value = acc[(i + 1) % 2].texture; R.render(qs, qc); R.getContext().finish(); last = performance.now(); on?.(n / samples, (last - t0) / 1000); await new Promise(r => setTimeout(r)) }
  }
  q.material = show; show.uniforms.a.value = acc[n % 2].texture; R.render(qs, qc); cam.clearViewOffset(); back(); const cv = credit(view, R.domElement, W, H); const blob = await new Promise(r => cv.toBlob(r, 'image/png')); for (const x of [hdr, ...acc, mix, show, q.geometry]) x.dispose(); shut(view); view.fine = fine0; R.setPixelRatio(old); view.w = 0; view.rendering = false; view.clock.getDelta(); view.resize(); view.cull(); view.moved = true; return { blob, W, H, secs: (performance.now() - t0) / 1000, n };
}
