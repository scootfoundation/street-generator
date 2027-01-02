// Keeps undefined numbers out of the live view. One bad pixel in the reflection picture would spread to every
// surface that reads it, and the whole street would turn black: a real graphics card did exactly that when some
// people had corners facing nowhere (0, 0, 0). The software browser the checks use did not show it.
// A plain comparison is no protection, because a card's compiler may assume numbers are always sound and drop it.
// So: no direction is ever divided by its own zero length, and a pixel's bits are looked at directly.

const SOUND = `
#ifndef SOUND
#define SOUND
vec3 facing(vec3 n){float l=dot(n,n);return l>1e-12&&l<1e30?n*inversesqrt(l):vec3(0.,0.,1.);}
bool unsound(vec3 c){return any(equal(floatBitsToUint(c)&uvec3(0x7f800000u),uvec3(0x7f800000u)));}
#endif
`;

const swap = (s, from, to) => {
  if (!s.includes(from)) throw Error('three.js has changed: no "' + from + '" to protect');
  return s.replace(from, to);
};

export function soundPixels(T) {
  const C = T.ShaderChunk;
  C.common += SOUND;
  C.normal_vertex = swap(C.normal_vertex, 'normalize( transformedNormal )', 'facing( transformedNormal )');
  C.normal_fragment_begin = swap(C.normal_fragment_begin, 'normalize( vNormal )', 'facing( vNormal )');
  // check-scene.mjs leaves this last catch out, so that whatever it would have hidden shows as black
  if (globalThis.bareDrawing) return;
  C.opaque_fragment =
    'if(unsound(outgoingLight)||dot(outgoingLight,vec3(1.))>1e4)outgoingLight=vec3(.2);\n' + C.opaque_fragment;
}
