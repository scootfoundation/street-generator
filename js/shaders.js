// The graphics card's programs. On Windows each one takes a good part of a second to prepare on a first visit, and a street
// needs some dozens of them. Asked for one at a time, as they are met while drawing, each waits for the one before. So ask for all
// of them at once, before anything is drawn: the browser then prepares several side by side.
import * as T from 'three';

/**
 * A black surrounding of the size the real one will have. The programs differ with and without a surrounding, so without
 * this the first picture, which is what the real one is made from, needs a whole set of programs that is never used again.
 */
export function noSurroundings(view) {
  const blank = new T.WebGLCubeRenderTarget(view.cubeRT.width, { type: T.HalfFloatType, generateMipmaps: false });
  view.R.initRenderTarget?.(blank);
  const env = view.pm.fromCubemap(blank.texture);
  blank.dispose();
  return env;
}

/** ask for every program the street needs, as it will be drawn: into a picture with no film curve */
export function askForAll(view) {
  const { R, scene, cam } = view,
    target = R.getRenderTarget(),
    curve = R.toneMapping;
  R.setRenderTarget(view.cubeRT, 0);
  R.toneMapping = T.NoToneMapping;
  R.compile(scene, cam);
  R.toneMapping = curve;
  R.setRenderTarget(target);
}
