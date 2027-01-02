// The 3D view. Live mode is a light real-time picture; render() is a slow, separate step that
// averages hundreds of lighting samples (sun disc + sky from all directions) for a finished still.
import * as T from 'three';
import './view/shading.js';
import { Camera } from './camera.js';
import { carModels } from './carmodels.js';
import { drawnTextures, streetProps } from './early.js';
import { lampUniforms } from './litlive.js';
import { materials } from './materials.js';
import { objectOf } from './objects.js';
import { SUN, averaged, traced } from './still.js';
import { after, before, shadowed, thin, tris } from './thin.js';
import { truckProps } from './trucks.js';
import { yardProps } from './yard-props.js';
import { building } from './view/build.js';
import { daylight } from './view/daylight.js';
import { looking } from './view/look.js';
import { moving } from './view/moving.js';
import { seen } from './view/seen.js';
import { beyond } from './view/skyline.js';
export { loadAssets } from './view/assets.js';

export class View {
  constructor(canvas, assets) {
    this.as = assets;
    const R = (this.R = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    }));
    R.toneMapping = T.CustomToneMapping;
    R.toneMappingExposure = 1.4;
    R.shadowMap.enabled = true;
    R.shadowMap.type = T.PCFShadowMap;
    this.scene = new T.Scene();
    this.cam = new T.PerspectiveCamera(42, 1, 0.15, 24000);
    this.world = new T.Group();
    this.scene.add(this.world);
    this.scene.fog = new T.FogExp2(0xa3bddb, 0.0015);
    this.ctl = new Camera(this, canvas);
    this.ctl.addEventListener('change', () => {
      this.moved = true;
      this.dome.position.copy(this.cam.position);
    });
    this.sun = new T.DirectionalLight(0xfff0d8, 4.6);
    this.sky = new T.DirectionalLight(0xffffff, 0);
    for (const [l, n] of [
      [this.sun, R.capabilities.maxTextureSize >= 8192 ? 4096 : 2048],
      [this.sky, 2048],
    ]) {
      l.castShadow = true;
      l.shadow.mapSize.set(n, n);
      l.shadow.bias = -0.00012;
      l.shadow.normalBias = 0.07;
      this.scene.add(l, l.target);
    }
    this.sky.visible = false;
    this.hemi = new T.HemisphereLight(0xbfd6f5, 0x9a8f80, 1.7);
    this.scene.add(this.hemi);
    this.skyU = { map: { value: null }, k: { value: 0.5 }, sunDir: { value: new T.Vector3(0, 1, 0) } }; // the live view's sun is .56 of the strength the sky is worked out for
    this.dome = new T.Mesh(
      new T.SphereGeometry(1100, 40, 20),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.skyU,
        vertexShader:
          'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 d;uniform sampler2D map;uniform float k;
      void main(){vec3 v=normalize(d);float a=atan(v.z,v.x)/6.2831853+.5;gl_FragColor=vec4(textureGrad(map,vec2(a,sqrt(max(v.y,0.))),vec2(0.),vec2(0.)).rgb*k*(1.-.65*smoothstep(0.,.12,-v.y)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
      }),
    );
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -1;
    this.scene.add(this.dome);
    this.pm = new T.PMREMGenerator(R);
    this.cubeRT = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: false });
    this.cube = new T.CubeCamera(0.5, 1400, this.cubeRT);
    this.scene.add(this.cube);
    const e3 = new T.Data3DTexture(new Uint16Array(24), 1, 1, 6);
    e3.type = T.HalfFloatType;
    e3.needsUpdate = true;
    this.gi = {
      giSky: { value: e3 },
      giSun: { value: e3 },
      giO: { value: new T.Vector3() },
      giN: { value: new T.Vector3(1, 1, 1) },
      giOut: { value: new T.Vector3(1, 1, 1) },
      giC: { value: 6 },
      giK: { value: 1 },
      giCam: { value: this.cam.matrixWorld },
      giH: { value: null },
      giHr: { value: new T.Vector4(0, 0, 1, 1) },
      giS: this.skyU.sunDir,
      ...lampUniforms(),
    };
    this.tx = drawnTextures();
    this.props = streetProps();
    Object.assign(this.props, carModels(assets.cars));
    Object.assign(this.props, carModels(assets.buses));
    for (const k in this.props) {
      const { shade } = objectOf(k);
      if (shade) for (const p of this.props[k]) p.g.userData.shade = shade;
    }
    truckProps(this.props);
    yardProps(this.props);
    this.propsR = this.props; // solid things only: poles and frames would vanish
    this.mats();
    this.own = new Set();
    this.motion = true;
    this.clock = {
      t: performance.now(),
      getDelta() {
        const n = performance.now(),
          d = (n - this.t) / 1000;
        this.t = n;
        return d;
      },
    };
    this.q = 0;
    this.fine = 1;
    this.slow = 0;
    this.fc = 0;
    this.dummy = new T.Matrix4();
    this.hidden = false;
    const loop = () => {
      requestAnimationFrame(loop);
      this.frame();
    };
    loop();
  }
  /** hook a lit material up to the light volumes */
  lit(m) {
    const f = m.onBeforeCompile,
      k = m.customProgramCacheKey();
    m.defines = { ...m.defines, USE_GI: 1 };
    m.onBeforeCompile = (s, R) => {
      Object.assign(s.uniforms, this.gi);
      f.call(m, s, R);
    };
    m.customProgramCacheKey = () => 'gi' + k;
    return m;
  }
  mats() {
    materials(this);
  }
  mkInst(g, m, n, arr, col, cell) {
    const q = new T.InstancedMesh(g, m, n);
    if (arr) q.instanceMatrix.array.set(arr);
    if (col && !/vglass|clear|plain|gloss|metal2/.test(m.name_))
      q.instanceColor = new T.InstancedBufferAttribute(new Float32Array(col), 3);
    if (cell) {
      q.geometry = g.clone();
      this.own.add(q.geometry);
      q.geometry.setAttribute('aCell', new T.InstancedBufferAttribute(new Float32Array(cell), 1));
    }
    q.castShadow = q.receiveShadow = true;
    q.frustumCulled = false;
    this.world.add(q);
    if (!this.unseen && g.userData.shade && tris(g) > 150) {
      // lighter shadows are only for the live view
      const l = shadowed(g, g.userData.shade);
      if (l !== g) this.dual.push([q, g, l]);
    }
    q.onBeforeShadow = before;
    q.onAfterShadow = after;
    return q;
  }
  /** far copies of a set of shapes */
  mkFar(P, n, col, cell) {
    return P.map(p => this.mkInst(thin(p.g, cell), this.M[p.m], n, null, col));
  }
  carCol(r) {
    const C = [
      [0.78, 0.79, 0.78],
      [0.012, 0.013, 0.016],
      [0.2, 0.22, 0.24],
      [0.48, 0.5, 0.52],
      [0.035, 0.055, 0.12],
      [0.24, 0.015, 0.02],
      [0.82, 0.81, 0.77],
      [0.05, 0.06, 0.065],
      [0.1, 0.2, 0.32],
      [0.02, 0.03, 0.035],
    ];
    return C[(r * 9.99) | 0];
  }
  capture() {
    this.R.shadowMap.autoUpdate = true;
    const S = this.S,
      p = S.path.pos(S.L / 2, 0),
      R = this.R,
      tm = R.toneMapping,
      e = this.scene.environment;
    R.toneMapping = T.NoToneMapping;
    this.cube.position.set(p[0], 9 + this.H(...p), p[1]);
    this.aimLight(this.sun, this.sunDir, new T.Vector3(p[0], this.H(...p), p[1]), 110);
    this.cube.update(R, this.scene);
    R.toneMapping = tm;
    this.envRT?.dispose();
    this.envRT = this.pm.fromCubemap(this.cubeRT.texture);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 1;
  }
  /** height of the ground */
  H(x, z) {
    return this.G ? this.G.H(x, z) : 0;
  }
  /** height of a foot or wheel near a dropped kerb */
  step(x, y, z) {
    return y > 0 && this.S.dip ? y - this.S.dip(x, z, 1) * Math.min(1, y / 0.15) : y;
  }
  resize() {
    const c = this.R.domElement,
      p = c.parentElement,
      w = p.clientWidth,
      h = p.clientHeight;
    if (!w || !h || this.rendering) return;
    const r = Math.min(devicePixelRatio || 1, [1.75, 1.25, 1][this.q]);
    if (this.w !== w || this.h !== h || this.pr !== r) {
      this.w = w;
      this.h = h;
      this.pr = r;
      this.R.setPixelRatio(r);
      this.R.setSize(w, h, false);
      this.cam.aspect = w / h;
      this.lens();
      this.moved = true;
    }
  }
  frame() {
    if (!this.S || this.rendering || this.hidden || this.paused) {
      this.clock.getDelta();
      return;
    }
    this.resize();
    if (!this.w) return;
    this.bounceStep(8);
    const raw = this.clock.getDelta(),
      dt = Math.min(0.05, raw);
    this.pace(raw);
    this.ctl.update(dt);
    if (!this.motion && !this.moved) {
      if (this.skyWant || this.skyRow != null) this.skyStep();
      if (!this.moved) return;
    }
    this.skyStep();
    if (this.motion) {
      this.sim.step(dt);
    }
    this.placeMoving();
    if (this.moved) {
      this.cull();
      this.onmove?.();
    }
    const mv = this.moved;
    this.moved = false;
    this.live();
    this.R.shadowMap.autoUpdate = !this.q || mv || !(this.fc++ % 3);
    this.draw();
  }
  /** live picture: drawn in high dynamic range, then contact shade (from depth), glow and the film curve */
  draw() {
    const R = this.R;
    if (this.q > 1 || !(this.hdrOK ??= R.extensions.has('EXT_color_buffer_float')))
      return R.render(this.scene, this.cam);
    const s = R.getDrawingBufferSize(new T.Vector2());
    let P = this.post;
    if (!P) {
      const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
        U = {
          c: { value: null },
          d: { value: null },
          h: { value: null },
          px: { value: new T.Vector2() },
          pj: { value: new T.Matrix4() },
          nf: { value: new T.Vector2(this.cam.near, this.cam.far) },
        },
        Z =
          'varying vec2 u;uniform sampler2D c,h;uniform highp sampler2D d;uniform vec2 px,nf;uniform mat4 pj;float zz(vec2 q){float k=texture2D(d,q).r*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-k*(nf.y-nf.x));}vec3 vp(vec2 q){float z=zz(q);return vec3((q*2.-1.)*z/vec2(pj[0][0],pj[1][1]),-z);}',
        mk = f =>
          new T.ShaderMaterial({
            uniforms: U,
            vertexShader: vs,
            fragmentShader: Z + f,
            depthTest: false,
            depthWrite: false,
          });
      P = this.post = {
        U,
        q: new T.Mesh(new T.PlaneGeometry(2, 2)),
        s: new T.Scene(),
        cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
        w: 0,
        ao: mk(
          `void main(){vec3 p=vp(u),b=min(texture2D(c,u).rgb,vec3(12.));float a=0.;if(-p.z<160.){vec3 r=vp(u+vec2(px.x,0.))-p,l=p-vp(u-vec2(px.x,0.)),t=vp(u+vec2(0.,px.y))-p,o=p-vp(u-vec2(0.,px.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(o.z)?t:o));float an=6.2832*fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))),R=1.1;vec2 k=vec2(pj[0][0],pj[1][1])*.5*R/-p.z;k=min(k,vec2(.12));for(int i=0;i<12;i++){float f=(float(i)+.5)/12.;vec2 q=u+vec2(cos(an+float(i)*2.4),sin(an+float(i)*2.4))*k*f;vec3 v=vp(q)-p;float D=dot(v,v);a+=max(0.,dot(v,n)/sqrt(D+1e-5)-.12-.0015*-p.z)*smoothstep(R*R*1.6,0.,D);}a=min(1.,a/12.*2.6);}gl_FragColor=vec4(max(b-1.3,0.),1.-a);}`,
        ),
        out: mk(`void main(){vec3 k=texture2D(c,u).rgb;float z=zz(u),a=0.,w=0.;for(int i=0;i<16;i++){vec2 q=u+(vec2(float(i%4),float(i/4))-1.5)*px*2.;float e=exp(-abs(zz(q)-z)/(.02*z+.1)*2.)+1e-4;a+=textureLod(h,q,0.).a*e;w+=e;}a/=w;float l=dot(k,vec3(.3,.6,.1));k*=mix(a,1.,smoothstep(.5,2.5,l)*.6);k+=(textureLod(h,u,2.).rgb+textureLod(h,u,3.5).rgb+textureLod(h,u,5.).rgb)*.06;vec2 v=u-.5;k*=1.-dot(v,v)*.28;gl_FragColor=vec4(k,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          }`),
      };
      P.q.frustumCulled = false;
      P.s.add(P.q);
    }
    if (P.w !== s.x || P.h !== s.y) {
      P.w = s.x;
      P.h = s.y;
      P.a?.dispose();
      P.b?.dispose();
      P.a = new T.WebGLRenderTarget(s.x, s.y, {
        type: T.HalfFloatType,
        samples: 4,
        depthTexture: new T.DepthTexture(s.x, s.y, T.UnsignedIntType),
      });
      P.b = new T.WebGLRenderTarget(s.x >> 1, s.y >> 1, {
        type: T.HalfFloatType,
        depthBuffer: false,
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
      });
    }
    const U = P.U;
    R.setRenderTarget(P.a);
    R.render(this.scene, this.cam);
    U.c.value = P.a.texture;
    U.d.value = P.a.depthTexture;
    U.px.value.set(1 / s.x, 1 / s.y);
    U.pj.value.copy(this.cam.projectionMatrix);
    U.h.value = null;
    P.q.material = P.ao;
    R.setRenderTarget(P.b);
    R.render(P.s, P.cam);
    U.h.value = P.b.texture;
    P.q.material = P.out;
    R.setRenderTarget(null);
    R.render(P.s, P.cam);
  }
  /** step the live picture down on slower graphics cards */
  pace(d) {
    if (d > 0.5) return;
    this.slow += d > 0.042 ? 1 : -1;
    if (this.slow < 0) this.slow = 0;
    if (this.slow > 50 && this.q < 2) {
      this.slow = 0;
      this.q++;
      this.fine = [1, 0.6, 0.3][this.q];
      this.moved = true;
    }
  }
  live() {
    const [c, r] = this.focus();
    this.aimLight(this.sun, this.sunDir, c, r);
    this.sun.intensity = SUN;
    this.sky.visible = false;
    this.hemi.intensity = 0.06;
    this.gi.giK.value = 0.85;
  }
  /** the lens: wider on a tall screen, and for the view from the road */
  lens() {
    this.cam.fov = this.w < this.h ? 60 : this.wide || 45;
    this.cam.updateProjectionMatrix();
  }

  /* ---- finished pictures: see still.js ---- */
  async traced(o) {
    return traced(this, o);
  }
  async render(o) {
    return averaged(this, o);
  }
}
Object.assign(View.prototype, building, beyond, daylight, moving, seen, looking);
