// On a first visit the files take longer to arrive than the street takes to build, and the computer has nothing to do
// meanwhile. So the parts that need no file, or only the pictures of surfaces, are made then. Each is made once: whoever needs it
// later finds it ready, and makes it then if there was no time.
import { textures } from './textures.js';
import { makeProps } from './geoms.js';
import { railProps } from './tram.js';
import { aklProps } from './places/auckland-props.js';
import { MATTER } from './matter.js';
import { skin } from './skins.js';

let drawn = null;
/** the textures drawn in textures.js */
export const drawnTextures = () => (drawn ||= textures());

const PROPS = [makeProps, railProps, aklProps]; // in this order, as the last borrows from the first
let props = null,
  madeProps = 0;
function nextProps() {
  const o = PROPS[madeProps++](props);
  props ||= o;
}
/** street furniture, trams and Auckland's own things */
export function streetProps() {
  while (madeProps < PROPS.length) nextProps();
  return { ...props };
}

const HERE = ['kerb', 'conc', 'roof']; // made from drawn textures, which a worker does not have

const pause = () => new Promise(r => setTimeout(r));

/** make things until done() says the files are here. as: the files so far; scans: a promise for the pictures of surfaces */
export async function whileWaiting(as, scans, done) {
  const steps = [
    drawnTextures,
    ...PROPS.map(() => () => madeProps < PROPS.length && nextProps()),
    null,
    ...HERE.map(k => () => skin(as, MATTER[k], drawnTextures())),
  ];
  for (const step of steps) {
    if (!step) {
      await scans;
      continue;
    }
    await pause();
    if (done()) return;
    step();
  }
}
