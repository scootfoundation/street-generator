// The 3D view. Live mode is a light real-time picture; render() is a slow, separate step that
// averages hundreds of lighting samples (sun disc + sky from all directions) for a finished still.
import { horizonOf, fetchHorizon, clearOf } from './real/horizon.js';
import { openPack } from './unpack.js';
import { getFile, keepTrying } from './keep-trying.js';
import { soundPixels } from './sound-pixels.js';
import * as T from 'three';
import { Camera } from './camera.js';
import { copied, thin, shadowed, sparser, tris, before, after } from './thin.js';
import { generate } from './generate.js';
import { Sim } from './sim.js';
import { wrap } from './textures.js';
import { loadSignFonts, sheet } from './signs.js';
import { materials } from './materials.js';
import { Sky } from './sky.js';
import { tramBuild, tramPlace } from './tram.js';
import { AKL } from './places/auckland.js';
import { drawRoadsigns } from './places/auckland-signart.js';
import { openView, betweenLanes, insideOf, stepAside } from './elbow-room.js';
import { keepInside, reachOf, riders } from './figures.js';
import { raiseSet } from './tables.js';
import { addPoses, FRAMES, POSE } from './poses.js';
import { heldBy, hold, emptyHands, fullHands, poseOf } from './carried.js';
import { carModels, loadBuses, loadCars, otherSide } from './carmodels.js';
import { isCar, parkedCars } from './fleet.js';
import { Plates } from './plates.js';
import { Undercar } from './undercar.js';
import { settle } from './grit.js';
import { drape } from './ground.js';
import { traced, averaged, SUN, SKY } from './still.js';
import { sunOver, sunsetOver } from './sun.js';
import { lowness } from './golden.js';
import { HOLD } from './vivid.js';
import { LAMPS, lampMap, lampUniforms } from './litlive.js';
import { siteOf, known, fetchLandmarks, skyline, landmarks } from './real/landmarks.js';
import { Flock } from './around/flock.js';
import { fetchSurvey } from './around/survey.js';
import { groundPictures, level, plainLand, spread } from './around/ground-paint.js';
import { Bounce, skyRadiance } from './gi.js';
import { clearSpot, GAZE } from './clear-spot.js';
import { startSkins, skinsReady } from './skinahead.js';
import { drawnTextures, streetProps, whileWaiting } from './early.js';
import { askForAll, noSurroundings } from './shaders.js';
import { clearestSpot } from './first-look.js';
import { inOtherClothes } from './wardrobe.js';
import { flowers } from './drift.js';
import { reliefShading } from './relief.js';
import { boxful } from './places/auckland-flax.js';

// Diffuse sky light comes from the hemisphere light (live) or sampled sky (render), so reflections only here.
T.ShaderChunk.envmap_physical_pars_fragment = T.ShaderChunk.envmap_physical_pars_fragment.replace(
  /return PI \* envMapColor\.rgb \* envMapIntensity;/,
  'return vec3(0.0);',
);
// Film-like response: highlights run to white, shade keeps its detail. Shade leans cool, sunlight warm.
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) { vec3 x=max(color,0.)*toneMappingExposure; float m=max(x.r,max(x.g,x.b)); x=mix(x,vec3(dot(x,vec3(.3,.6,.1))),smoothstep(1.2,7.,m)*.6);
  vec3 c=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),g=pow(c,vec3(1./2.2)); float l=dot(g,vec3(.3,.6,.1)); g=mix(vec3(l),g,.9); g+=vec3(-.012,.001,.009)*(1.-l)*(1.-l)*1.5*smoothstep(0.,.12,l); g*=mix(vec3(1.),vec3(1.015,1.005,.945),l*l); g=mix(g,g*g*(3.-2.*g),.12); ${HOLD} return pow(clamp(g,0.,1.),vec3(2.2)); }`,
);
soundPixels(T);
reliefShading();
// Street-scale light volumes (gi.js): sky seen from each place, and sunlight bounced off walls and ground.
T.ShaderChunk.lights_pars_begin =
  `uniform highp sampler3D giSky,giSun;uniform vec3 giO,giN,giOut;uniform float giC,giK;uniform vec3 giS;uniform mat4 giCam;uniform sampler2D giH;uniform vec4 giHr;
${LAMPS}vec3 giVol(highp sampler3D t,vec3 g,vec3 n){vec3 w=n*n;vec2 c=g.xy/giN.xy;float z=clamp(g.z,.5,giN.z-.5)/giN.z;vec3 s=vec3(n.x>0.?0.:1.,n.y>0.?2.:3.,n.z>0.?4.:5.);return texture(t,vec3(c,(s.x+z)/6.)).rgb*w.x+texture(t,vec3(c,(s.y+z)/6.)).rgb*w.y+texture(t,vec3(c,(s.z+z)/6.)).rgb*w.z;}
vec3 giLight(vec3 vp,vec3 vn){vec3 p=(giCam*vec4(-vp,1.)).xyz;p.y-=texture(giH,(p.xz-giHr.xy)*giHr.zw).r;vec3 n=normalize((giCam*vec4(vn,0.)).xyz),g=(p+n*1.6-giO)/giC+.5;g.y=clamp(g.y,.5,giN.y-.5);vec3 d=min(g,giN-g);float e=smoothstep(.3,3.,min(d.x,d.z));vec3 a=giOut*(.62+.38*n.y),b=giTube(p,n);if(e<=0.)return a*giK+a*.3+b;return mix(a*giK+a*.3,giVol(giSky,g,n)*giK+giVol(giSun,g,n),e)+b;}
` + T.ShaderChunk.lights_pars_begin;
T.ShaderChunk.lights_fragment_begin = T.ShaderChunk.lights_fragment_begin.replace(
  'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );',
  'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );\n#ifdef USE_GI\nirradiance += giLight( vViewPosition, geometryNormal );\n#endif',
);
// Air: distance fades to a pale blue that glows towards the sun.
T.ShaderChunk.fog_fragment = `#ifdef USE_FOG
float fogK=1.-exp(-pow(vFogDepth*fogDensity,1.25));vec3 fogC=fogColor;
#ifdef USE_GI
vec3 fv=normalize((giCam*vec4(-vViewPosition,0.)).xyz);float fs=max(dot(fv,giS),0.);fogC+=vec3(1.,.8,.52)*(pow(fs,3.)*.22+pow(fs,16.)*.5);
#endif
gl_FragColor.rgb=mix(gl_FragColor.rgb,fogC,fogK);
#endif`;
// Soft shadows: sharp where something touches the ground, wider the further it is from what it shades.
{
  const s = T.ShaderChunk.shadowmap_pars_fragment,
    i = s.indexOf('float getShadow( sampler2DShadow'),
    j = s.indexOf('{', i),
    e = s.indexOf('#elif', j),
    body = s.slice(j, e),
    end = j + body.lastIndexOf('}') + 1;
  T.ShaderChunk.shadowmap_pars_fragment =
    s.slice(0, j) +
    `{
    vec3 c=shadowCoord.xyz/shadowCoord.w;c.z+=shadowBias;if(c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.)return 1.;if(shadowRadius<=0.)return texture(shadowMap,c);
    float ph=interleavedGradientNoise(gl_FragCoord.xy)*6.2832,a=0.,b=0.,f=0.;const float D=2./780.; // shadowRadius holds map widths per metre
    for(int i=0;i<6;i++){vec2 o=vogelDiskSample(i,6,ph)*.09*shadowRadius;a+=texture(shadowMap,vec3(c.xy+o,c.z));b+=texture(shadowMap,vec3(c.xy+o,c.z-D));}
    for(int i=0;i<14;i++)f+=texture(shadowMap,vec3(c.xy+vogelDiskSample(i,14,ph)*.42*shadowRadius,c.z-D));
    return mix(1.,clamp(1.-(b-a)/6.,0.,1.)*f/14.,shadowIntensity);}` +
    s.slice(end);
}
const A = 'assets/',
  clampI = (v, a, b) => Math.min(b, Math.max(a, v));
let pack,
  onpack = () => {};
const get = async (f, kind) => {
  if (!kind) return (await (pack ||= getFile(A + 'models.bin', r => openPack(r, s => onpack(s)))))[f];
  return getFile(A + f, r => (kind === 'json' ? r.json() : r.text()));
};

export async function loadAssets(progress) {
  const signFonts = loadSignFonts();
  let share = 0,
    done = 0;
  onpack = s => {
    share = s;
    tick(0);
  };
  const tick = (n = 1) => {
    done += n;
    progress(share * 0.7 + (done / total) * 0.3);
  };
  let total = 50;
  get('cafe.bin').catch(() => {}); // start the biggest download first
  const [people, trees, cafe, cafeLo] = await Promise.all(
    ['people', 'trees', 'cafe', 'cafe_lo'].map(f => get(f + '.json', 'json')),
  );
  total = people.length + trees.length + 3;
  const TL = new T.TextureLoader();
  const tex = async (f, flip = true, srgb = true) => {
    const t = await keepTrying(() => TL.loadAsync(A + f));
    t.flipY = flip;
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const part = (buf, o, q) => {
    const pad = n => n + ((4 - (n % 4)) % 4),
      g = new T.BufferGeometry(),
      big = q.v > 65535,
      ix = new (big ? Uint32Array : Uint16Array)(buf, o, q.i);
    o = pad(o + ix.byteLength);
    const p = Float32Array.from(new Int16Array(buf, o, q.v * 3), v => v / 1000);
    o = pad(o + q.v * 6);
    const n = new Int8Array(buf, o, q.v * 3);
    o = pad(o + q.v * 3);
    const u = Float32Array.from(new Int16Array(buf, o, q.v * 2), v => v / 2048);
    o += q.v * 4;
    g.setIndex(new T.BufferAttribute(ix, 1));
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('normal', new T.BufferAttribute(n, 3, true));
    g.setAttribute('uv', new T.BufferAttribute(u, 2));
    return [g, o];
  };
  const out = { people: [], trees: {}, cafe: [] };
  let scansHere,
    allHere = false;
  const scans = new Promise(r => (scansHere = r));
  startSkins();
  whileWaiting(out, scans, () => allHere).catch(e => console.error(e));
  await Promise.all([
    loadCars().then(cars => (out.cars = cars)),
    loadBuses().then(buses => (out.buses = buses)),
    ...people.map(async m => {
      const [b, t] = await Promise.all([get(m.n + '.bin'), tex(m.n + '.webp', false)]);
      let o = 0;
      const ix = new Uint16Array(b, 0, m.i);
      o = m.i * 2 + (m.i % 2 ? 2 : 0);
      const uv = new Uint16Array(b, o, m.v * 2);
      o += m.v * 4;
      const P = new Int16Array(b, o, m.v * m.f * 3);
      o += m.v * m.f * 6;
      const N = new Int8Array(b, o, m.v * m.f * 3),
        pd = new Float32Array(m.v * FRAMES * 4),
        nd = new Int8Array(m.v * FRAMES * 4); // the walk was recorded moving forwards: take that travel out, or people surge ahead and snap back every cycle
      const mz = f => {
          let s = 0,
            n = 0;
          for (let i = f * m.v * 3; i < (f + 1) * m.v * 3; i += 3)
            if (P[i + 1] > m.h * 5500) {
              s += P[i + 2];
              n++;
            }
          return s / n / 10000;
        },
        go = (mz(11) - mz(0)) / 11;
      m.step = go * 12;
      for (let i = 0; i < m.v * m.f; i++) {
        const f = (i / m.v) | 0;
        for (let k = 0; k < 3; k++) {
          pd[i * 4 + k] = P[i * 3 + k] / 10000 - (k === 2 && f < 12 ? go * f : 0);
          nd[i * 4 + k] = N[i * 3 + k];
        }
      }
      m.hold = addPoses(pd, nd, m.v, m.h);
      m.reach = reachOf(pd, m.v);
      const pt = new T.DataTexture(
        Int16Array.from(pd, v => v * 1e4),
        m.v,
        FRAMES,
        T.RGBAIntegerFormat,
        T.ShortType,
      );
      pt.internalFormat = 'RGBA16I';
      const nt = new T.DataTexture(nd, m.v, FRAMES, T.RGBAFormat, T.ByteType);
      nt.internalFormat = 'RGBA8_SNORM';
      pt.needsUpdate = nt.needsUpdate = true;
      const g = new T.BufferGeometry();
      g.setIndex(new T.BufferAttribute(ix, 1));
      g.setAttribute('uv', new T.BufferAttribute(uv, 2, true));
      g.setAttribute(
        'position',
        new T.BufferAttribute(
          pd.slice(0, m.v * 4).filter((_, i) => i % 4 < 3),
          3,
        ),
      );
      g.setAttribute('normal', new T.BufferAttribute(new Float32Array(m.v * 3).fill(0.5), 3));
      out.people.push({ m, g, pt, nt, t });
      tick();
    }),
    ...trees.map(async q => {
      const b = await get(q.n + '.bin');
      const [g, o] = part(b, 0, q.b),
        [l] = part(b, o, q.l);
      out.trees[q.n] = { b: g, l, leaf: q.leaf };
      tick();
    }),
    (async () => {
      const b = await get('cafe.bin');
      let o = 0;
      for (const q of cafe) {
        const [g, e] = part(b, o, q);
        o = e;
        raiseSet(g.attributes.position, g.attributes.normal);
        const lo = g.clone();
        lo.setIndex(cafeLo[out.cafe.length]);
        out.cafe.push({ g, lo, k: /chair/.test(q.m) ? 'chair' : 'table' });
      }
      tick();
    })(),
    (async () => {
      const leaf = async k => (out['leaf_' + k] = await tex('leaf_' + k + '.webp'));
      await Promise.all([...['ash', 'oak', 'aspen'].map(leaf), tex('bark.jpg').then(t => (out.bark = t))]);
      tick();
    })(),
    (async () => {
      const surfaces = [
        ['brick', 1],
        ['brick_n', 0],
        ['brick_r', 1],
        ['brick_r_n', 0],
        ['brick_w', 1],
        ['brick_w_n', 0],
        ['road', 1],
        ['flags', 1],
        ['plaza', 1],
        ['pavers', 1],
        ['plaster_n', 0],
        ['conc', 1],
        ['cafe_chair', 1],
        ['cafe_table', 1],
      ];
      await Promise.all(
        surfaces.map(async ([k, s]) => {
          const t = (out[k] = await tex(k + '.jpg', !/cafe/.test(k), !!s));
          t.wrapS = t.wrapT = T.RepeatWrapping;
          t.anisotropy = 8;
        }),
      );
      for (const [k, m] of [
        ['brick', 2.25],
        ['brick_r', 1.5],
        ['brick_w', 2.15],
      ]) {
        out[k].repeat.set(1 / m, 1 / m);
        out[k + '_n'].repeat.set(1 / m, 1 / m);
      }
      for (const [k, m] of [
        ['road', 8],
        ['flags', 6],
        ['plaza', 2.4],
        ['pavers', 2.4],
      ])
        out[k].repeat.set(1 / m, 1 / m);
      out.plaster_n.repeat.set(0.6, 0.6);
      scansHere();
      tick();
    })(),
  ]);
  allHere = true;
  performance.mark('street: files read');
  await skinsReady();
  out.people.sort((a, b) => (a.m.n < b.m.n ? -1 : 1));
  out.people.push(
    ...inOtherClothes(out.people, (canvas, like) => {
      const t = new T.CanvasTexture(canvas);
      t.flipY = like.flipY;
      t.colorSpace = like.colorSpace;
      t.anisotropy = like.anisotropy;
      return t;
    }),
  );
  await signFonts;
  return out;
}

/** light strengths: direct sun, and brightness of the sky dome */

/** send the graphics card only the first n entries of a list: the rest is not drawn */
const send = (a, n) => {
  a.clearUpdateRanges();
  if (n) {
    a.addUpdateRange(0, n * a.itemSize);
    a.needsUpdate = true;
  }
};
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
      const c =
        isCar(k) || /^(taxi|cab|truck|bus\w*?)(_lo)?$|^tram(Cab|Mid)/.test(k)
          ? 0.15
          : /^(dog|plant_)/.test(k)
            ? 0.06
            : 0;
      if (c) for (const p of this.props[k]) p.g.userData.shade = c;
    }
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
    if (g.userData.shade && tris(g) > 150) {
      const l = shadowed(g, g.userData.shade);
      if (l !== g) this.dual.push([q, g, l]);
    }
    q.onBeforeShadow = before;
    q.onAfterShadow = after;
    return q;
  }
  /** pictures use every shape in full; the live view draws lighter shadows and lighter shapes far away */
  dress() {
    const full = this.fine > 1;
    if (full === this.full) return;
    this.full = full;
    for (const [q, g, l] of this.dual) q.geometry = full ? g : l;
  }
  /** the skyline round a street; fetched once for each place, then added to the picture */
  marks() {
    const S = this.S,
      at = siteOf(S.st);
    if (!at) return;
    if (!known(at))
      return void (this.sky3 = fetchLandmarks(at).then(l => {
        if (this.S !== S) return;
        if (!l.length) return this.horizon(at);
        if (this.rendering) return void ((this.built = null), this.onland?.());
        S.sky = skyline(S);
        if (S.sky.some(q => q.d < 900)) ((this.built = null), this.onland?.());
        else {
          this.marks();
          this.moved = true;
        }
      })); // one close by takes the place of a plain building, so the street is built again
    this.air.value = 0.00004 / this.scene.fog.density;
    this.stand(landmarks(S));
    this.horizon(at);
  }
  /** taller buildings further off, asked for only once the street is up. Without them the street is still complete */
  horizon(at) {
    if (!this.S.st.real) return; // Dominion Road has them in the app's own files
    const S = this.S,
      add = l => {
        const far = clearOf(l, S.sky);
        S.sky = [...S.sky, ...far];
        this.stand(landmarks({ ...S, sky: far }));
        this.moved = true;
      },
      have = horizonOf(at);
    if (have) return add(have);
    this.far3 = fetchHorizon(at).then(l => this.S === S && !this.rendering && add(l));
  }
  stand(groups) {
    for (const g of groups)
      for (const k in g.mesh) {
        const q = g.mesh[k],
          b = new T.BufferGeometry();
        for (const [n, a, s] of [
          ['position', q.p, 3],
          ['normal', q.n, 3],
          ['uv', q.uv, 2],
          ['color', q.c, 3],
          ['low', q.f, 1],
        ])
          b.setAttribute(n, new T.Float32BufferAttribute(a, s));
        b.setIndex(new T.Uint32BufferAttribute(q.i, 1));
        const m = new T.Mesh(b, this.M['mark_' + k]);
        m.castShadow = m.receiveShadow = g.near;
        m.userData.far = g.near ? 0 : g.d;
        this.world.add(m);
      }
  }
  /** wait until the skyline of a street is there. Call before taking a picture, and before build() where there is no live view to add it later */
  async ready(st) {
    const at = siteOf(st);
    if (!at) return;
    await Promise.all([known(at) || fetchLandmarks(at), fetchSurvey(at)]);
    await this.sky3;
    if (!st.real) return;
    await Promise.race([fetchHorizon(at), new Promise(r => setTimeout(r, 12000))]); // a picture is worth a short wait
    await this.far3;
  }
  /** put every shape in the scene in full, for a picture. Call before tracing or drawing one */
  detail() {
    const r = this.rendering;
    this.rendering = false;
    this.fine = 2.2;
    this.placeMoving();
    this.cull();
    this.rendering = r;
  }
  /** the land itself, with its picture of lawns and streets where the surroundings are known */
  land(o) {
    const S = this.S,
      G = this.G,
      q = G ? G.sheet() : level();
    const parts = o.rec ? spread(q) : [plainLand(q)];
    for (const t of this.pictures || []) t.dispose();
    this.pictures = o.rec ? groundPictures(o.rec) : [];
    parts.forEach((g, i) => {
      if (!g.attributes.normal) g.computeVertexNormals();
      const M = ((this.gndM ||= [])[i] ||= this.lit(
        new T.MeshStandardMaterial({ roughness: 1, vertexColors: true }),
      ));
      M.name_ = 'gnd' + i;
      const t = this.pictures[i] || null;
      if (!!M.map !== !!t) M.needsUpdate = true;
      M.map = t;
      M.color.set(t ? '#e4e4e4' : (S.geo ? S.leafy : S.st.place === 'auckland') ? AKL.ground : '#8b8c8a');
      const m = new T.Mesh(g, M);
      m.receiveShadow = true;
      this.world.add(m);
    });
    this.flock = o.around ? new Flock(this, o.around) : null;
  }
  /** far copies of a set of shapes */
  mkFar(P, n, col, cell) {
    return P.map(p => this.mkInst(thin(p.g, cell), this.M[p.m], n, null, col));
  }
  /** rebuild everything from a resolved street */
  build(S) {
    const key = JSON.stringify([{ ...S.st, sun: 0 }, S.L, !!S.geo]);
    if (this.S && key === this.built && S.st.sun !== this.builtSun) {
      this.builtSun = S.st.sun;
      this.S.st = S.st;
      if (this.sunAt !== S.st.sun) this.setSun(S.st.sun);
      return;
    } // only the sun moved: the street stands
    this.built = key;
    this.builtSun = S.st.sun;
    for (const k in this.M) this.M[k].name_ = k;
    for (const c of [...this.world.children]) {
      this.world.remove(c);
      if (c.isInstancedMesh) c.dispose();
      else c.geometry?.dispose();
    }
    // Copies made for this street alone go too, each with its stand-in, which uses the same numbers. Shapes that every street
    // shares stay: letting one go while another shape uses its numbers would leave that one blank.
    for (const [, g, light] of this.dual || []) if (this.own.has(g)) light.dispose();
    for (const g of this.own) g.dispose();
    this.own.clear();
    this.S = null;
    const o = generate(S),
      sim = new Sim(S);
    sim.steer(o);
    this.out = o;
    this.sim = sim;
    this.S = S;
    this.props = S.st.drive === 'left' ? (this.propsL ||= otherSide(this.propsR)) : this.propsR;
    this.lod = [];
    this.dual = [];
    this.full = undefined;
    const G = (this.G = S.ground);
    {
      const t = new T.DataTexture(
        G ? Uint16Array.from(G.data, T.DataUtils.toHalfFloat) : new Uint16Array(1),
        G ? G.nx : 1,
        G ? G.nz : 1,
        T.RedFormat,
        T.HalfFloatType,
      );
      t.minFilter = t.magFilter = T.LinearFilter;
      t.needsUpdate = true;
      this.gi.giH.value?.dispose();
      this.gi.giH.value = t;
      if (G)
        this.gi.giHr.value.set(
          G.x0 - G.cell / 2,
          G.z0 - G.cell / 2,
          1 / (G.nx * G.cell),
          1 / (G.nz * G.cell),
        );
    }
    this.scene.fog.density = o.rec && !o.rec.base ? 0.00024 : G?.real ? 0.0004 : 0.0008; // where there is a neighbourhood to see, the air is clear enough to see it
    this.land(o);
    for (const k of ['akl', 'ny']) {
      const m = this.M['signs_' + k];
      if (o.mesh['signs_' + k] && !m.map) {
        m.map = sheet(k, wrap);
        m.needsUpdate = true;
      }
    }
    if (o.mesh.roadsign) drawRoadsigns(this.M, o.roadNames);
    for (const k in o.mesh) {
      const q = o.mesh[k],
        g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(q.uv, 2));
      g.setAttribute('color', new T.Float32BufferAttribute(q.c, 3));
      g.setIndex(
        q.p.length / 3 > 65535 ? new T.Uint32BufferAttribute(q.i, 1) : new T.Uint16BufferAttribute(q.i, 1),
      );
      const m = new T.Mesh(g, this.M[k]);
      m.receiveShadow = true;
      m.castShadow =
        !/white|yellow|repair|footseal|aklpaint|tar$|edge|slab|service|decal|tactile|bills|asphalt|bike|bus|wear|track|rail|groove|grass|lawn|water/.test(
          k,
        );
      this.world.add(m);
    }
    this.marks();
    // split objects with variants
    const I = o.inst,
      add = (k, m, c) => {
        const q = (I[k] ||= { m: [], c: [], cell: [] });
        q.m.push(...m);
        q.c.push(...c);
        q.cell.push(0);
      };
    if (I.canopy) {
      I.canopy.cell.forEach((c, i) => add('canopy' + c, I.canopy.m.slice(i * 16, i * 16 + 16), [1, 1, 1]));
      delete I.canopy;
    }
    if (I.planter) {
      const fill = S.geo?.cc === 'nz' || (S.st.place === 'auckland' && !S.geo) ? boxful : flowers;
      for (let i = 0; i < I.planter.cell.length; i++)
        for (const [e, d] of [-0.5, -0.27, 0, 0.26, 0.5].entries()) {
          const m = I.planter.m.slice(i * 16, i * 16 + 16),
            [kind, size] = fill(i)[e],
            t = (0.6 + ((i * 7 + e * 3) % 5) * 0.06) * size;
          m[12] += m[0] * d;
          m[14] += m[2] * d;
          m[13] += 0.46;
          for (const j of [0, 2, 8, 10]) m[j] *= t;
          m[5] = t * 1.05;
          add('plant_' + kind, m, [1, 1, 1]);
        }
    }
    settle(I, this.props, add, S.ver === 'after');
    for (const k in I) {
      const q = I[k],
        n = q.cell.length,
        tr = this.as.trees[k];
      if (tr) {
        const r = /bush/.test(k) ? 1.4 : 7;
        this.lod.push({
          q,
          n,
          r,
          near: /bush/.test(k) ? 32 : 62,
          off: /bush/.test(k) ? 1e9 : 120,
          out: /bush/.test(k)
            ? []
            : tr.lo.map(([g, m]) =>
                this.mkInst(/^leaf/.test(m) ? sparser(g, 0.5, 1.42) : g, this.M[m], n, null, q.c),
              ),
          far: /bush/.test(k) ? 170 : 900,
          hi: tr.hi.map(([g, m]) => this.mkInst(g, this.M[m], n, null, q.c)),
          lo: tr.lo.slice(/bush/.test(k) ? 1 : 0).map(([g, m]) => this.mkInst(g, this.M[m], n, null, q.c)),
        });
        continue;
      }
      if (/^plant_/.test(k)) {
        const P = this.props[k][0],
          Q = this.props[k + '_lo'][0];
        this.lod.push({
          q,
          n,
          r: 0.7,
          near: 14,
          far: 260,
          hi: [this.mkInst(P.g, this.M[P.m], n, null, q.c)],
          lo: [this.mkInst(Q.g, this.M[Q.m], n, null, q.c)],
        });
        continue;
      }
      if (/^(grime|weed)$/.test(k)) {
        const im = this.mkInst(this.props[k][0].g, this.M[this.props[k][0].m], n, null, q.c);
        im.castShadow = false;
        this.lod.push({ q, n, r: 1, near: 900, far: k === 'weed' ? 45 : 90, hi: [im], lo: [] });
        continue;
      }
      if (/^(leaf(line|spot)|treeguard|rubbish2?|hydrant|stoop)$/.test(k)) {
        const mk = P => P.map(p => this.mkInst(p.g, this.M[p.m], n, null, q.c)),
          [r, near, far] = /^leaf/.test(k) ? [1.6, 22, 110] : k === 'stoop' ? [3, 45, 400] : [1, 26, 150];
        this.lod.push({ q, n, r, near, far, hi: mk(this.props[k]), lo: mk(this.props[k + '_lo']) });
        continue;
      }
      if (k === 'cafe') {
        const mk = l => this.as.cafe.map(c => this.mkInst(c[l], this.M['cafe' + c.k], n));
        this.lod.push({ q, n, r: 1.3, near: 13, far: 130, hi: mk('g'), lo: mk('lo') });
        continue;
      }
      if (/^(win|win2|casement|lintel|hood|escplat|escstair|escladder|balcony|ac)$/.test(k)) {
        const P = this.props[k],
          Q = this.props[k + '_lo'];
        this.lod.push({
          q,
          n,
          r: 2.5,
          near: 48,
          far: k === 'ac' ? 140 : 460,
          hi: P.map(p => this.mkInst(p.g, this.M[p.m], n, null, q.c)),
          lo: Q ? Q.map(p => this.mkInst(p.g, this.M[p.m], n, null, q.c)) : [],
        });
        continue;
      }
      const P = this.props[k];
      if (!P) {
        console.warn('no geometry for', k);
        continue;
      }
      const cells = /^(glass|shop|plaque|leadlight)$/.test(k);
      if (
        isCar(k) ||
        /nikau|bike|rack|bench|bin|wheelie|planter|shelter|dineshed|stall|canopy|brolly|post|lamp|signal|hydrant|mailbox|kiosk|board|cabinet|pot|dock|goods|basket/.test(
          k,
        )
      )
        this.lod.push({
          k,
          q,
          n,
          r: 4,
          near: this.props[k + '_lo'] ? 75 : 900,
          off: 60,
          out: isCar(k) ? this.mkFar(this.props[k + '_lo'], n, q.c, 0.12) : [],
          far: /goods|basket|rack|bin|wheelie|post|bench|hydrant|mailbox|kiosk|board|cabinet|pot|dock/.test(k)
            ? 150
            : 400,
          hi: P.map(p => this.mkInst(p.g, this.M[p.m], n, null, q.c)),
          lo: (this.props[k + '_lo'] || []).map(p => this.mkInst(p.g, this.M[p.m], n, null, q.c)),
        });
      else if (/^blob/.test(k))
        this.lod.push({
          q,
          n,
          r: 6,
          near: 60,
          off: 60,
          far: 2600,
          hi: P.map(p => this.mkInst(p.g, this.M[p.m], n, null, q.c)),
          lo: [],
          out:
            k === 'blob'
              ? this.mkFar(P, n, q.c, 0.3)
              : this.props['far' + k].map(p => this.mkInst(p.g, this.M[p.m], n, null, q.c)),
        });
      else
        for (const p of P) {
          const im = this.mkInst(p.g, this.M[p.m], n, q.m, q.c, cells && p.m !== 'tint' ? q.cell : null);
          if (/^far/.test(k)) im.castShadow = false;
        }
    }
    lampMap(this.gi, o.inst.box, (x, z) => this.H(x, z));
    // the lit lenses of the traffic lights, one set for each phase
    this.lights = [[], [], [], []];
    for (const k in o.inst) {
      const P = this.props[k],
        q = o.inst[k];
      P?.lit?.forEach((l, i) => {
        for (const p of l) {
          const m = this.mkInst(p.g, this.M[p.m], q.m.length / 16, q.m);
          m.castShadow = false;
          this.lights[i].push(m);
        }
      });
    }
    // moving things
    const V = (this.dyn = {});
    for (const k of new Set(this.sim.veh.map(v => v.k).filter(k => k !== 'tram'))) {
      const l = this.sim.veh.filter(v => v.k === k);
      const name = k === 'rider' ? 'bike' : k === 'bus' && S.st.drive === 'left' ? 'busL' : k,
        col = l.map(v =>
          /taxi|cab/.test(k) ? [0.98, 0.48, 0.006] : /^bus/.test(k) ? [1, 1, 1] : v.paint || this.carCol(v.r),
        ),
        mk = n => (this.props[n] || []).map(p => this.mkInst(p.g, this.M[p.m], l.length, null, col.flat()));
      if (l.length)
        V[k] = {
          l,
          col,
          im: mk(name),
          lo: mk(name + '_lo'),
          out: this.mkFar(this.props[name + '_lo'] || [], l.length, col.flat(), 0.12),
        };
    }
    this.parked = parkedCars(o, S.path);
    this.sim.veh.forEach((v, i) => (v.plate = i));
    this.plates = new Plates(this, this.sim.veh.length + this.parked.length);
    this.under = new Undercar(this, this.sim.veh.length + this.parked.length);
    this.exposure = 1.4 * (S.st.place === 'auckland' ? AKL.exposure : 1);
    tramBuild(this);
    this.ext = {};
    for (const k of ['chair', 'pram', 'dog']) {
      const l = this.sim.walk.filter(w => w.k === k);
      if (l.length)
        this.ext[k] = {
          l,
          im: this.props[k].map(p =>
            this.mkInst(
              p.g,
              this.M[p.m],
              l.length,
              null,
              k === 'dog'
                ? l.flatMap(
                    w =>
                      [
                        [0.3, 0.15, 0.06],
                        [0.02, 0.018, 0.016],
                        [0.55, 0.42, 0.25],
                        [0.6, 0.57, 0.5],
                        [0.12, 0.06, 0.03],
                        [0.2, 0.19, 0.18],
                      ][(w.r * 1e3) % 6 | 0],
                  )
                : null,
            ),
          ),
        };
    }
    const all = [
        ...o.people.map(p => ({ st: p, r: p.r })),
        ...this.sim.walk.map(w => ({ w, r: w.r })),
        ...this.sim.cross.map(c => ({ c, r: c.r })),
        ...this.sim.veh.filter(v => v.k === 'rider').map(v => ({ v, r: v.r })),
        ...riders(this),
      ],
      ad = this.as.people.filter(p => !p.m.child);
    this.crowd = this.as.people.map(p => ({ p, l: [] }));
    {
      const near = new Map(),
        path = S.path;
      let qi = 0; // nobody stands near someone who looks the same: everyone takes the look worn furthest from them
      for (const q of all) {
        const kid = this.as.people.filter(p => p.m.child),
          set = q.st?.child ? kid : q.in || q.v || q.st || q.w?.k || q.w?.by ? ad : this.as.people,
          p0 = q.st
            ? [q.st.x, q.st.z]
            : q.w
              ? path.pos(q.w.s, this.sim.foot(q.w)[0])
              : q.c
                ? (c => path.pos(c.s, c.x))(this.sim.crosser(q.c))
                : null,
          at = (((qi++ * 0.618034 + 0.13) % 1) * set.length) | 0;
        let p = set[at];
        if (p0) {
          let best = -1;
          for (let k = 0; k < set.length; k++) {
            const t = set[(at + k) % set.length];
            let d = 60;
            for (const e of near.get(t) || []) d = Math.min(d, Math.hypot(e[0] - p0[0], e[1] - p0[1]));
            for (const e of near.get(t.twin) || [])
              d = Math.min(d, 2 * Math.hypot(e[0] - p0[0], e[1] - p0[1])); // the same face in other clothes
            if (d > best) {
              best = d;
              p = t;
            }
            if (best >= 60) break;
          }
          (near.get(p) || near.set(p, []).get(p)).push(p0);
        }
        q.looks = p.m.n;
        this.crowd.find(c => c.p === p).l.push(q);
      }
    }
    for (const c of this.crowd) for (const q of c.l) if (q.in) q.x = keepInside(q, c.p.m.reach);
    this.held = heldBy(this, all);
    for (const c of this.crowd) {
      const n = c.l.length;
      if (!n) continue;
      c.p.g.userData.shade = 0.055;
      const mk = g => {
        const f = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3);
        const first = g;
        g = g.clone();
        g.setAttribute('aF', f);
        this.own.add(g);
        if (g.userData.shade) copied(g, first, g.userData.shade);
        const im = this.mkInst(g, c.p.mat, n);
        im.customDepthMaterial = c.p.depth;
        return [im, f];
      };
      [c.im, c.f] = mk(c.p.g);
      [c.far, c.ff] = mk(thin(c.p.g, 0.05));
    }
    this.bounceStart();
    this.setSun(S.st.sun);
    this.sunRest();
    this.placeMoving();
    this.cull(true);
    performance.mark('street: shapes made');
    if (!this.scene.environment) this.scene.environment = (this.envRT = noSurroundings(this)).texture;
    askForAll(this);
    performance.mark('street: programs asked for');
    this.capture();
    performance.mark('street: surroundings drawn');
    this.moved = true;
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
  setSun(u) {
    const d = (this.sunDir = new T.Vector3(...sunOver(this.S, u)));
    const el = Math.asin(d.y);
    this.skyU.sunDir.value.copy(d);
    this.R.toneMappingExposure = this.exposure * (1 + 0.4 * lowness(d.y)); // as a camera opens up when the light goes
    this.skyU.k.value = 0.5 * (1 + 0.5 * lowness(d.y)); // the sky darkens less than the street does
    const w = (this.warm = clampI((0.62 - el) / 0.34, 0, 1));
    this.sun.color.setRGB(1, 0.9 - w * 0.16, 0.74 - w * 0.3);
    this.sunAt = u;
    this.skyWant = performance.now();
    this.skyRow = null;
    this.moved = true;
  }
  /** the sky over this street at a time of day; the same clouds every time, so today and proposed compare fairly */
  skyAt(tod = 'day', o = {}) {
    this.skyGen ||= new Sky(this.R);
    const nz = this.S.st.place === 'auckland';
    return this.skyGen.set({
      sun: tod === 'dusk' ? sunsetOver(this.S, this.sunDir.toArray()) : this.sunDir.toArray(),
      tod,
      cover: nz ? 0.56 : 0.5,
      haze: nz ? 0.9 : 1.4,
      seed: 2,
      ...o,
    });
  }
  /** the live sky: a small one at once, then a sharp one in strips over the next frames */
  skyDraw() {
    const a = this.skyAt(),
      lo = (this.skyLo ||= a.target(1024, 192, T.HalfFloatType));
    a.draw(lo, 0, 1);
    this.skyU.map.value = lo.texture;
    this.skyRow = 0;
    this.scene.fog.color.setRGB(...a.edge.map(c => c * 0.44));
  }
  sunRest() {
    this.skyWant = 0;
    this.skyDraw();
    this.relight();
  }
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
  }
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
  }
  relight() {
    this.bnL = null;
    this.bnNext = true;
  }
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
  }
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
  }
  focus() {
    const c = this.cam,
      f = c.getWorldDirection(new T.Vector3());
    f.y = 0;
    f.normalize();
    const reach = clampI((c.position.y - this.H(c.position.x, c.position.z)) * 2.2 + 40, 50, 130),
      p = c.position.clone().addScaledVector(f, reach * 0.8);
    p.y = this.H(p.x, p.z);
    return [p, reach * 1.25];
  }
  /** height of the ground */
  H(x, z) {
    return this.G ? this.G.H(x, z) : 0;
  }
  /** height of a foot or wheel near a dropped kerb */
  step(x, y, z) {
    return y > 0 && this.S.dip ? y - this.S.dip(x, z, 1) * Math.min(1, y / 0.15) : y;
  }
  placeMoving() {
    {
      const ph = this.sim.phase();
      this.lights.forEach((l, i) => {
        for (const m of l) m.visible = i === ph;
      });
    }
    const m = this.dummy,
      S = this.S,
      path = S.path,
      G = this.G,
      set = (im, i, x, y, z, fx, fz, s = 1, up) => {
        m.set(fz * s, 0, fx * s, x, 0, s, 0, y, -fx * s, 0, fz * s, z, 0, 0, 0, 1);
        if (G && !up) drape(G, m.elements, 0);
        for (const q of im) q.setMatrixAt(i, m);
      };
    const fr = (this.fr ||= new T.Frustum()),
      sp = (this.sp ||= new T.Sphere()),
      m3 = (this.m3 ||= new T.Vector3());
    this.dress();
    this.plates.begin();
    this.under.begin();
    this.parked.forEach((q, i) => {
      this.under.add(q.k, q.m);
      if (Math.hypot(q.m[12] - this.cam.position.x, q.m[14] - this.cam.position.z) < 45 * this.fine)
        this.plates.add(q.k, q.m, i + this.sim.veh.length);
    });
    this.cam.updateMatrixWorld();
    fr.setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse),
    );
    const eye = this.cam.position,
      low = eye.y - this.H(eye.x, eye.z) < 3,
      aside = (x, z, fx, fz) => (low ? stepAside(x, z, fx, fz, eye.x, eye.z) : [x, z]);
    for (const v of this.sim.veh)
      v.off = v.hid || insideOf(S, v, [eye.x, eye.y, eye.z], this.H(...path.pos(v.s, v.x))); // never the inside of a bus
    for (const k in this.dyn) {
      const { l, im, lo, out, col } = this.dyn[k],
        c = this.cam.position,
        live = this.fine <= 1 && lo.length,
        n = [0, 0, 0];
      l.forEach((v, j) => {
        const f = path.at(v.s),
          p = path.pos(v.s, v.x);
        v.at = [p[0], p[1], f.tx * v.d, f.tz * v.d];
        if (!this.rendering || v.far === undefined)
          v.far =
            lo.length && Math.hypot(p[0] - c.x, c.y, p[1] - c.z) > (live ? 60 : 75) * this.fine
              ? live
                ? 2
                : 1
              : 0; // no swapping part-way through a picture
        if (
          live &&
          Math.hypot(p[0] - c.x, p[1] - c.z) > 30 &&
          !fr.intersectsSphere(sp.set(m3.set(p[0], 1.5, p[1]), 8))
        )
          return;
        const to = [im, lo, out][v.far],
          i = n[v.far]++;
        set(to, i, p[0], 0, p[1], f.tx * v.d, f.tz * v.d, v.off ? 0 : 1);
        if (!v.off) this.under.add(k, m.elements);
        if (!v.off && Math.hypot(p[0] - c.x, p[1] - c.z) < 45 * this.fine)
          this.plates.add(k, m.elements, v.plate);
        if (lo.length) for (const q of to) if (q.instanceColor) q.instanceColor.array.set(col[j], i * 3);
      });
      [im, lo, out].forEach((a, i) => {
        for (const q of a) {
          q.count = n[i];
          q.visible = n[i] > 0;
          send(q.instanceMatrix, n[i]);
          if (q.instanceColor) send(q.instanceColor, n[i]);
        }
      });
    }
    this.plates.end();
    this.under.end();
    tramPlace(this, set);
    for (const k in this.ext) {
      const { l, im } = this.ext[k],
        [a, b] = { chair: [0, 0], pram: [0.88, 0], dog: [0.35, 0.5] }[k];
      l.forEach((w, i) => {
        const s = w.s + w.d * a,
          [X, Y0] = this.sim.foot({ ...w, s }),
          p = path.pos(s, X + b * w.d),
          f = path.at(w.s),
          Y = this.step(p[0], Y0, p[1]);
        const own = path.pos(w.s, this.sim.foot(w)[0]),
          to = aside(...own, f.tx * w.d, f.tz * w.d); // it goes where its owner goes
        const at = [p[0] + to[0] - own[0], Y, p[1] + to[1] - own[1], f.tx * w.d, f.tz * w.d],
          far = Math.hypot(p[0] - this.cam.position.x, p[1] - this.cam.position.z);
        set(im, i, ...(this.lapse ? this.lapse.stir({ w, r: w.r }, 0, far, ...at) : at));
      });
      for (const q of im) q.instanceMatrix.needsUpdate = true;
    }
    const c = this.cam.position,
      casts = this.casts();
    sp.radius = 2.5;
    emptyHands(this.held);
    for (const q of this.crowd) {
      if (!q.im) continue;
      let n = 0,
        nf = 0,
        late = [];
      for (const a of q.l) {
        let x,
          y,
          z,
          fx,
          fz,
          f0,
          f1,
          mx = 0;
        if (a.st) {
          const s = a.st;
          x = s.x;
          y = s.y;
          z = s.z;
          fx = Math.sin(s.a);
          fz = Math.cos(s.a);
          [f0, f1, mx] = poseOf(s);
        } else if (a.in) {
          const t = a.at(),
            o = a.in;
          if (!t) continue;
          const [X, Z, tx, tz] = t,
            co = Math.cos(o.face),
            si = Math.sin(o.face);
          x = X + tz * a.x + tx * o.z;
          z = Z - tx * a.x + tz * o.z;
          y = o.y;
          fx = tx * co + tz * si;
          fz = tz * co - tx * si;
          f0 = f1 = o.sit === 2 ? POSE.ride[0] : (o.sit ? 16 : 14) + (a.r > 0.5);
        } else if (a.v) {
          const v = a.v;
          if (v.off) continue;
          const f = path.at(v.s),
            p = path.pos(v.s, v.x);
          x = p[0];
          z = p[1];
          y = 0;
          fx = f.tx * v.d;
          fz = f.tz * v.d;
          const u = ((((v.s * v.d * 0.28 + v.r * 9) % 1) + 1) % 1) * 8;
          f0 = 18 + (u | 0);
          f1 = 18 + (((u | 0) + 1) % 8);
          mx = u % 1;
        } else {
          let ph, mv;
          if (a.w) {
            const w = a.w,
              [X, Y] = this.sim.foot(w),
              p = path.pos(w.s, X),
              f = path.at(w.s);
            x = p[0];
            z = p[1];
            y = Y;
            fx = f.tx * w.d;
            fz = f.tz * w.d;
            [x, z] = aside(x, z, fx, fz);
            ph = w.ph;
            mv = w.go;
            if (w.k === 'chair') mv = 2;
          } else {
            const c = this.sim.crosser(a.c),
              p = path.pos(c.s, c.x),
              f = path.at(c.s);
            x = p[0];
            z = p[1];
            y = c.y;
            [x, z] = aside(x, z, -f.tz * c.D, f.tx * c.D);
            const th = (1 - c.turn) * Math.PI,
              ca = Math.cos(th) * c.D,
              sa = Math.sin(th) * c.D;
            fx = -f.tz * ca + f.tx * sa;
            fz = f.tx * ca + f.tz * sa;
            ph = c.ph;
            mv = c.mv;
          }
          if (mv === 2) f0 = f1 = 16;
          else if (mv) {
            const u = (((((ph * 1.45) / q.p.m.step) % 1) + 1) % 1) * 12,
              g = a.hand === 'phone' ? POSE.stroll[0] : a.w?.k === 'pram' ? POSE.push[0] : 0;
            f0 = g + (u | 0);
            f1 = g + (((u | 0) + 1) % 12);
            mx = u % 1;
          } else f0 = f1 = a.hand === 'phone' ? POSE.phone[0] : a.w?.k === 'pram' ? 54 : 14 + (a.r > 0.5);
        }
        if (!a.st) {
          if (a.w || a.c) y = this.step(x, y, z);
          if (G) y += G.H(x, z);
        }
        const look = () => {
          const d = Math.hypot(x - c.x, z - c.z);
          if (d > 170) return -1;
          if (d < (a.in ? 1.6 : 0.8) && Math.abs(y + 0.9 - c.y) < 1.5) return -1; // the camera is inside them, or right at the window they sit behind
          sp.center.set(x, y + 0.9, z);
          return d > 25 && !fr.intersectsSphere(sp) ? -1 : d;
        };
        const d = this.lapse ? this.lapse.once(a, look) : look();
        if (d < 0) continue;
        if (this.lapse) [x, y, z, fx, fz] = this.lapse.stir(a, f0, d, x, y, z, fx, fz);
        if (q.p.m.child && f0 > 17) continue;
        const far = this.fine <= 1 && Math.hypot(d, y - c.y) > (a.in ? 12 : 38) * this.fine,
          go = () => {
            const i = far ? nf++ : n++;
            set([far ? q.far : q.im], i, x, y, z, fx, fz, (0.96 + a.r * 0.07) * (a.in?.size || 1), 1);
            (far ? q.ff : q.f).setXYZ(i, f0, f1, mx);
            if (a.carry && d < 75)
              hold(this.held, set, a.carry, q.p.m.hold, f0, f1, mx, x, y, z, fx, fz, 0.96 + a.r * 0.07);
          };
        far && (a.in || !casts(x, y, z, 1)) ? late.push(go) : go();
      }
      const cast = nf;
      for (const g of late) g();
      q.far.casting = cast;
      for (const [im, f, k] of [
        [q.im, q.f, n],
        [q.far, q.ff, nf],
      ]) {
        im.count = k;
        im.visible = k > 0;
        send(im.instanceMatrix, k);
        send(f, k);
      }
    }
    fullHands(this.held, send);
  }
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
  }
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
  /** camera positions: 'road' | 'balcony' | 'eye' | 'bird'; s = metres along the street, or a list to choose the clearest from */
  look(kind, at) {
    const S = this.S,
      list = [].concat(at),
      s = list[0],
      d = s > S.L * 0.62 ? -1 : 1,
      W = (a, x, y) => {
        const p = S.path.pos(a, x);
        return new T.Vector3(p[0], y + this.H(...p), p[1]);
      },
      A = S.layout(s),
      fw = A.find(q => q.t === 'foot') || A[0];
    let p, t;
    const c = S.cross.filter(c => !c.ghost).sort((a, b) => Math.abs(a.s - s) - Math.abs(b.s - s))[0],
      n = c ? c.s : s;
    if (kind === 'balcony') {
      const k = S.geo
        ? { ...AKL.balcony, out: Math.min(5.9, S.bl * 0.8), y: S.bl > 14 ? 15 : 9 }
        : S.st.place === 'auckland'
          ? AKL.balcony
          : { back: 27, out: 1.5, y: 17, to: 15, x: 3.4, ty: 0 };
      const spot = (n, way, side, step = 0, up = 0) => ({
        p: W(n - way * (k.back + step), side * (S.bl - k.out), k.y + up),
        t: W(n + way * k.to, -side * k.x, k.ty + up), // no steeper from higher up, or the skyline drops out of sight
        cost: (Math.abs(n - s) / S.L) * 0.2 + (way === d ? 0 : 0.03) + Math.abs(step) * 0.003 + up * 0.006,
      });
      const spots = [];
      for (const at of S.geo && this.out ? [n, ...list.slice(1)] : [])
        for (const way of [d, -d])
          for (const side of [-way, way])
            for (const step of [0, -4, 4, -8, 8])
              for (const up of [0, 5]) spots.push(spot(at, way, side, step, up)); // higher where trees fill the street
      ({ p, t } = spots.length ? clearestSpot(this, spots) : spot(n, d, -d));
    } else if (kind === 'road') {
      const k = AKL.road;
      const from = n - d * k.back;
      p = W(from, betweenLanes(S.layout(from), 0), k.y);
      t = W(n + d * k.to, d * k.tx, k.ty);
    } else if (
      kind === 'eye' &&
      !S.geo &&
      S.st.place === 'auckland' &&
      c &&
      !c.minor &&
      Math.abs(n - s) < 60
    ) {
      const k = AKL.eye;
      p = W(n - d * k.back, d * k.x, k.y);
      t = W(n + d * k.to, d * k.tx, k.ty);
    } else if (kind === 'eye') {
      const across = [0.65, 0.5, 0.35].map(k => d * (fw.x0 * (1 - k) + fw.x1 * k));
      const [s1, x1] = this.out
        ? clearSpot(
            this.out,
            S.path,
            s - d * 6,
            across,
            d,
            this.sim?.cross.map(c => this.sim.crosser(c)),
          )
        : [s - d * 6, across[0]];
      p = W(s1, x1, 1.75);
      t = W(s1 + d * GAZE, 0, 2.6);
    } else {
      p = W(s - d * 62, d * 6, 66);
      t = W(s + d * 6, 0, 0);
    }
    this.cam.position.copy(p);
    this.ctl.target.copy(t);
    this.wide = kind === 'road' ? AKL.road.fov : 0;
    this.lens();
    this.cam.lookAt(t); // who is in front depends on it
    if (this.sim) openView(this);
    this.ctl.home = () => this.look(kind, at);
    this.ctl.update();
    this.moved = true;
  }

  /* ---- finished pictures: see still.js ---- */
  async traced(o) {
    return traced(this, o);
  }
  async render(o) {
    return averaged(this, o);
  }
}
