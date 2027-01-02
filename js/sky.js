// The sky: scattered sunlight, and clouds marched through a slab of air with real heights and distances, so they shrink, flatten and
// pale towards the horizon. One description serves the live view, the light in path-traced pictures, and the sky seen behind the street.
import * as T from 'three';
import { skyTint } from './golden.js';
const RE = 6360e3, RA = 6420e3, BR = [5.8e-6, 13.5e-6, 33.1e-6], OZ = [.65e-6, 1.881e-6, .085e-6], E = 20;
const top = (y, dy) => { const b = y * dy, c = y * y - RA * RA; return -b + Math.sqrt(Math.max(0, b * b - c)) };
function depth(h, mu) { // air and haze from height h along a direction with cosine mu
  const y = RE + h, l = top(y, mu), n = 12, o = [0, 0]; for (let i = 0; i < n; i++) { const t = (i + .5) / n * l, q = Math.sqrt(y * y + t * t + 2 * y * t * mu) - RE; o[0] += Math.exp(-q / 8000); o[1] += Math.exp(-q / 1200) } return [o[0] * l / n, o[1] * l / n] }
// the same, towards the sun, from a table worked out once: 48 heights by 48 angles, kept as logarithms
let TAB; const NH = 48, NM = 48, MU = -.05;
function depthT(h, mu, o) {
  if (!TAB) { TAB = new Float64Array(NH * NM * 2); for (let i = 0; i < NH; i++) for (let j = 0; j < NM; j++) { const d = depth((i / (NH - 1)) ** 2 * 6e4, MU + (1 - MU) * (j / (NM - 1)) ** 2); TAB[(i * NM + j) * 2] = Math.log(d[0] + 1e-9); TAB[(i * NM + j) * 2 + 1] = Math.log(d[1] + 1e-9) } }
  const x = Math.sqrt(Math.min(1, Math.max(0, h) / 6e4)) * (NH - 1), y = Math.sqrt(Math.min(1, Math.max(0, (mu - MU) / (1 - MU)))) * (NM - 1), i = Math.min(NH - 2, x | 0), j = Math.min(NM - 2, y | 0), a = x - i, b = y - j, q = (i * NM + j) * 2;
  for (let k = 0; k < 2; k++) o[k] = Math.exp((TAB[q + k] * (1 - b) + TAB[q + 2 + k] * b) * (1 - a) + (TAB[q + NM * 2 + k] * (1 - b) + TAB[q + NM * 2 + 2 + k] * b) * a); return o }
const pass = (d, haze) => [0, 1, 2].map(k => Math.exp(-(BR[k] * d[0] + OZ[k] * d[0] * .9 + 4.4e-6 * haze * d[1])));
/** daylight from a clear sky in direction d (unit, y up), sun towards s */
const DS = [0, 0];
export function clear(d, s, haze, o) {
  const g = .76, mu = Math.max(.004, d[1]), y = RE + 10, l = top(y, mu), c = d[0] * s[0] + d[1] * s[1] + d[2] * s[2], pr = .0597 * (1 + c * c), pm = .0796 * (1 - g * g) * 1.5 * (1 + c * c) / ((2 + g * g) * (1 + g * g - 2 * g * c) ** 1.5) * 2; let a = 0, b = 0; const n = 16, S = [0, 0, 0];
  for (let q = 0; q < n; q++) { const t0 = (q / n) ** 2 * l, t1 = ((q + 1) / n) ** 2 * l, t = (t0 + t1) / 2, dt = t1 - t0, ht = Math.sqrt(y * y + t * t + 2 * y * t * mu) - RE, er = Math.exp(-ht / 8000) * dt, em = Math.exp(-ht / 1200) * dt; a += er / 2; b += em / 2; const ms = Math.max(-.05, (t * mu + y) / (RE + ht) * s[1]), ds = depthT(ht, ms, DS), tr = pass([a + ds[0], b + ds[1]], haze); for (let k = 0; k < 3; k++) S[k] += tr[k] * (BR[k] * er * (pr + .035) + 4e-6 * haze * em * (pm + .02)); a += er / 2; b += em / 2 }
  const low = Math.exp(-mu * 7); for (let k = 0; k < 3; k++) o[k] = S[k] * E * (1 - low * [.34, .24, .1][k]) } // the ground below takes some of the light, red first
/** After dark, on the scale in glow.js. Dusk: sun about 4 degrees down, the ground receives about 12 lux, nearly all of it blue from
    overhead, with a narrow warm band where the sun went. Night: about 0.15 lux from the glow of the city, a hundredth of the lamplight. */
function dim(d, s, dusk, o) {
  const y = Math.max(0, d[1]), c = (d[0] * s[0] + d[2] * s[2]) / (Math.hypot(d[0], d[2]) * Math.hypot(s[0], s[2]) || 1);
  if (dusk) { const e = Math.exp(-y * 2.6), g = Math.exp(-y / .085) * (.12 + .88 * ((1 + c) / 2) ** 2), m = Math.exp(-y / .15) * ((1 + c) / 2) ** 2, b = Math.exp(-(((y - .1) / .07) ** 2)) * ((1 - c) / 2) ** 2; for (let k = 0; k < 3; k++) o[k] = [.034, .07, .175][k] * (1 - e) + [.055, .085, .165][k] * e + [.85, .29, .055][k] * g + [.2, .085, .05][k] * m + [.07, .03, .03][k] * b }
  else { const e = Math.exp(-y * 5.5); for (let k = 0; k < 3; k++) o[k] = [.0011, .0017, .0034][k] * (1 - e) + [.0172, .0162, .0165][k] * e } }

const VS = 'out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export const NOISE = `in vec2 u;out vec4 o;uniform float z;precision highp float;
vec3 h3(ivec3 p,int n){p=((p%n)+n)%n;uvec3 q=uvec3(p)*uvec3(1597334673u,3812015801u,2798796415u);uint x=(q.x^q.y^q.z);return vec3(uvec3(x*1597334673u,x*3812015801u,x*2798796415u)>>8)/16777216.;}
float worley(vec3 x,int n){x*=float(n);ivec3 i=ivec3(floor(x));vec3 f=fract(x);float d=1.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){ivec3 g=ivec3(a,b,c);vec3 r=vec3(g)+h3(i+g,n)-f;d=min(d,dot(r,r));}return 1.-sqrt(d);}
float perlin(vec3 x,int n){x*=float(n);ivec3 i=ivec3(floor(x));vec3 f=fract(x),w=f*f*f*(f*(f*6.-15.)+10.);float v[8];for(int k=0;k<8;k++){ivec3 g=ivec3(k&1,(k>>1)&1,k>>2);v[k]=dot(normalize(h3(i+g,n)-.5),f-vec3(g));}
 return mix(mix(mix(v[0],v[1],w.x),mix(v[2],v[3],w.x),w.y),mix(mix(v[4],v[5],w.x),mix(v[6],v[7],w.x),w.y),w.z);}
void main(){vec3 p=vec3(u,z);float a=0.,k=.5;int n=4;for(int i=0;i<4;i++){a+=perlin(p,n)*k;k*=.5;n*=2;}a=clamp(a*1.1+.5,0.,1.);
 float w=worley(p,4)*.625+worley(p,8)*.25+worley(p,16)*.125,d=worley(p,6)*.6+worley(p,12)*.27+worley(p,24)*.13;o=vec4(clamp((a-(1.-w)*.55)/(1.-(1.-w)*.55),0.,1.),d,a,1.);}`;
const SKY = `precision highp float;precision highp sampler3D;in vec2 u;out vec4 o;uniform sampler3D N;uniform sampler2D C;uniform vec3 S,sunE,ambT,ambB,cx,cy,cz;uniform float cover,seed,under,amb0;uniform vec3 tint,rim;uniform vec2 jit;uniform int mode;
const float B=1.05,H=3.3,R=6360.;
vec3 air(vec3 d){return texture(C,vec2(atan(d.z,d.x)/6.2831853+.5,.5/48.+sqrt(max(d.y,0.))*47./48.)).rgb;}
// a camera holds the sky darker and bluer than it lights the street: only the sky that is looked at is tinted, never the light from it, and not the glare round the sun
vec3 seenAir(vec3 d){vec3 c=air(d);return c*mix(mix(rim,tint,smoothstep(0.,.42,d.y))*mix(1.,.86,smoothstep(.1,.6,d.y)),vec3(1.),smoothstep(1.6,6.,dot(c,vec3(.2126,.7152,.0722))));}
float remap(float x,float a,float b){return clamp((x-a)/(b-a),0.,1.);}
// heaps of cumulus: cover says how tall a cloud may grow here, so each one is a dome on a flat base, and round billows of three sizes push its skin outwards
float den(vec3 p,float h,bool fine){if(h<=0.)return 0.;vec2 w=p.xz+vec2(seed*13.,seed*7.);float m=texture(N,vec3(w*.021,.31)).b*.2+texture(N,vec3(w.yx*.0073+.4,.77)).b*.15+texture(N,vec3(w*.07,.57)).b*.65;float c=(m-.5)*3.6+cover-.78;if(c<=-.3)return 0.;
 float f=c-h*1.25-.12*smoothstep(.06,0.,h);if(!fine)return f+.34;if(f<-.34)return 0.;vec3 q=vec3(w.x*.83-w.y*.56,p.y,w.x*.56+w.y*.83)/4.1;
 float b=texture(N,q*1.3).g*.5+texture(N,q*3.7+.17).g*.3+texture(N,q*11.3).g*.2;return clamp((f+(b-.5)*mix(.45,1.2,smoothstep(-.28,.12,c)))*4.,0.,1.)*smoothstep(0.,.02,h);}
float hg(float c,float g){return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.0796;}
float slab(float y,float mu,float a){float b=(R+y)*mu;return -b+sqrt(b*b+(a-y)*(2.*R+a+y));}
vec3 sky(vec3 d,float dither){vec3 bg=seenAir(d);float mu=max(d.y,.0);float c=dot(d,S);
 {float t=slab(0.,mu,8.5);vec2 w=(d*t).xz*.011;float a=texture(N,vec3(w.x*1.9+w.y*.4,w.y*.55,.13)).b,f=texture(N,vec3(w.x*7.+w.y*2.,w.y*1.6,.6)).b;float k=smoothstep(.52,.76,a*.7+f*.3)*.6*smoothstep(.03,.2,mu);bg=mix(bg,sunE*(.1+.22*hg(c,.6))+ambT*.8,k);} // high thin cloud
 if(d.y<.012)return bg;
 float t=slab(0.,mu,B),t1=min(slab(0.,mu,H),60.),T=1.,far=0.,fw=0.;vec3 L=vec3(0.);float ds=.05+t*.018;t+=ds*dither;
 int in_=0;for(int i=0;i<300;i++){if(t>t1||T<.01)break;ds=(.045+t*.018)*(in_>0?.16:1.);vec3 p=d*t;float y=p.y+dot(p.xz,p.xz)/(2.*R),h=(y-B)/(H-B);p.y=y;float k=den(p,h,in_>0);if(k>0.){if(in_==0){t-=ds*.9;in_=9;continue;}in_=9;}else in_=max(in_-1,0);
  if(k>0.){float x=k*45.,ta=0.,s=.045;vec3 q=p;for(int j=0;j<5;j++){q+=S*s;float hh=(q.y-B)/(H-B);if(hh>1.)break;ta+=den(q,hh,true)*45.*s;s*=1.9;}
   float v=0.,a=1.,bb=1.,g=.72;for(int j=0;j<4;j++){v+=a*exp(-ta*bb)*mix(hg(c,g),hg(c,-.2*g),.35);a*=.5;bb*=.34;g*=.55;}
   vec3 l=sunE*v*2.1*(1.-.55*exp(-k*9.))+mix(ambB*.8,ambT*.85,smoothstep(-.05,.8,h))*mix(amb0,1.05,min(1.,h*2.2));float e=exp(-x*ds);L+=T*(1.-e)*l;far+=t*T*(1.-e);fw+=T*(1.-e);T*=e;}
  t+=ds;}
 if(fw<=.002)return bg;vec3 cl=L/fw;cl=mix(bg,cl,exp(-far/fw/50.));return mix(bg,cl,(1.-T)*smoothstep(.012,.05,d.y));}
void main(){vec2 v=u+jit;vec3 d;if(mode==0){float a=(v.x-.5)*6.2831853,y=clamp(v.y,0.,1.);y*=y;d=vec3(cos(a)*sqrt(1.-y*y),y,sin(a)*sqrt(1.-y*y));}
 else if(mode==1){float a=(v.x-.5)*6.2831853,t=(v.y-.5)*3.14159265;d=vec3(cos(a)*cos(t),sin(t),sin(a)*cos(t));}
 else d=normalize(cz+cx*(v.x*2.-1.)+cy*(v.y*2.-1.));
 float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+jit*vec2(5113.,7919.)*17.,vec2(.06711056,.00583715))));float dn=d.y;if(dn<0.)d=normalize(vec3(d.x,0.,d.z));vec3 c=sky(d,n);if(dn<0.)c*=1.-under*smoothstep(0.,.12,-dn);o=vec4(c,1.);}`;

export class Sky {
  constructor(R) {
    this.R = R; this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc = new T.Scene(); this.sc.add(this.q); this.cam = new T.Camera();
    const n = 96, rt = new T.WebGL3DRenderTarget(n, n, n, { depthBuffer: false }), t = this.N = rt.texture; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; this.noise = rt;
    const m = new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: { z: { value: 0 } }, vertexShader: VS, fragmentShader: NOISE }); this.grow = () => { this.grow = null; for (let i = 0; i < n; i++) { m.uniforms.z.value = (i + .5) / n; this.pass(m, rt, i) } m.dispose() };
   
    const v3 = () => ({ value: new T.Vector3() }); this.u = { N: { value: t }, C: { value: null }, S: v3(), sunE: v3(), ambT: v3(), ambB: v3(), cx: v3(), cy: v3(), cz: v3(), cover: { value: .5 }, seed: { value: 1 }, under: { value: .65 }, amb0: { value: .3 }, tint: v3(), rim: v3(), jit: { value: new T.Vector2() }, mode: { value: 0 } };
    this.m = new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, uniforms: this.u, vertexShader: VS, fragmentShader: SKY });
    this.float = R.extensions.has('EXT_color_buffer_float') ? T.FloatType : T.HalfFloatType;
  }
  keep(f) { const R = this.R, t = R.getRenderTarget(), a = R.autoClear, m = R.toneMapping, x = R.xr?.enabled, c = R.getClearAlpha(), s = R.shadowMap.autoUpdate; R.autoClear = false; R.toneMapping = T.NoToneMapping; R.shadowMap.autoUpdate = false; try { f(R) } finally { R.setRenderTarget(t); R.autoClear = a; R.toneMapping = m; R.shadowMap.autoUpdate = s; R.setClearAlpha(c) } }
  pass(m, rt, layer = 0) { this.q.material = m; this.R.setRenderTarget(rt, layer); this.R.render(this.sc, this.cam) }
  /** sun = direction to the sun, tod = day, dusk or night, cover 0 to 1. Brightness is in the units path-traced pictures use. */
  set({ sun, tod = 'day', cover = .5, haze = 1.6, strength = .5, seed = 1 }) {
    const key = [...sun, tod, cover, haze, strength, seed].join(); if (key === this.key) return this; this.key = key;
    const s = new T.Vector3(...sun).normalize(), a = s.toArray(), day = tod === 'day', W = 96, H = 48, D = new Float32Array(W * H * 4), o = [0, 0, 0], zen = [0, 0, 0], edge = this.edge = [0, 0, 0], u = this.u;
    for (let j = 0; j < H; j++) { const y = (j / (H - 1)) ** 2, r = Math.sqrt(1 - y * y); for (let i = 0; i < W; i++) { const p = ((i + .5) / W - .5) * 2 * Math.PI, d = [Math.cos(p) * r, y, Math.sin(p) * r]; day ? clear(d, a, haze, o) : dim(d, a, tod === 'dusk', o); for (let k = 0; k < 3; k++) { D[(j * W + i) * 4 + k] = o[k]; if (j > 2 && j < 7) edge[k] += o[k] / 4 / W; if (j > H - 9) zen[k] += o[k] / 8 / W } D[(j * W + i) * 4 + 3] = 1 } }
    u.C.value?.dispose(); const t = u.C.value = new T.DataTexture(D, W, H, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; t.needsUpdate = true; this.R.extensions.has('OES_texture_float_linear');
    const sunT = this.sunT = pass(depth(1500, Math.max(.01, s.y)), haze), set = (q, f) => q.value.set(f(0), f(1), f(2)); this.sun = s; this.tod = tod; this.haze = haze; this.strength = strength;
    if (day) { set(u.sunE, k => E * strength * sunT[k]); set(u.ambT, k => zen[k] * 1.1 + .25 * E * strength * sunT[k] * .2); set(u.ambB, k => (zen[k] * .5 + E * strength * sunT[k] * Math.max(.1, s.y) * .16 / Math.PI) * .9); u.S.value.copy(s) }
    else { const k = tod === 'dusk'; u.S.value.set(s.x, 0, s.z).normalize().setY(k ? .05 : .3).normalize(); set(u.sunE, i => k ? [.95, .31, .13][i] : 0); set(u.ambT, i => zen[i] * (k ? .95 : 1.1)); set(u.ambB, i => k ? zen[i] * .55 + [.012, .008, .006][i] : [.0196, .0182, .0178][i]) }
    u.cover.value = cover; u.seed.value = seed; u.under.value = day ? .65 : .85; u.amb0.value = day ? .52 : .3; return this;
  }
  draw(rt, mode, n, cam, rows) { // n passes, each a fraction of a pixel apart; rows = only this band
    const u = this.u; u.mode.value = mode; const [high, low] = mode === 1 || this.tod !== 'day' ? [[1, 1, 1], [1, 1, 1]] : skyTint(this.sun.y); u.tint.value.set(...high); u.rim.value.set(...low); if (cam) { const t = Math.tan(cam.fov * Math.PI / 360), [x, y, z] = [0, 1, 2].map(i => new T.Vector3().setFromMatrixColumn(cam.matrixWorld, i)); u.cx.value.copy(x).multiplyScalar(t * cam.aspect); u.cy.value.copy(y).multiplyScalar(t); u.cz.value.copy(z).negate() }
    const gl = this.R; this.keep(() => { this.grow?.(); gl.setClearColor(0, 0); this.m.blendSrc = T.ConstantAlphaFactor; this.m.blendAlpha = 1 / n; const h = rt.height, b = rows || [0, h], st = 64; if (!rows || !rows[0]) { rt.scissorTest = false; gl.setRenderTarget(rt); gl.clear(true, false, false) } rt.scissorTest = true; for (let y = b[0]; y < b[1]; y += st) { rt.scissor.set(0, y, rt.width, Math.min(st, b[1] - y)); for (let i = 0; i < n; i++) { u.jit.value.set(((i * .7549 + .25) % 1 - .5) / rt.width, ((i * .5698 + .25) % 1 - .5) / rt.height); this.pass(this.m, rt) } if (!rows) gl.getContext().flush() } rt.scissorTest = false });
  }
  target(w, h, type = this.float) { const rt = new T.WebGLRenderTarget(w, h, { type, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); rt.texture.wrapS = T.RepeatWrapping; return rt }
  read(rt) { const { width: w, height: h } = rt, n = w * h * 4; if (rt.texture.type === T.FloatType) { const a = new Float32Array(n); this.R.readRenderTargetPixels(rt, 0, 0, w, h, a); return a } const a = new Uint16Array(n); this.R.readRenderTargetPixels(rt, 0, 0, w, h, a); return Float32Array.from(a, T.DataUtils.fromHalfFloat) }
  /** the whole sky as a light, with the sun in it, size degrees across: twice the real one, so shadows stay soft but a pole still throws one */
  light(w = globalThis.skyWidth || 2048, size = 1.2) {
    const h = w / 2, rt = this.target(w, h); this.draw(rt, 1, 1); const D = this.read(rt); rt.dispose();
    // A camera set for sunlight still shows clear-sky shade about twice as blue as red, not four times: the eye expects that too.
    if (this.tod === 'day') for (let i = 0; i < D.length; i += 4) { const l = D[i] * .2126 + D[i + 1] * .7152 + D[i + 2] * .0722; for (let k = 0; k < 3; k++) D[i + k] = l + (D[i + k] - l) * .64 }
    if (this.tod === 'day') { const s = this.sun, sunT = pass(depth(10, Math.max(.01, s.y)), this.haze), r = Math.max(size * Math.PI / 360, 5 / w), cr = Math.cos(r), J = (Math.asin(s.y) / Math.PI + .5) * h, hit = []; let om = 0; for (let j = Math.max(0, J - r * h | 0); j < Math.min(h, J + r * h + 2); j++) { const t = ((j + .5) / h - .5) * Math.PI; for (let i = 0; i < w; i++) { const p = ((i + .5) / w - .5) * 2 * Math.PI; if (Math.cos(p) * Math.cos(t) * s.x + Math.sin(t) * s.y + Math.sin(p) * Math.cos(t) * s.z > cr) { hit.push((j * w + i) * 4); om += Math.cos(t) * (2 * Math.PI / w) * (Math.PI / h) } } } for (const q of hit) for (let k = 0; k < 3; k++) D[q + k] += E * sunT[k] * this.strength / om }
    const t = new T.DataTexture(D, w, h, T.RGBAFormat, T.FloatType); t.mapping = T.EquirectangularReflectionMapping; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; t.needsUpdate = true; return t;
  }
  /** what a camera sees of the sky, handed over row by row: each(y, rgba), y counted from the top */
  rows(cam, W, H, each, n = 4) {
    const rt = this.target(W, H), float = rt.texture.type === T.FloatType, some = 64, raw = new (float ? Float32Array : Uint16Array)(W * some * 4);
    this.draw(rt, 2, n, cam);
    for (let b = 0; b < H; b += some) {
      const h = Math.min(some, H - b);
      this.R.readRenderTargetPixels(rt, 0, b, W, h, raw);
      const a = float ? raw : Float32Array.from(raw, T.DataUtils.fromHalfFloat);
      for (let y = 0; y < h; y++) each(H - 1 - b - y, a.subarray(y * W * 4, (y + 1) * W * 4));
    }
    rt.dispose();
  }
  /** what a camera sees of the sky: W x H x rgba, top row first */
  seen(cam, W, H, n = 4) { const rt = this.target(W, H); this.draw(rt, 2, n, cam); const a = this.read(rt), o = new Float32Array(a.length), l = W * 4; rt.dispose(); for (let y = 0; y < H; y++) o.set(a.subarray((H - 1 - y) * l, (H - y) * l), y * l); return o }
}
