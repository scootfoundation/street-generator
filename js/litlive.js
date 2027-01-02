// The light tubes under verandahs, in the live view. Real lamps would be far too slow at a few hundred
// of them, so their light is drawn once into a map seen from above, which every surface below them reads.
// A box whose colour is above 1.3 is a lit tube (trace.js reads the same mark).
import * as T from 'three';

const CELL = 0.5,
  REACH = 3.6,
  MOST = 1024;

/** makes a material glow wherever its colour is brighter than paint can be */
export const glows = s => {
  s.fragmentShader = s.fragmentShader.replace(
    '#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\nif(vColor.r>1.3)totalEmissiveRadiance+=vColor.rgb*.5;',
  );
};
glows.key = 'glows';

/** GLSL: light from the tubes at p (height above the ground in p.y), on a surface facing n */
export const LAMPS = `uniform sampler2D giL;uniform vec4 giLr;
vec3 giTube(vec3 p,vec3 n){vec2 u=(p.xz-giLr.xy)*giLr.zw;if(u.x<=0.||u.y<=0.||u.x>=1.||u.y>=1.)return vec3(0.);vec2 l=texture(giL,u).rg;if(l.r<=.001)return vec3(0.);
return vec3(1.,.95,.82)*l.r*(.55+.45*n.y)*(1.-smoothstep(.16,.3,p.y-l.g));}
`;

export const lampUniforms = () => ({
  giL: { value: blank() },
  giLr: { value: new T.Vector4(0, 0, 1, 1) },
});

function blank() {
  return picture(new Uint16Array(4), 1, 1);
}

function picture(data, w, h) {
  const t = new T.DataTexture(data, w, h, T.RGBAFormat, T.HalfFloatType);
  t.minFilter = t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** draws the map for a built street. box: { m: matrices, c: colours }, H(x, z): height of the ground */
export function lampMap(gi, box, H) {
  const lit = [];
  let x0 = 1e9,
    z0 = 1e9,
    x1 = -1e9,
    z1 = -1e9;
  for (let i = 0; box && i < box.m.length / 16; i++) {
    if (!(box.c[i * 3] > 1.3)) continue;
    const [x, y, z] = [12, 13, 14].map(j => box.m[i * 16 + j]);
    lit.push([x, y - H(x, z), z]);
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  gi.giL.value.dispose();
  if (!lit.length) {
    gi.giL.value = blank();
    return 0;
  }
  const pad = REACH + 1,
    cell = Math.max(CELL, (Math.max(x1 - x0, z1 - z0) + pad * 2) / MOST),
    w = Math.ceil((x1 - x0 + pad * 2) / cell),
    h = Math.ceil((z1 - z0 + pad * 2) / cell),
    sum = new Float32Array(w * h),
    high = new Float32Array(w * h),
    share = new Float32Array(w * h),
    r = Math.ceil(REACH / cell);
  x0 -= pad;
  z0 -= pad;
  for (const [x, y, z] of lit) {
    const ci = Math.floor((x - x0) / cell),
      ck = Math.floor((z - z0) / cell);
    for (let k = Math.max(0, ck - r); k <= Math.min(h - 1, ck + r); k++)
      for (let i = Math.max(0, ci - r); i <= Math.min(w - 1, ci + r); i++) {
        const d = Math.hypot(x0 + (i + 0.5) * cell - x, z0 + (k + 0.5) * cell - z) / REACH;
        if (d >= 1) continue;
        const v = (1 - d * d) ** 2,
          q = k * w + i;
        sum[q] += v;
        share[q] += v;
        high[q] += y * v;
      }
  }
  const data = new Uint16Array(w * h * 4),
    f = T.DataUtils.toHalfFloat;
  for (let q = 0; q < w * h; q++) {
    data[q * 4] = f(sum[q] * 0.7);
    data[q * 4 + 1] = f(share[q] ? high[q] / share[q] : 3);
  }
  gi.giL.value = picture(data, w, h);
  gi.giLr.value.set(x0, z0, 1 / (w * cell), 1 / (h * cell));
  return lit.length;
}
