// The native app's own part of the page. The browser app runs as it always does; this lays the traced picture over its 3D view,
// and puts cameras and the app's own finished pictures where its Render box was. See README.md in native/ for how the parts talk.
import { creditBar, creditText } from '../js/credits.js';
import { LAPSES } from '../js/lapse.js';
import { LIGHTS, SHAPES, VERSIONS, all, frame, framed, freeName, moved, newId, size, versions, viewFor } from './cameras.js';
import { cancel, follow, look, made, order, reveal, street } from './desk.js';
import { Traced } from './pictures.js';

const $ = id => document.getElementById(id);
const el = (tag, o = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), o);
  e.append(...kids.filter(k => k != null));
  return e;
};
const button = (text, f, cls = '') => el('button', { type: 'button', textContent: text, onclick: f, className: cls });
const choice = (label, list, now, f) => {
  const s = el('select', { onchange: () => f(list[s.selectedIndex][0]) }, ...list.map(([v, t]) => el('option', { value: v, textContent: t })));
  s.selectedIndex = Math.max(0, list.findIndex(([v]) => (typeof v === 'number' ? Math.abs(v - now) < 0.01 : v === now)));
  return el('label', {}, label, s);
};
const word = (list, v) => list.find(q => (typeof v === 'number' ? Math.abs(q[0] - v) < 0.01 : q[0] === v))?.[1];
const remembered = (k, or) => {
  try {
    return { ...or, ...JSON.parse(localStorage.getItem(k)) };
  } catch {
    return or;
  }
};
const remember = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {} // full: nothing here is worth losing a street for
};

while (!window.appReady) await new Promise(f => setTimeout(f, 50));
const app = window.appReady;
const { view } = app;
const V = $('V');
document.body.dataset.native = '';

const ui = remembered('street-app', { traced: true, long: 2400, samples: 160, people: 'soft', shape: 1.5 });
const small = new Map(Object.entries(remembered('street-app-small', {}))); // a small picture for each camera
let tod = 'day'; // the light in the view
let chosen = null; // the camera being looked through, by its id
let now = { want: 0, look: '', since: 0 }; // the street the live picture is to show
let told = { pictures: [], wrong: null };

/* ---- the live picture ---- */
const traced = new Traced(view, () => (ui.traced ? now.want : 0));
const eye = () => ({ from: view.cam.position.toArray(), at: view.ctl.target.toArray(), fov: view.cam.fov });
/** what the frame of this shape shows of the view */
const within = shape => ({ ...eye(), fov: framed(view.cam.fov, shape, view.cam.aspect) });

/** a street that has changed is sent once it has been left alone for a moment */
function watchStreet() {
  const open = /design|preview/.test(document.body.dataset.screen) && view.S && !view.hidden;
  if (!open) return;
  const l = look(app.st, tod);
  if (l !== now.look) now = { want: 0, look: l, since: performance.now() };
  else if (!now.want && ui.traced && !view.stale && performance.now() - now.since > 500) now.want = street(app.st, tod, eye());
}

/* ---- cameras ---- */
const cams = () => all(app.st);
const camera = () => cams().find(c => c.id === chosen);
const change = f =>
  app.note(st => {
    st.cams = all(st);
    f(st.cams);
  });
const alter = (id, o) => {
  change(l => Object.assign(l.find(c => c.id === id), o));
  paint();
};
/** the light and version on show, for a camera that is to be just like the view */
const asSeen = c => ({ sun: app.st.sun, tod, ver: c?.ver === 'both' ? 'both' : app.st.active });

function add() {
  const c = { id: newId(), name: freeName(cams()), ...within(ui.shape), shape: ui.shape, ...asSeen() };
  change(l => l.push(c));
  chosen = c.id;
  lens();
  paint();
  snap();
}
function useView() {
  const c = camera();
  alter(chosen, { ...within(c.shape), ...asSeen(c) });
  snap();
}
function setLight(t) {
  tod = t;
  $('light').value = t;
}
function goTo(c) {
  chosen = c.id;
  setLight(c.tod);
  if (c.ver !== 'both' && c.ver !== app.st.active) document.querySelector(`[data-v=${c.ver}]`).click();
  if (c.sun !== app.st.sun) {
    app.st.sun = $('day').value = c.sun;
    app.changed(true);
  }
  view.cam.position.fromArray(c.from);
  view.ctl.target.fromArray(c.at);
  lens();
  view.ctl.update();
  view.moved = true;
  paint();
}
/** the view's own lens, so that the chosen camera's frame just fits in it */
function lens() {
  const c = camera();
  if (!c) return;
  view.cam.fov = viewFor(c.fov, c.shape, view.cam.aspect);
  view.cam.updateProjectionMatrix();
  view.moved = true;
}
function drop(id) {
  change(l => l.splice(l.findIndex(c => c.id === id), 1));
  if (chosen === id) chosen = null;
  paint();
}

/** a small picture of what the chosen camera sees, from what is on screen now */
function snap() {
  const c = camera();
  const from = traced.shown;
  if (!c || !from.width || moved(c, within(c.shape))) return;
  const [w, h] = frame(c.shape, from.width, from.height);
  const k = 220 / Math.max(w, h);
  const to = el('canvas', { width: Math.round(w * k), height: Math.round(h * k) });
  to.getContext('2d').drawImage(from, (from.width - w) / 2, (from.height - h) / 2, w, h, 0, 0, to.width, to.height);
  small.delete(c.id);
  small.set(c.id, to.toDataURL('image/jpeg', 0.8));
  while (small.size > 60) small.delete(small.keys().next().value);
  remember('street-app-small', Object.fromEntries(small));
  const i = document.querySelector(`[data-cam="${c.id}"] .cam > :first-child`);
  i?.replaceWith(el('img', { src: small.get(c.id), alt: '' }));
}

/* ---- finished pictures ---- */
function render(c) {
  for (const ver of versions(c)) {
    const [w, h] = size(c.shape, ui.long);
    const which = c.ver === 'both' ? (ver === 'before' ? ', today' : ', proposed') : '';
    order(app.st, {
      name: c.name + which,
      file: `${app.st.name} - ${c.name}${which}`,
      ver,
      sun: c.sun,
      tod: c.tod,
      eye: { from: c.from, at: c.at, fov: c.fov },
      w,
      h,
      samples: ui.samples,
      people: ui.people,
    });
  }
}
/** the view as it is, without keeping a camera for it */
const renderView = () => render({ name: 'View', shape: ui.shape, ...within(ui.shape), ...asSeen() });

const STATES = { waiting: 'Waiting', building: 'Getting the street ready', stopped: 'Stopped', done: 'Finished' };
const standing = q => (q.state === 'tracing' ? `Tracing, ${q.done} of ${q.of}` : q.state === 'failed' ? q.why : STATES[q.state]);

function open(q) {
  const d = el('dialog', { id: 'made' });
  const credit = el('div', { className: 'credit' });
  const close = button('Close', () => d.close());
  d.append(el('div', { className: 'row' }, el('b', { textContent: q.name }), el('span', { className: 'mut', textContent: q.file }), el('div', { className: 'sp' }), button('Show in folder', () => reveal(q.id)), close), el('img', { src: made(q.id), alt: q.name }), credit);
  creditBar(credit, creditText(app.st));
  credit.querySelector('label')?.remove(); // the file is already saved, without it
  d.onclose = () => d.remove();
  d.onkeydown = e => e.stopPropagation();
  document.body.append(d);
  d.showModal();
}

/* ---- the panel ---- */
const panel = el('aside', { id: 'cameras' });
const list = el('div', { id: 'camlist' });
const pics = el('div', { id: 'pics' });
const settings = el('details', {}, el('summary', { textContent: 'Picture settings' }));
const save = (k, v) => {
  ui[k] = v;
  remember('street-app', ui);
};
settings.append(
  choice('Longer side', [[1600, '1600 px'], [2400, '2400 px'], [3600, '3600 px'], [4800, '4800 px']], ui.long, v => save('long', v)),
  choice('Quality', [[32, 'Draft'], [160, 'Finished'], [480, 'Best, slower']], ui.samples, v => save('samples', v)),
  choice('People in motion', [['soft', 'Soft blur'], ['', 'Sharp'], ...Object.keys(LAPSES).filter(k => k !== 'soft').map(k => [k, `${k[0].toUpperCase()}${k.slice(1)} blur`])], ui.people, v => save('people', v)),
);
const every = button('', () => cams().forEach(render), 'go');
panel.append($('go'), el('div', { className: 'row' }, el('h2', { textContent: 'Cameras' }), el('div', { className: 'sp' }), button('Add camera here', add)), list, every, settings, pics);

function card(c) {
  const on = c.id === chosen;
  const pic = small.get(c.id);
  const top = el('button', { type: 'button', className: 'cam', onclick: () => goTo(c) }, pic ? el('img', { src: pic, alt: '' }) : el('i'), el('span', {}, el('b', { textContent: c.name }), el('small', { textContent: [word(SHAPES, c.shape), word(LIGHTS, c.tod), word(VERSIONS, c.ver)].filter(Boolean).join(', ') })));
  top.setAttribute('aria-pressed', on);
  const box = el('div', { className: on ? 'box on' : 'box' }, top);
  box.dataset.cam = c.id;
  if (!on) return box;
  const name = el('input', { type: 'text', value: c.name, maxLength: 60, onchange: () => alter(c.id, { name: name.value.trim() || c.name }) });
  name.setAttribute('aria-label', 'Name of this camera');
  box.append(
    name,
    choice('Shape', SHAPES, c.shape, shape => {
      save('shape', shape);
      alter(c.id, { shape });
      lens();
      snap();
    }),
    choice('Light', LIGHTS, c.tod, t => {
      alter(c.id, { tod: t });
      setLight(t);
    }),
    choice('Street', VERSIONS, c.ver, ver => {
      alter(c.id, { ver });
      goTo(camera());
    }),
    el('div', { className: 'row' }, button('Render', () => render(camera()), 'go'), button('Done', () => ((chosen = null), paint())), el('div', { className: 'sp' }), button('Delete', () => drop(c.id))),
  );
  return box;
}
let painted = '';
function paint() {
  const l = cams();
  painted = JSON.stringify(l);
  if (chosen && !l.some(c => c.id === chosen)) chosen = null;
  list.replaceChildren(...l.map(card));
  if (!l.length) list.append(el('p', { className: 'mut', textContent: 'Move to a view you like and add a camera. It stays there while you look around, and is saved with the street.' }));
  every.hidden = l.length < 2;
  every.textContent = `Render all ${l.length}`;
}
function paintPictures() {
  pics.replaceChildren(
    ...told.pictures.toReversed().map(q => {
      const going = /waiting|building|tracing/.test(q.state);
      const bar = el('i');
      bar.style.width = (q.state === 'tracing' ? (100 * q.done) / q.of : 0) + '%';
      return el(
        'div',
        { className: 'pic' },
        q.state === 'done' ? el('button', { type: 'button', className: 'shot', title: 'Open this picture', onclick: () => open(q) }, el('img', { src: made(q.id), alt: q.name })) : null,
        el('div', { className: 'about' }, el('b', { textContent: q.name }), el('small', { textContent: standing(q) }), going ? el('div', { className: 'bar' }, bar) : null),
        going ? button('Stop', () => cancel(q.id)) : null,
      );
    }),
  );
}

/* ---- what is added to the view ---- */
const light = el('select', { id: 'light', onchange: () => setLight(light.value) }, ...LIGHTS.map(([v, t]) => el('option', { value: v, textContent: t })));
light.setAttribute('aria-label', 'Light');
const kind = el('div', { className: 'seg', id: 'kind' });
for (const [on, t] of [[true, 'Traced'], [false, 'Quick']]) {
  const b = button(t, () => {
    save('traced', on);
    paintKind();
  });
  b.dataset.on = on;
  kind.append(b);
}
const paintKind = () => kind.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.on === String(ui.traced)));
$('cams').append(light, kind);
const hole = el('div', { id: 'frame', hidden: true });
const says = el('div', { id: 'how' });
says.setAttribute('role', 'status');
const away = el('div', { id: 'away', hidden: true }, el('span'), button('Use this view', useView, 'go'), button('Back to camera', () => goTo(camera())));
traced.canvas.after(hole);
V.append(says, away);
V.after(panel);
$('go').textContent = 'Render this view';
$('go').onclick = renderView; // in place of the browser app's own render box

function progress() {
  if (!ui.traced) return tod === 'day' ? '' : 'The quick view is always in daylight';
  if (told.wrong?.id === now.want && now.want) return 'Quick view: this street could not be traced. It needs a graphics card with ray tracing';
  if (!traced.covers) return view.S ? `Quick view while the street is traced, ${Math.round((performance.now() - now.since) / 1000)} s` : '';
  return traced.still ? (traced.samples >= 160 ? 'Finished' : `Sharpening, ${traced.samples} of 160`) : '';
}
let snapped = '';
function tick() {
  watchStreet();
  if (JSON.stringify(cams()) !== painted && !panel.contains(document.activeElement?.closest('input'))) paint(); // another street, or an undo
  const text = progress();
  if (says.textContent !== text) says.textContent = text;
  const c = document.body.dataset.screen === 'preview' ? camera() : null;
  hole.hidden = !c;
  const off = c && moved(c, within(c.shape));
  away.hidden = !off;
  if (!c) return;
  const [w, h] = frame(c.shape, V.clientWidth, V.clientHeight);
  Object.assign(hole.style, { width: `${w}px`, height: `${h}px` });
  away.firstChild.textContent = `You have moved away from “${c.name}”.`;
  // a better small picture, once there is one
  const key = `${c.id} ${now.want} ${JSON.stringify([c.from, c.at, c.shape])}`;
  if (!off && traced.covers && traced.still && traced.samples >= 16 && snapped !== key) {
    snapped = key;
    snap();
  }
}
traced.onchange = () => requestAnimationFrame(tick);
setInterval(tick, 200);
new ResizeObserver(() => camera() && !moved(camera(), within(camera().shape)) && lens()).observe(V);
paint();
paintKind();
follow(s => {
  told = s;
  paintPictures();
});
window.native = { app, traced, cams, goTo, add, render, get told() { return told }, get now() { return now } }; // for tests: native/edit.mjs
