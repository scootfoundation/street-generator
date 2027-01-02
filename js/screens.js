// The app as separate screens: Start, Place (the globe), Design and Preview. With ?old in the address this is not loaded and main.js runs the earlier one-screen app.
// There is still one street and one 3D view. Design shows that view small, in a corner; Preview gives it the whole window.
import { sample } from './model.js';
import { goldenButton } from './golden.js';
import { placeOf, addPlace, recallPlace, good } from './real/store.js';
const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e };
const SAMPLES = {
  dominion: { name: 'Dominion Road', where: 'Auckland', note: 'Light rail and bike lanes through a shopping village.', img: 'dominion', make: () => ({ ...sample('dominion'), active: 'after' }), credit: 1 },
  first: { name: 'First Avenue', where: 'New York', note: 'Wider footpaths, a bike lane and bus stops on an avenue.', img: 'first', make: () => sample('') },
};
const LIST = 'street-generator-streets', GEO = 'street-generator-streets-place-', MOST = 4, TITLE = document.title;
let C = null, cur = null, picker = null, ask = false, want = null;
/** the screen showing now, and whether a street is still on its way */
export let screen = 'start', waiting = false;
export const showing = () => (screen === 'design' || screen === 'preview') && !!cur;

/* ---- the last few streets someone has worked on. Kept apart from the one-screen app's own saved street, which is only ever read ---- */
const read = () => { try { const l = JSON.parse(localStorage.getItem(LIST)); return Array.isArray(l) ? l.filter(r => r?.id && r.st) : null } catch { return null } };
function write(l) {
  l = l.slice(0, MOST); for (; ;) {
    try { const used = new Set(l.map(r => r.st.real).filter(Boolean).map(k => GEO + k)); for (const k of Object.keys(localStorage)) if (k.startsWith(GEO) && !used.has(k)) localStorage.removeItem(k); for (const r of l) { const k = r.st.real, g = k && placeOf(r.st); if (g && !localStorage.getItem(GEO + k)) localStorage.setItem(GEO + k, JSON.stringify(g)) } localStorage.setItem(LIST, JSON.stringify(l)); return } catch { if (l.length < 2) return; l = l.slice(0, -1) } // storage is full: the oldest makes room
  }
}
const ready = st => { if (st.real && !placeOf(st)) try { const g = JSON.parse(localStorage.getItem(GEO + st.real)); if (good(g)) addPlace(st.real, g) } catch { } return C.valid(st) };
/** called on every change. A sample that was only looked at is not kept. */
export function save(st, edited) { if (!cur) return; cur.kept ||= !!edited; if (!cur.kept) return; const l = read() || [], old = l.find(r => r.id === cur.id); write([{ id: cur.id, sample: cur.sample, link: cur.link, at: Date.now(), pic: old?.pic, st }, ...l.filter(r => r !== old)]) }
/** a small picture of the street as it stands, for its card on Start */
function snap() { const v = C.app.view, l = cur?.kept && read(), r = l && l.find(r => r.id === cur.id); if (!r || !v?.S || v.hidden || v.rendering) return; try { const g = $('gl'), c = el('canvas'), w = c.width = 360, h = c.height = 240, k = Math.max(w / g.width, h / g.height); v.moved = true; v.frame(); c.getContext('2d').drawImage(g, (w - g.width * k) / 2, (h - g.height * k) / 2, g.width * k, g.height * k); r.pic = c.toDataURL('image/jpeg', .75); write(l) } catch (e) { console.warn(e) } }
/** first visit: bring across a street edited in the one-screen app */
function bring() {
  if (read()) return; const l = [], bare = s => JSON.stringify({ ...s, active: 0, sun: 0 }, (k, v) => k === 'id' ? undefined : v);
  for (const [k, s] of [['street-generator-1', 'first'], ['street-generator-1-dominion-2', 'dominion']]) try { const st = JSON.parse(localStorage.getItem(k)); if (!st) continue; recallPlace(st.real); if (C.valid(st) && bare(st) !== bare(SAMPLES[s].make())) l.push({ id: 'old-' + s, at: 0, st }) } catch { } write(l);
}

/* ---- moving between screens. Each one is a step in the browser's history, so Back works and a reload stays put ---- */
const url = () => location.pathname + (screen === 'start' || screen === 'place' ? '' : (cur?.link || '').replace('&', '?')) + (screen === 'start' ? '' : '#' + screen);
const state = () => ({ screen, id: cur?.id, sample: cur?.sample });
function show(s, how = 'push') {
  if (screen !== s) snap(); const was = screen; screen = s; document.body.dataset.screen = s; document.title = s === 'start' || s === 'place' || !cur ? TITLE : `${C.app.st.name} · ${TITLE}`; if (how) history[how + 'State'](state(), '', url());
  const v = C.app.view, on = showing(); if (v) v.hidden = !on; C.app.tool('move'); if (s !== 'place' && picker) picker.root.hidden = true; $('opt').setAttribute('aria-pressed', false);
  $('back').textContent = s === 'preview' ? 'Design' : 'Start'; if (s === 'start') cards(); if (s === 'place') globe();
  if (s === 'design') { $('planw').append($('hint'), $('opt')); $('side').append($('set')); $('set').hidden = innerWidth < 900; C.scene() } // what the street is made of sits beside the plan
  if (s === 'preview') { $('V').append($('hint'), $('set')); $('set').hidden = true; $('day').value = C.app.st.sun }
  if (on && v && (v.stale || !v.S) && !waiting) setTimeout(C.build3d); if (was !== s && was !== 'place' && how !== 'replace') ({ start: $('home').querySelector('button'), design: $('see'), preview: $('back') })[s]?.focus({ preventScroll: true });
}
const go = s => { if (!C.busy() && s !== screen) show(s) };
function wait(t, pic) { waiting = true; const V = $('V'); V.classList.add('wait'); V.style.backgroundImage = pic ? `url(assets/start/${pic}.jpg)` : ''; $('load').hidden = false; if (C.app.view) { $('lt').textContent = t; $('lb').style.width = '92%' } }
/** the 3D view has finished with a street, or given up on it */
export function built() { if (!waiting || !cur) return; waiting = false; $('V').classList.remove('wait'); $('V').style.backgroundImage = ''; $('load').hidden = true }
/** open a street: from a card, a file, the globe or an address */
export function open(st, { id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), sample: s, link = '', kept = true, to = 'design', how = 'push' } = {}) {
  if (screen !== 'start') snap(); cur = { id, sample: s, link: link || (s ? '&sample=' + s : ''), kept }; wait('Building the street', s && SAMPLES[s].img); C.app.load(st); show(to, how); C.app.refresh();
}
const openSample = (k, o) => open(SAMPLES[k].make(), { sample: k, kept: false, ...o });
function reopen(r, o) { if (!ready(r.st)) { C.say('That street could not be opened.'); return false } open(r.st, { id: r.id, sample: r.sample, link: r.link, ...o }); return true }

addEventListener('popstate', e => {
  if (!C) return; if (C.busy() || !$('out').hidden) { if (!C.busy()) $('oc').click(); return history.pushState(state(), '', url()) } // Back from a finished picture closes the picture
  restore(e.state, null);
});
/** put back the street and screen a history entry was made with */
function restore(s, how) {
  if (s?.screen === 'place') return show('place', how); if (s?.screen !== 'design' && s?.screen !== 'preview') return show('start', how);
  if (cur && s.id === cur.id) return show(s.screen, how); const r = read()?.find(r => r.id === s.id), o = { id: s.id, to: s.screen, how: how || 'replace' }; if (r && reopen(r, o)) return; if (SAMPLES[s.sample]) return openSample(s.sample, o); show('start', 'replace');
}

/* ---- Place ---- */
async function getPicker() {
  if (picker) return picker; const { Picker } = await import('./real/picker.js');
  picker = new Picker((st, miss) => { const k = picker.pack, plain = k !== 'own' && picker.len === 360; open(st, { link: plain ? `&place=${picker.at.map(v => v.toFixed(5)).join()}&pack=${k}` : '', how: want ? 'replace' : 'push', to: want || 'design' }); want = null; if (miss.length) C.say(`This street is too narrow for everything. Left out: ${miss.join(', ')}.`, 9000) });
  picker.onclose = () => { if (screen === 'place') show('start') }; $('rx').textContent = 'Back to start'; return picker;
}
async function globe() { try { const p = await getPicker(); if (screen === 'place' && p.root.hidden) p.open() } catch (e) { console.error(e); show('start', 'replace'); note('The map did not load. Check your connection and try again.') } }
async function straight(at, pack, to) { want = to; cur = null; screen = to; document.body.dataset.screen = to; wait('Reading the map for this place'); C.say('Reading the map for this place. This usually takes 5 to 15 seconds.', 30000); try { const p = await getPicker(); await p.direct(...at, pack) } catch (e) { console.error(e) } if (!cur) { want = null; waiting = false; C.say('', 1); show('place', 'replace') } }

/* ---- Start ---- */
const note = t => { $('sn').textContent = t };
const ago = t => { if (!t) return 'From your last visit'; const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'Just now' : m < 60 ? `${m} minutes ago` : m < 1440 ? `${Math.round(m / 60)} ${m < 90 ? 'hour' : 'hours'} ago` : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'long' }) };
function card(img, name, where, text, f, credit) { const b = el('button', 'card'), p = el('span', 'ph'); b.type = 'button'; if (img) { const i = el('img'); i.src = img; i.alt = ''; p.append(i) } const t = el('span', 'tx'); t.append(el('b', '', name), el('span', 'mut', where), el('span', '', text)); if (credit) t.append(el('small', 'mut', 'Map data © OpenStreetMap contributors')); b.append(p, t); b.onclick = f; return b }
function cards() {
  note(''); const l = (read() || []).filter(r => ready(r.st)), m = $('mine'); m.textContent = ''; $('mineh').hidden = !l.length;
  for (const r of l) { const d = el('div', 'own'), b = el('button', 'cont'); b.type = 'button'; const i = el(r.pic ? 'img' : 'i'); if (r.pic) { i.src = r.pic; i.alt = '' } const t = el('span'); t.append(el('b', '', r.st.name), el('span', 'mut', ago(r.at))); b.append(i, t); b.onclick = () => reopen(r); const x = el('button', 'rm', 'Remove'); x.type = 'button'; x.setAttribute('aria-label', `Remove ${r.st.name}`); x.onclick = () => { if (x.dataset.sure) { write((read() || []).filter(q => q.id !== r.id)); if (cur?.id === r.id) cur.kept = false; cards() } else { x.dataset.sure = 1; x.textContent = 'Remove for good?'; x.onblur = () => { delete x.dataset.sure; x.textContent = 'Remove' } } }; d.append(b, x); m.append(d) }
}
function build() {
  const h = el('section'); h.id = 'home'; h.innerHTML = '<div class="in"><h1>See what a street could become</h1><p class="lead">Choose a street, change it, then look around it in 3D.</p><div id="cards"></div><p id="sn" role="status"></p><h2 id="mineh" hidden>Your streets</h2><div id="mine"></div><p class="cr mut">Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. Heights, roofs and trees from LINZ, Auckland Council and the U.S. Geological Survey.</p><p class="ft"><button type="button" id="of">Open a street file</button><a href="CREDITS.txt">All credits</a></p></div>'; document.body.prepend(h);
  for (const k in SAMPLES) { const s = SAMPLES[k]; $('cards').append(card(`assets/start/${s.img}.jpg`, s.name, s.where, s.note, () => openSample(k), s.credit)) } $('cards').append(card('assets/start/place.jpg', 'Pick a real place', 'New York City and New Zealand', 'Drop a pin on a street and choose what it should become.', () => go('place'), 1));
  const pick = v => { $('file').value = v; $('file').onchange({ target: $('file') }) }; $('of').onclick = () => pick('open'); for (const v of ['dominion', 'reset']) $('file').querySelector(`[value=${v}]`).remove();
  const H = document.querySelector('header'), bt = (id, t, f, c) => { const b = el('button', c, t); b.id = id; b.type = 'button'; b.onclick = f; return b }; H.prepend(bt('back', 'Start', () => go(screen === 'preview' ? 'design' : 'start'))); H.append(bt('shr', 'Share', share), bt('see', 'Preview', () => go('preview'), 'go'));
  const side = el('aside'); side.id = 'side'; side.append(el('h2', '', 'Surroundings')); document.querySelector('main').append(side); $('V').append(bt('big', 'Open preview', () => go('preview'))); $('opt').textContent = 'Surroundings';
  const d = el('label', '', 'Time of day'), r = el('input'); d.id = 'dayl'; r.id = 'day'; r.type = 'range'; r.min = 0; r.max = 1; r.step = .01; r.setAttribute('aria-label', 'Time of day, morning to evening'); r.oninput = () => { C.app.st.sun = +r.value; if (C.app.view?.S) C.app.view.setSun(+r.value) }; r.onchange = () => C.app.changed(); d.append(r); $('cams').append(d, goldenButton(r));
}
/** Share starts with a picture of both versions, so ask for that render and go straight to the share panel afterwards */
async function share() { if (C.busy() || !C.app.view?.S) return; await $('go').onclick(); if (!$('rb')) return; ask = true; $('rb').checked = true; $('set').querySelector('b').textContent = 'Make a picture to share'; $('rg').textContent = 'Make it'; $('rb').closest('label').hidden = true; $('go').addEventListener('click', () => { ask = false }, { once: true }) }
export function rendered() { if (ask && !$('osh').hidden && $('share').hidden) $('osh').click(); ask = false }

export async function start(c) {
  C = c; await new Promise(r => { const l = el('link'); l.rel = 'stylesheet'; l.href = 'js/screens.css'; l.onload = l.onerror = r; document.head.append(l) }); build(); bring();
  const q = new URLSearchParams(location.search), to = location.hash === '#design' ? 'design' : 'preview', p = (q.get('place') || '').split(',').map(Number), s = history.state;
  if (s?.screen && (s.screen !== 'start' || !location.hash)) { const r = read()?.find(r => r.id === s.id); if (r || SAMPLES[s.sample] || s.screen === 'start' || s.screen === 'place') return restore(s, 'replace') }
  if (p.length === 2 && Math.abs(p[0]) < 80 && Math.abs(p[1]) <= 180) return void straight(p, q.get('pack'), to);
  const k = q.get('sample'); if (Object.hasOwn(SAMPLES, k || '')) return openSample(k, { to, how: 'replace' }); show('start', 'replace');
}
