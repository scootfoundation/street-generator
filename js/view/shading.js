// What the live view changes in three.js itself: how light, air, shadows and the film behave. Import it once, before anything is drawn.
import * as T from 'three';
import { LAMPS } from '../litlive.js';
import { reliefShading } from '../relief.js';
import { soundPixels } from '../sound-pixels.js';
import { HOLD } from '../vivid.js';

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
vec3 giLight(vec3 vp,vec3 vn){vec3 p=(giCam*vec4(-vp,1.)).xyz;p.y-=texture(giH,(p.xz-giHr.xy)*giHr.zw).r;if(p.y<-.5)p.y=1.5;vec3 n=normalize((giCam*vec4(vn,0.)).xyz),g=(p+n*1.6-giO)/giC+.5;g.y=clamp(g.y,.5,giN.y-.5);vec3 d=min(g,giN-g);float e=smoothstep(.3,3.,min(d.x,d.z));vec3 a=giOut*(.62+.38*n.y),b=giTube(p,n);if(e<=0.)return a*giK+a*.3+b;return mix(a*giK+a*.3,giVol(giSky,g,n)*giK+giVol(giSun,g,n),e)+b;}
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
