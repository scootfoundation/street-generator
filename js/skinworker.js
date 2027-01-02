// Works out the pictures of materials away from the page, so that it stays quick to use. skinahead.js sends the work.
import { pictures, skinId } from './skinwork.js';
import { getFile } from './keep-trying.js';

const ROAD = /asphalt|coated/; // drawn on top of the picture of asphalt
const scans = {};

/** a picture of a surface, in the form skinwork.js reads. The page asks for the same file, so the browser fetches it once */
const scan = async (k, size) =>
  (scans[k] ||= {
    scan: k,
    image: await createImageBitmap(await getFile(new URL(`../assets/${k}.jpg`, import.meta.url), r => r.blob())),
    repeat: { x: 1 / size },
  });

async function make(q) {
  if (q.scan) {
    await scan(q.scan, q.size);
    scans[q.scan + '_n'] = { scan: q.scan + '_n' }; // used as it is, so its name will do
  } else if (ROAD.test(q.draw)) await scan('road', q.size);
  const r = { ...pictures(scans, q, {}) },
    move = [];
  for (const k in r) {
    const { D, scan } = r[k] || {};
    if (!D) r[k] = { scan }; // a scan as it is: the page has it
    else {
      r[k] = { ...r[k], D: D.data.buffer };
      move.push(D.data.buffer);
    }
  }
  postMessage({ id: skinId(q), r }, move);
}

onmessage = async ({ data }) => {
  try {
    for (const q of data) await make(q);
  } catch (e) {
    postMessage({ error: String(e?.message || e) });
  }
};
