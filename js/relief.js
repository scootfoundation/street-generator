// Relief that shades itself. Every picture of relief (skinwork.js) holds which way the surface faces in red and green, and how
// high it stands in blue. With the height, light that comes in low is followed back across the bumps: mortar lies in the shade of
// its bricks, and the lap of a board or the edge of a mended patch throws a thin shadow. The live view does it here; for
// path-traced pictures the same few lines are in vendor/pathtracer.js (search for "relief").
// A material's normalScale holds two numbers: x is how strongly the surface tilts, y is how deep the picture is, in metres.
import * as T from 'three';

const swap = (chunk, from, to) => {
  if (!T.ShaderChunk[chunk].includes(from)) throw Error(`relief: ${chunk} has changed in three.js`);
  T.ShaderChunk[chunk] = T.ShaderChunk[chunk].replace(from, to);
};

export function reliefShading() {
  if (T.ShaderChunk.normalmap_pars_fragment.includes('reliefLight')) return;
  swap('normal_fragment_maps', 'mapN.xy *= normalScale;', 'mapN.z = sqrt( max( 1. - dot( mapN.xy, mapN.xy ), .04 ) );\n\tmapN.xy *= normalScale.x;');
  T.ShaderChunk.normalmap_pars_fragment += `
#ifdef USE_NORMALMAP_TANGENTSPACE
uniform mat3 normalMapTransform;
float reliefLod;
/** how much light from l gets past the bumps around this spot, 0 to 1. to: turns the surface's own directions into the camera's */
float reliefLight(vec3 l, mat3 to) {
  vec3 d = l * to; // along the picture, up the picture, out of the surface
  if (d.z < .01 || d.z > .9 || reliefLod > 3.5) return 1.;
  vec2 size = vec2(length(normalMapTransform[0].xy), length(normalMapTransform[1].xy)); // pictures to the metre
  float deep = normalScale.y;
  float h = textureLod(normalMap, vNormalMapUv, reliefLod).b * deep;
  float reach = min((deep - h) / d.z, .22 / length(d.xy));
  float over = 0.;
  for (int i = 1; i <= 8; i++) {
    float t = reach * pow(float(i) / 8., 1.6);
    over = max(over, textureLod(normalMap, vNormalMapUv + d.xy * t * size, reliefLod).b * deep - h - d.z * t - t * .012);
  }
  return 1. - .9 * smoothstep(.0002, .0016, over) * smoothstep(3.5, 2., reliefLod);
}
#endif`;
  swap(
    'lights_fragment_begin',
    'getDirectionalLightInfo( directionalLight, directLight );',
    `getDirectionalLightInfo( directionalLight, directLight );
		#ifdef USE_NORMALMAP_TANGENTSPACE
		directLight.color *= reliefLight( directLight.direction, tbn );
		#endif`,
  );
  swap(
    'lights_fragment_begin',
    'vec3 geometryPosition = - vViewPosition;',
    `vec3 geometryPosition = - vViewPosition;
#ifdef USE_NORMALMAP_TANGENTSPACE
{ vec2 q = vNormalMapUv * vec2( textureSize( normalMap, 0 ) ), a = dFdx( q ), b = dFdy( q ); reliefLod = max( 0., .5 * log2( max( dot( a, a ), dot( b, b ) ) ) ); }
#endif`,
  );
}
