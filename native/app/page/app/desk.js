// What the editing page asks of the rest of the app: a street for the live picture, and finished pictures.
import { placeOf } from '../js/real/store.js';

const post = (path, o) => fetch(path, { method: 'POST', body: o ? JSON.stringify(o) : '' });
let last = 0;
const number = () => (last = Math.max(last + 1, Math.floor(Date.now() / 1000) % 4e9)); // never one from before the page was loaded again

/** the street as the builder needs it: this version, without what has nothing to do with how it is built */
const bare = (st, ver) => {
  const { cams, ...s } = structuredClone(st); // its name stays, as it is on the street signs
  return { ...s, active: ver };
};
/** two streets with the same one look the same */
export const look = (st, tod) => JSON.stringify([bare(st, st.active), tod]);

/** has this street built for the live picture. Returns its number, which comes back with every picture of it */
export function street(st, tod, eye) {
  const id = number();
  post('/street', { id, st: bare(st, st.active), geo: placeOf(st), tod, w: 600, h: 400, ...eye });
  return id;
}

/** has a finished picture made. eye: { from, at, fov }. o: w, h, samples, people */
export function order(st, { name, file, ver, sun, tod, eye, ...o }) {
  const id = number();
  post('/order', { id, name, file, st: { ...bare(st, ver), sun }, geo: placeOf(st), tod, ...eye, ...o });
  return id;
}
export const cancel = id => post(`/cancel/${id}`);
export const reveal = id => post(`/reveal/${id}`);
export const made = id => `/made/${id}`;

/** tells f how every picture stands, each time it changes */
export async function follow(f) {
  for (let seq = 0; ; ) {
    const s = await fetch(`/state?after=${seq}`).then(r => r.json()).catch(() => null);
    if (!s) await new Promise(f => setTimeout(f, 500));
    else if (s.seq !== seq) {
      seq = s.seq;
      f(s);
    }
  }
}
