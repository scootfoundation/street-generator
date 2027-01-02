// Every material in the live view, by name. surfaces.js says how the path tracer changes them.
import { waves } from './waves.js';
import { INSIDE, MIRROR } from './window-glass.js';
import { glows } from './litlive.js';
import * as T from 'three';
import { railMats } from './tram.js';
import { tramFinish } from './tram-finish.js';
import { TRADES, DEPTH, SHOP } from './shops.js';
import { gritMats } from './grit.js';
import { plateMats } from './plates.js';
import { billMats } from './wares.js';
import { MATTER, weatherGLSL } from './matter.js';
import { skin } from './skins.js';
import { aklMats } from './places/auckland-props.js';
import { aklTrees, aklTreeMats } from './places/auckland-trees.js';
/** noise and sky colour, for shaders */
export const SKYF = `
float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}`;
/** fills view.M from the loaded assets (view.as) and drawn textures (view.tx) */
export function materials(view) {
  const t = view.tx,
    a = view.as,
    M = (view.M = {}),
    std = (o, patch) => {
      const m = new T.MeshStandardMaterial({ roughness: 0.85, ...o });
      if (patch) {
        m.onBeforeCompile = patch;
        m.customProgramCacheKey = () => patch.key || patch.toString();
      }
      return m;
    };
  const world = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vWp;' +
        SKYF +
        'float noise(float x,float y){return fbm(vec2(x,y));}' +
        weatherGLSL,
    );
  };
  const macro = s => {
    world(s);
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      '#include <map_fragment>\n{vec2 w=groundWeather(vWp.x,vWp.z);diffuseColor.rgb*=w.x*vec3(1.+w.y,1.,1.-w.y);}',
    );
  };
  /** weathered wall: matter.js says how */
  const walled = age => {
      const f = s => {
        world(s);
        s.fragmentShader = s.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>\n{float g=0.;\n#ifdef USE_GI\ng=texture(giH,(vWp.xz-giHr.xy)*giHr.zw).r;\n#endif\nvec2 w=weather(vWp.x+vWp.z*1.07,vWp.y,vWp.y-g,${age.toFixed(2)});diffuseColor.rgb*=w.x*vec3(1.+w.y*.5,1.,1.-w.y);}`,
        );
      };
      f.key = 'wall' + age;
      return f;
    },
    wall = walled(1);
  macro.key = 'macro';
  const G = (k, map, col = '#fff', r = 0.92, o = {}) =>
    (M[k] = std({ map, color: col, roughness: r, vertexColors: true, ...o }, macro));
  M.tar = std({
    vertexColors: true,
    roughness: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -1.5,
    polygonOffsetUnits: -1.5,
  });
  G('soil', t.soil);
  G('wood', t.wood);
  G('lawn', t.paintbase, '#72834b', 0.95);
  M.water = std({ vertexColors: true, color: '#3d5a66', roughness: 0.08, metalness: 0.1 }); // parks and water round a real place
  M.sea = std({
    vertexColors: true,
    color: '#2f4f57',
    roughness: 0.24,
    normalMap: waves(),
    normalScale: new T.Vector2(0.42, 0),
    envMapIntensity: 0.7,
  }); // the harbour
  M.decal = new T.MeshStandardMaterial({
    map: t.decal,
    transparent: true,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    depthWrite: false,
    color: '#dcdbd4',
  });
  // shared materials: each is made when a street first asks for it, as working out its pictures takes a moment
  for (const k in MATTER)
    Object.defineProperty(M, k, {
      configurable: true,
      get() {
        const q = MATTER[k],
          { map, rough, normal, holes } = skin(a, q, t),
          m = std(
            {
              map,
              ...(holes && { alphaMap: holes, alphaTest: 0.5 }),
              roughnessMap: rough,
              normalMap: normal,
              normalScale: new T.Vector2(q.relief, q.relief * (q.deep || normal.userData.deep || 0)),
              vertexColors: true,
              color: q.tint ? new T.Color(...q.tint) : new T.Color(q.gain || 1, q.gain || 1, q.gain || 1),
              roughness: q.rough,
              ...(q.over && {
                polygonOffset: true,
                polygonOffsetFactor: -q.over,
                polygonOffsetUnits: -q.over,
              }),
            },
            q.lies ? macro : walled(q.age),
          );
        m.name_ = k;
        Object.defineProperty(M, k, { value: view.lit(m), enumerable: true, writable: true });
        return m;
      },
    });
  M.metal = std({ vertexColors: true, roughness: 0.42, metalness: 0.5 });
  for (const k of ['far', 'far1', 'far2'])
    M[k] = std({
      map: t[k],
      vertexColors: true,
      roughness: k === 'far2' ? 0.25 : 0.8,
      metalness: k === 'far2' ? 0.35 : 0,
    });
  // far-off landmarks: air clears with distance more slowly than over the streets, or the skyline would vanish
  const clearAir = s => {
    s.uniforms.air = view.air;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float air;attribute float low;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvFogDepth=vFogDepth*air+low*600.;');
  };
  clearAir.key = 'clearair';
  view.air = { value: 1 };
  for (const [k, q] of [
    ['w', { map: t.far2, roughness: 0.25, metalness: 0.35 }],
    ['b', { map: t.far1 }],
    ['g', { roughness: 0.15, metalness: 0.5 }],
    ['m', { roughness: 0.4, metalness: 0.5 }],
    ['c', {}],
  ])
    M['mark_' + k] = std({ vertexColors: true, ...q }, clearAir);
  M.plain = std({ vertexColors: true, roughness: 0.7 });
  M.tint = std({ vertexColors: true, roughness: 0.62 }, glows);
  M.tint2 = std({ vertexColors: true, roughness: 0.8, side: T.FrontSide });
  M.metal2 = std({ vertexColors: true, roughness: 0.45, metalness: 0.35 });
  M.gloss = new T.MeshPhysicalMaterial({
    vertexColors: true,
    color: '#e4e4e4',
    roughness: 0.6,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  M.paint = new T.MeshPhysicalMaterial({
    vertexColors: true,
    color: '#e4e4e4',
    roughness: 0.55,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });
  M.wear = std({
    map: t.wear,
    transparent: true,
    depthWrite: false,
    roughness: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexColors: false,
  });
  M.service = std({
    map: t.service,
    transparent: true,
    depthWrite: false,
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    vertexColors: false,
  });
  M.edge = std({
    map: t.edge,
    transparent: true,
    depthWrite: false,
    roughness: 0.93,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexColors: false,
  });
  M.vglass = std({ color: '#10161a', roughness: 0.05, metalness: 0.2 });
  M.vpane = new T.MeshPhysicalMaterial({
    color: '#2b3a3c',
    roughness: 0.03,
    metalness: 0,
    transparent: true,
    opacity: 0.42,
    envMapIntensity: 1.6,
    side: T.DoubleSide,
    depthWrite: false,
  });
  /* glass with a modelled interior behind it */ M.clear = std({
    color: '#dbe8ec',
    roughness: 0.05,
    transparent: true,
    opacity: 0.2,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const cell = (n, mask) => {
    const f = s => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aCell;')
        .replace(
          '#include <uv_vertex>',
          `#include <uv_vertex>\nvMapUv=(vec2(mod(aCell,${n}.),${n - 1}.-floor(aCell/${n}.))+clamp(uv,.01,.99))/${n}.;`,
        );
      if (mask)
        s.fragmentShader = s.fragmentShader
          .replace('#include <map_fragment>', 'vec2 mk=texture2D(map,vMapUv).rg;')
          .replace(
            '#include <color_fragment>',
            'float lu=dot(vColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(vColor.rgb,lu>.3?vec3(.03):vec3(.93,.91,.84),mk.r)*mk.g*2.;',
          );
    };
    f.key = 'cell' + n + !!mask;
    return f;
  };
  M.winglass = std(
    { map: t.rooms, roughness: 0.04, metalness: 0.28, color: '#cfd8e0', envMapIntensity: 1.7 },
    (() => {
      const base = cell(4),
        f = s => {
          base(s);
          s.fragmentShader = s.fragmentShader.replace(
            '#include <normal_fragment_maps>',
            `#include <normal_fragment_maps>
        {vec2 w=vMapUv*4.,c=floor(w),q=fract(w);float u=step(.5,q.y);q.y=fract(q.y*2.)-.5;q.x-=.5;vec4 r=fract(sin(vec4(dot(c,vec2(37.7,91.3))+u*17.)+vec4(0.,1.7,3.9,5.3))*43758.5)-.5;normal=normalize(normal+vec3(r.x*.035+q.x*r.y*.05,r.z*.03+q.y*r.w*.05,0.));}`,
          );
        };
      f.key = base.key + 'pane';
      return f;
    })(),
  );
  /* each sash leans and bulges a little, so neighbours reflect different things */ M.shopglass = std(
    { map: t.shops, roughness: 0.05, metalness: 0.05 },
    (() => {
      // a room with depth behind the glass
      const f = s => {
        s.uniforms.night = { value: 0 };
        s.vertexShader = s.vertexShader
          .replace(
            '#include <common>',
            '#include <common>\nattribute float aCell;varying vec3 rP,rV;varying vec2 rS;flat varying float rC;',
          )
          .replace(
            '#include <uv_vertex>',
            '#include <uv_vertex>\n{vec3 u=(modelMatrix*vec4(instanceMatrix[0].xyz,0.)).xyz,w=(modelMatrix*vec4(instanceMatrix[2].xyz,0.)).xyz;rS=vec2(length(u),length(instanceMatrix[1].xyz));vec3 wp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz,d=wp-cameraPosition;rP=vec3(position.x*rS.x,position.y*rS.y,0.);rV=vec3(dot(d,u)/rS.x,d.y,dot(d,w)/length(w));rC=aCell;}',
          );
        const floor = TRADES.map(t => {
            const c = new T.Color(t[3]);
            return `vec3(${[c.r, c.g, c.b].map(v => v.toFixed(3))})`;
          }),
          D = DEPTH.map(v => v.toFixed(3));
        s.fragmentShader = s.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>\nvarying vec3 rP,rV;varying vec2 rS;flat varying float rC;const vec3 rF[${TRADES.length}]=vec3[${TRADES.length}](${floor});`,
          )
          .replace(
            '#include <map_pars_fragment>',
            `#include <map_pars_fragment>
        vec4 lay(float t,float l,float flip,vec3 h,float lod){vec2 q=vec2(h.x/rS.x+.5,h.y/rS.y);if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return vec4(0.);if(flip>.5)q.x=1.-q.x;q=clamp(q,.006,.994);return textureLod(map,(vec2(mod(t,5.)*2.+mod(l,2.),${SHOP.ROWS - 1}.-floor((t+.5)/5.)*2.-floor(l/2.))+q)/vec2(${SHOP.COLS}.,${SHOP.ROWS}.),lod);}
        // a side wall, see sides.js: q runs 0-1 from left to right as you face it
        vec3 beside(float t,vec2 q,float lod){q=clamp(q,.006,.994);return textureLod(map,(vec2(mod(t,10.),${SHOP.ROWS - 11}.-floor((t+.5)/10.))+q)/vec2(${SHOP.COLS}.,${SHOP.ROWS}.),lod).rgb;}`,
          )
          .replace(
            '#include <map_fragment>',
            `float stuck=0.;{float t=mod(rC,32.),fl=step(31.5,mod(rC,64.)),pv=floor(rC/64.);int ti=int(t+.5);vec3 d=rV,b=vec3(rS.x*.5,rS.y,${D[0]});d.z=min(d.z,-.05*length(d)-1e-4);d.x+=d.x<0.?-1e-4:1e-4;d.y+=d.y<0.?-1e-4:1e-4;vec3 i=1./d;float tx=((d.x>0.?b.x:-b.x)-rP.x)*i.x,ty=((d.y>0.?b.y:0.)-rP.y)*i.y,tz=-b.z*i.z,k=min(tx,min(ty,tz)),px=max(length(dFdx(rP)),length(dFdy(rP)))*${(SHOP.CELL / SHOP.W).toFixed(1)};vec3 h=rP+d*k,c;
        #define LOD(Q) clamp(log2(max(px*(1.-(Q)*i.b),.001))-.3,0.,5.)
        if(k==tz)c=lay(t,0.,fl,h,LOD(b.z)).rgb;
        else if(k==ty){if(d.y>0.){vec2 g=abs(fract(vec2(h.x/1.5,h.z/1.4))-.5);c=vec3(.45)+vec3(1.9,1.7,1.35)*step(g.x,.3)*step(g.y,.07);}else{vec2 g=fract(h.xz/.6);c=rF[ti]*(.85+.15*step(.03,min(g.x,g.y)));}}
        else{float w=-h.z/b.z;c=beside(t,vec2(d.x<0.?w:1.-w,h.y/rS.y),clamp(log2(max(px*(1.-h.z*-i.z)*sqrt(max(1.,abs(d.z*i.x))),.001))-.3,0.,5.));}
        if(k!=ty){if(pv>1.5)c=c*vec3(.4,.5,.5)+vec3(.3,.27,.22);else if(pv>.5)c=vec3(c.b*.8+c.g*.2,c.r*.45+c.g*.4,c.g*.6+c.b*.4);}
        float e1=${D[1]},k1=-e1*i.z,e2=${D[2]},k2=-e2*i.z,dp=exp(max(h.z,-9.)*.13);
        if(k1<k){vec4 q=lay(t,1.,fl,rP+d*k1,LOD(e1));c=q.rgb+c*(1.-q.a);dp=mix(dp,.8,q.a);}
        if(k2<k){vec4 q=lay(t,2.,fl,rP+d*k2,LOD(e2));c=q.rgb+c*(1.-q.a);dp=mix(dp,.9,q.a);}
        vec4 q=lay(t,3.,0.,rP,LOD(0.));stuck=q.a;c=clamp(c,0.,2.);diffuseColor.rgb=c*.12*(1.-q.a)+q.rgb*.9;totalEmissiveRadiance+=c*(1.-q.a)*${INSIDE}*(.12+.36*dp);}`,
          )
          .replace('#include <emissivemap_fragment>', '')
          .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vec3(0.);')
          .replace(
            '#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.6,stuck);',
          )
          .replace('#include <lights_physical_fragment>', MIRROR);
      };
      f.key = 'shoproom';
      return f;
    })(),
  );
  for (const k of ['akl', 'ny', 'retail', 'ind'])
    M['signs_' + k] = std({ vertexColors: true, roughness: 0.42 });
  for (const f of [railMats, aklMats, gritMats, billMats, plateMats]) f({ M, std, G, wall, cell, t, a });
  tramFinish(M);
  const thin = T.ShaderChunk.lights_physical_pars_fragment
      .replace(
        'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
        'float dn = dot( geometryNormal, directLight.direction ), dotNL = saturate( dn ) * .8 + saturate( - dn ) * .42 + .06;',
      )
      .replace(
        'reflectedLight.directSpecular += irradiance *',
        'reflectedLight.directSpecular += saturate( dn ) * directLight.color *',
      ),
    leaf = s => {
      s.fragmentShader = s.fragmentShader
        .replace('#include <lights_physical_pars_fragment>', thin)
        .replace(
          '#include <normal_fragment_begin>',
          T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'),
        )
        .replace(
          '#include <map_fragment>',
          '#include <map_fragment>\n{vec2 q=vMapUv*vec2(textureSize(map,0));float lod=max(0.,.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)))));diffuseColor.a*=1.+lod*.42;}diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.86)*vec3(.86,.92,.6);',
        );
    };
  leaf.key = 'leaf';
  // Auckland's trees: a spray seen edge-on fades out, which would otherwise show as a streak, and sky keeps showing between the leaves from afar
  const spray = s => {
    leaf(s);
    s.fragmentShader = s.fragmentShader
      .replace('1.+lod*.42', '1.+lod*.3')
      .replace(
        '#include <alphatest_fragment>',
        'diffuseColor.a*=smoothstep(.08,.34,abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize(vViewPosition))));\n#include <alphatest_fragment>',
      );
  };
  spray.key = 'spray';
  const leafy = (map, shaded) =>
    std(
      {
        map,
        vertexColors: !!shaded,
        alphaTest: 0.42,
        side: T.DoubleSide,
        roughness: 1,
        envMapIntensity: 0.15,
        alphaToCoverage: true,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.ZeroFactor,
        blendSrcAlpha: T.OneFactor,
        blendDstAlpha: T.OneFactor,
      },
      shaded ? spray : leaf,
    );
  for (const k of ['ash', 'oak', 'aspen']) M['leaf_' + k] = leafy(a['leaf_' + k]);
  M.foliage = std(
    { vertexColors: true, side: T.DoubleSide, roughness: 0.9, envMapIntensity: 0.2 },
    Object.assign(
      s => {
        s.fragmentShader = s.fragmentShader
          .replace('#include <lights_physical_pars_fragment>', thin)
          .replace(
            '#include <normal_fragment_begin>',
            T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'),
          );
      },
      { key: 'foliage' },
    ),
  );
  M.bark = std({ map: a.bark, color: '#b9b2a8' });
  aklTrees(a.trees);
  aklTreeMats(M, std, leafy);
  M.cafechair = std({ map: a.cafe_chair, roughness: 0.6, color: '#cfe6ea' });
  M.cafetable = std({ map: a.cafe_table, roughness: 0.6 });
  // people: poses are stored per frame in a texture
  for (const p of a.people) {
    const vat = nor => {
      const f = s => {
        s.uniforms.pT = { value: p.pt };
        s.uniforms.nT = { value: p.nt };
        s.vertexShader = s.vertexShader
          .replace(
            '#include <common>',
            '#include <common>\nattribute vec3 aF;uniform highp isampler2D pT;uniform highp sampler2D nT;',
          )
          .replace(
            '#include <begin_vertex>',
            'vec3 transformed=mix(vec3(texelFetch(pT,ivec2(gl_VertexID,int(aF.x)),0).xyz),vec3(texelFetch(pT,ivec2(gl_VertexID,int(aF.y)),0).xyz),aF.z)*1e-4;',
          );
        if (nor)
          s.vertexShader = s.vertexShader.replace(
            '#include <beginnormal_vertex>',
            'vec3 objectNormal=texelFetch(nT,ivec2(gl_VertexID,int(aF.x)),0).xyz;',
          );
      };
      f.key = 'vat' + nor;
      return f;
    };
    p.mat = std({ map: p.t, alphaTest: 0.5, roughness: 0.8, side: T.DoubleSide }, vat(1));
    p.depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: p.t, alphaTest: 0.5 });
    const d = vat(0);
    p.depth.onBeforeCompile = d;
    p.depth.customProgramCacheKey = () => d.key;
  }
  for (const k in M) view.lit(M[k]);
  for (const p of a.people) view.lit(p.mat);
  // lighter trees for the distance: fewer, larger leaves
  for (const k in a.trees) {
    const q = a.trees[k];
    if (/bush/.test(k) || q.fine) continue;
    q.fine = 1;
    q.leaf = 'ash';
    const P = q.l.attributes.position,
      N = q.l.attributes.normal,
      U = q.l.attributes.uv,
      n = P.count,
      p = new Float32Array(n * 6),
      nn = new Float32Array(n * 6),
      uv = new Float32Array(n * 4),
      ix = [],
      src = q.l.index.array;
    for (let c = 0; c < n; c += 4) {
      const m = [0, 1, 2].map(
        j =>
          (P.array[c * 3 + j] + P.array[c * 3 + 3 + j] + P.array[c * 3 + 6 + j] + P.array[c * 3 + 9 + j]) / 4,
      );
      for (let h = 0; h < 2; h++)
        for (let i = 0; i < 4; i++) {
          const s = c + i,
            d = c * 2 + h * 4 + i,
            far = c + h * 2;
          for (let j = 0; j < 3; j++) {
            p[d * 3 + j] = m[j] + (P.array[far * 3 + j] - m[j]) * 0.42 + (P.array[s * 3 + j] - m[j]) * 0.68;
            nn[d * 3 + j] = N.getComponent(s, j);
          }
          uv[d * 2] = h ? 1 - U.getX(s) : U.getX(s);
          uv[d * 2 + 1] = U.getY(s);
        }
    }
    for (let i = 0; i < src.length; i += 6)
      for (let h = 0; h < 2; h++)
        for (let j = 0; j < 6; j++) {
          const s = src[i + j],
            c = s - (s % 4);
          ix.push(c * 2 + h * 4 + (s % 4));
        }
    const g = new T.BufferGeometry();
    g.setIndex(ix);
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('normal', new T.BufferAttribute(nn, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    q.l = g;
  }
  for (const k in a.trees) {
    const q = a.trees[k],
      P = q.l.attributes.position,
      ix = q.l.index.array,
      np = new Float32Array(P.array),
      ni = [];
    for (let i = 0; i < ix.length; i += 6) {
      if (((i / 6) * 7919) % 97 > 24) continue;
      const v = ix[i] - (ix[i] % 4);
      let c = [0, 0, 0];
      for (let j = 0; j < 4; j++) for (let m = 0; m < 3; m++) c[m] += P.array[(v + j) * 3 + m] / 4;
      for (let j = 0; j < 4; j++)
        for (let m = 0; m < 3; m++) np[(v + j) * 3 + m] = c[m] + (P.array[(v + j) * 3 + m] - c[m]) * 1.85;
      for (let j = 0; j < 6; j++) ni.push(ix[i + j]);
    }
    const g = new T.BufferGeometry();
    g.setIndex(ni);
    g.setAttribute('position', new T.BufferAttribute(np, 3));
    g.setAttribute('normal', q.l.attributes.normal);
    g.setAttribute('uv', q.l.attributes.uv);
    if (q.l.attributes.color) g.setAttribute('color', q.l.attributes.color);
    const bi = q.b.index.array,
      bg = q.b.clone();
    bg.setIndex(new T.BufferAttribute(bi.slice(0, Math.floor((bi.length * 0.22) / 3) * 3), 1));
    q.lo = [
      [bg, q.bark || 'bark'],
      [g, 'leaf_' + q.leaf],
    ];
    q.hi = /bush/.test(k)
      ? [[q.l, 'leaf_' + q.leaf]]
      : [
          [q.b, q.bark || 'bark'],
          [q.l, 'leaf_' + q.leaf],
        ];
  }
}
