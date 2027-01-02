import { TYPES, PRESETS, PATTERNS, preset, sample, resolve, width, checks, id } from './model.js';
import { blurChoice, blurOf } from './lapse.js';
import { Plan } from './plan.js';
import { Section } from './section.js';
import { hasRealGround } from './ground.js';
import { panel } from './share.js';
import { creditBar, creditLink, creditText, toSave } from './credits.js';
import { siteOf, known, fetchLandmarks } from './real/landmarks.js';
import { fetchSurvey } from './around/survey.js';
import { startSkins } from './skinahead.js';
import { fetchHorizon } from './real/horizon.js';
import { regionAt, noteFor } from './real/regions.js';
import { placeOf, addPlace, keepPlace, recallPlace, good } from './real/store.js';
const $ = i => document.getElementById(i),
  KEY =
    'street-generator-1' +
    (document.documentElement.dataset.sample ? '-' + document.documentElement.dataset.sample + '-2' : ''),
  clone = o => JSON.parse(JSON.stringify(o)),
  esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const valid = s =>
  s &&
  s.v === 1 &&
  Array.isArray(s.pts) &&
  s.pts.length > 1 &&
  s.pts.every(p => isFinite(p.x) && isFinite(p.z)) &&
  ['before', 'after'].every(
    v =>
      s.ver?.[v]?.length &&
      s.ver[v].every(q => isFinite(q.u) && q.strips?.length && q.strips.every(t => TYPES[t.t] && t.w > 0)),
  ) &&
  Array.isArray(s.cross) &&
  PATTERNS[s.build?.L?.mix] &&
  PATTERNS[s.build?.R?.mix] &&
  (!s.tails ||
    ['a', 'b'].every(
      k => Array.isArray(s.tails[k]) && s.tails[k].every(p => isFinite(p.x) && isFinite(p.z)),
    )) &&
  (!s.real || !!placeOf(s));
/* the version with separate Start, Design and Preview screens ; null in the earlier one-screen app, kept at ?old */
const flow = document.documentElement.dataset.flow ? await import('./screens.js') : null;
let view = null,
  downloads = null,
  undo = [],
  redo = [],
  snap = null,
  tmr = 0;

const app = {
  st: null,
  R: null,
  sel: {},
  under: null,
  edit(f) {
    undo.push(JSON.stringify(this.st));
    redo = [];
    f(this.st);
    this.changed();
  },
  begin() {
    snap = JSON.stringify(this.st);
  },
  live(f) {
    f(this.st);
    this.R = resolve(this.st);
    plan.draw();
    sec.draw();
    head();
  },
  commit(ch) {
    if (ch) {
      undo.push(snap);
      redo = [];
      this.changed();
    }
    snap = null;
  },
  changed(now) {
    const st = this.st;
    this.R = resolve(st);
    if (!st.ver[st.active].some(s => s.id === this.sel.sec))
      this.sel = { ...this.sel, sec: st.ver[st.active][0].id };
    this.refresh();
    this.save();
    clearTimeout(tmr);
    tmr = setTimeout(build3d, now ? 0 : 260);
  },
  save() {
    const st = this.st;
    if (flow) flow.save(st, undo.length);
    else
      try {
        localStorage.setItem(KEY, JSON.stringify(st));
        if (st.real) keepPlace(st.real);
      } catch {}
  },
  /** an edit to what is kept with the street but is no part of how it is built, such as its cameras (native/app): nothing is built again */
  note(f) {
    undo.push(JSON.stringify(this.st));
    redo = [];
    f(this.st);
    top();
    this.save();
  },
  /** swap in another street altogether: nothing to undo back to, and every view starts afresh */
  load(st) {
    undo = [];
    redo = [];
    fresh = true;
    sec.i = null;
    this.sel = {};
    this.under = null;
    this.st = st;
    this.changed();
    if ($('plan').clientWidth) plan.fit();
    else plan.w = 0;
  },
  refresh() {
    plan.draw();
    sec.draw();
    head();
    editRow();
    top();
  },
  select(s) {
    if (s.sec && s.sec !== this.sel.sec) sec.i = null;
    this.sel = { sec: this.sel.sec, ...s };
    this.refresh();
  },
  tool(t) {
    plan.setTool(t);
    document
      .querySelectorAll('[data-tool]')
      .forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === t));
    this.hint();
  },
  hint() {
    const t = plan.tool,
      n = plan.draft?.length || 0,
      h = $('hint');
    h.textContent =
      {
        draw: n ? 'Keep clicking to add points.' : 'Click where the street starts, then along its length.',
        sec: 'Click the street where the cross section changes.',
        cross: 'Click the street where a side street meets it.',
        bend: 'Click the street to add a point you can drag.',
      }[t] || '';
    if (t !== 'move') {
      if (n > 1) btn(h, 'Finish', () => plan.finish());
      btn(h, 'Cancel', () => this.tool('move'));
    }
  },
  addSection(u) {
    this.edit(st => {
      const L = this.R.L,
        l = this.R.layout(u * L)
          .filter(q => q.w > 0.25)
          .map(q => ({ t: q.t, w: +(q.w0 ?? q.w).toFixed(1), d: q.d })),
        s = { id: id(), u, strips: l };
      st.ver[st.active].push(s);
      this.sel = { sec: s.id };
    });
    sec.i = null;
    this.refresh();
  },
  addCross(u) {
    const s = u * this.R.L;
    if (this.R.cross.some(c => Math.abs(c.s - s) < 30))
      return say('Side streets need to be at least 30 m apart.');
    this.edit(st => {
      const c = { id: id(), u, cw: 9.5 };
      st.cross.push(c);
      this.sel = { ...this.sel, cross: c.id, pt: undefined };
    });
  },
  camera() {
    if (!view?.S) return null;
    const c = view.cam.position,
      t = view.ctl.target;
    return { x: c.x, z: c.z, dx: t.x - c.x, dz: t.z - c.z };
  },
  moveCamera(x, z) {
    const c = view.cam.position,
      dx = x - c.x,
      dz = z - c.z;
    c.x = x;
    c.z = z;
    view.ctl.target.x += dx;
    view.ctl.target.z += dz;
    view.moved = true;
  },
};
const btn = (el, t, f, c) => {
  const b = document.createElement('button');
  b.textContent = t;
  if (c) b.className = c;
  b.onclick = f;
  el.append(b);
  return b;
};
let sayT;
function say(t, ms = 3500) {
  $('hint').textContent = t;
  clearTimeout(sayT);
  sayT = setTimeout(() => app.hint(), ms);
}
const plan = new Plan($('plan'), app),
  sec = new Section($('svg'), app);
app.__plan = u => plan.edgePt(u * app.R.L, 0);

function top() {
  document
    .querySelectorAll('[data-v]')
    .forEach(b => b.setAttribute('aria-pressed', b.dataset.v === app.st.active));
  $('undo').disabled = !undo.length;
  $('redo').disabled = !redo.length;
  if (document.activeElement !== $('name')) $('name').value = app.st.name;
}
function head() {
  const S = sec.sec(),
    l = app.R.secs,
    i = l.findIndex(s => s.id === S.id),
    h = $('sh'),
    key = [
      S.id,
      i,
      width(S.strips).toFixed(1),
      (S.u * app.R.L).toFixed(0),
      l.length,
      app.st.active,
      app.sel.cross,
      app.sel.pt,
    ].join();
  if (h.dataset.k === key) return;
  h.dataset.k = key;
  h.textContent = '';
  const t = document.createElement('h2');
  t.textContent = `Cross section ${String.fromCharCode(65 + i)}`;
  const m = document.createElement('span');
  m.className = 'mut';
  m.textContent = `${(S.u * app.R.L).toFixed(0)} m along, ${width(S.strips).toFixed(1)} m wide`;
  h.append(t, m);
  const s = document.createElement('select');
  s.setAttribute('aria-label', 'Start from a template');
  s.innerHTML =
    '<option value="">Use a template</option>' +
    Object.keys(PRESETS)
      .map(k => `<option>${k}</option>`)
      .join('');
  s.onchange = () => {
    if (s.value)
      app.edit(() => {
        sec.sec().strips = preset(s.value);
        sec.i = null;
      });
  };
  h.append(s);
  if (l.length > 1)
    btn(h, 'Delete', () =>
      app.edit(st => {
        st.ver[st.active] = st.ver[st.active].filter(q => q.id !== S.id);
      }),
    );
  const c = app.st.cross.find(c => c.id === app.sel.cross);
  if (c) {
    const d = document.createElement('div');
    d.className = 'row';
    d.style.cssText = 'width:100%;padding-top:7px;border-top:1px solid var(--line)';
    d.innerHTML =
      '<b>Side street</b><span>carriageway</span><input type="number" id="cw" min="3" max="24" step="0.5" style="width:76px" aria-label="Side street carriageway width in metres"><span>m</span>';
    h.append(d);
    const n = d.querySelector('input');
    n.value = c.cw;
    n.onchange = () => {
      const v = +n.value;
      if (v >= 3 && v <= 24)
        app.edit(st => {
          st.cross.find(q => q.id === c.id).cw = v;
        });
    };
    btn(d, 'Remove side street', () =>
      app.edit(st => {
        st.cross = st.cross.filter(q => q.id !== c.id);
        app.sel.cross = null;
      }),
    );
  }
  if (app.sel.pt != null && app.st.pts.length > 2 && app.st.pts[app.sel.pt])
    btn(h, 'Remove this bend', () =>
      app.edit(st => {
        st.pts.splice(app.sel.pt, 1);
        app.sel.pt = null;
      }),
    );
}
function editRow() {
  const e = $('ed'),
    S = sec.sec(),
    i = sec.i,
    q = S.strips[i];
  e.textContent = '';
  $('warn').textContent = checks(S.strips)
    .map(c => c.msg)
    .join(' ');
  if (!q) {
    const s = document.createElement('span');
    s.className = 'mut';
    s.textContent = 'Click a strip to edit it, or drag the handles between strips. Widths are in metres.';
    e.append(s);
  } else {
    const s = document.createElement('select');
    s.setAttribute('aria-label', 'Strip type');
    s.innerHTML = Object.entries(TYPES)
      .map(([k, t]) => `<option value="${k}">${t.name}</option>`)
      .join('');
    s.value = q.t;
    s.onchange = () =>
      app.edit(() => {
        sec.sec().strips[i].t = s.value;
      });
    e.append(s);
    const set = v =>
      app.edit(() => {
        sec.sec().strips[i].w = +Math.min(30, Math.max(0.3, v)).toFixed(2);
      });
    btn(e, '−', () => set(q.w - 0.1)).setAttribute('aria-label', 'Narrower');
    const n = document.createElement('input');
    n.type = 'number';
    n.step = 0.1;
    n.min = 0.3;
    n.max = 30;
    n.value = q.w;
    n.style.width = '76px';
    n.setAttribute('aria-label', 'Width in metres');
    n.onchange = () => isFinite(n.valueAsNumber) && set(n.valueAsNumber);
    e.append(n, 'm');
    btn(e, '+', () => set(q.w + 0.1)).setAttribute('aria-label', 'Wider');
    if (TYPES[q.t].dir)
      btn(e, 'Flip direction', () =>
        app.edit(() => {
          const a = sec.sec().strips[i];
          a.d = -a.d;
        }),
      );
    const mv = d =>
      app.edit(() => {
        const a = sec.sec().strips;
        [a[i], a[i + d]] = [a[i + d], a[i]];
        sec.i = i + d;
      });
    btn(e, 'Move left', () => mv(-1)).disabled = !i;
    btn(e, 'Move right', () => mv(1)).disabled = i === S.strips.length - 1;
    btn(e, 'Remove', () =>
      app.edit(() => {
        sec.sec().strips.splice(i, 1);
        sec.i = null;
      }),
    ).disabled = S.strips.length < 2;
  }
  const o = app.R.secs.filter(x => x.id !== S.id).length,
    x = document.createElement('div');
  if (!q && o)
    btn(e, 'Copy to every cross section', () =>
      app.edit(st => {
        for (const z of st.ver[st.active]) z.strips = clone(sec.sec().strips);
      }),
    );
  if (!q)
    btn(e, app.st.active === 'after' ? "Copy to today's street" : 'Copy to the proposal', () => {
      app.edit(st => {
        const v = st.active === 'after' ? 'before' : 'after';
        st.ver[v] = st.ver[st.active].map(z => ({ ...clone(z), id: id() }));
      });
      say('Copied.');
    });
}
$('add').innerHTML =
  '<span class="mut">Add</span>' +
  Object.entries(TYPES)
    .map(([k, t]) => `<button data-add="${k}"><i style="background:${t.c}"></i>${t.name}</button>`)
    .join('');
$('add').onclick = e => {
  const k = e.target.closest('[data-add]')?.dataset.add;
  if (k)
    app.edit(() => {
      const a = sec.sec().strips,
        i = sec.i ?? Math.floor(a.length / 2) - 1;
      a.splice(i + 1, 0, {
        t: k,
        w: TYPES[k].w,
        d: app.st.drive === 'left' ? (i + 1 > a.length / 2 ? -1 : 1) : 1,
      });
      sec.i = i + 1;
    });
};

function scene() {
  const s = $('set'),
    st = app.st,
    mix = v =>
      Object.entries(PATTERNS)
        .map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`)
        .join(''),
    side = (k, n) =>
      `<label>${n}<select data-b="${k}.mix">${mix(st.build[k].mix)}</select></label><div class="two"><input type="number" min="2" max="24" data-b="${k}.min" value="${+st.build[k].min}" aria-label="${n}: fewest storeys"><span>to</span><input type="number" min="2" max="24" data-b="${k}.max" value="${+st.build[k].max}" aria-label="${n}: most storeys"><span>storeys</span></div>`;
  s.innerHTML =
    side('L', 'Buildings on the left') +
    side('R', 'Buildings on the right') +
    `<label>Sun, morning to evening<input type="range" id="sun" min="0" max="1" step=".01" value="${+st.sun}"></label><div style="display:contents">${hasRealGround(st) ? `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="hreal" ${(st.hills?.real ?? true) ? 'checked' : ''} style="width:auto">Real hills, from survey heights</label>` : ''}<label>Climb from start to end<output id="climbv"></output><input type="range" id="climb" min="-20" max="20" step="1" value="${+st.hills?.climb || 0}"></label><label>Dip or crest in the middle<output id="crestv"></output><input type="range" id="crest" min="-10" max="10" step=".5" value="${+st.hills?.crest || 0}"></label></div><label>How busy<input type="range" id="busy" min="0" max="1" step=".05" value="${+st.busy}"></label><div class="two"><span>Drive on the</span><div class="seg"><button data-d="right" aria-pressed="${st.drive !== 'left'}">right</button><button data-d="left" aria-pressed="${st.drive === 'left'}">left</button></div></div><button id="seed">Different buildings</button>`;
  s.querySelectorAll('[data-b]').forEach(
    i =>
      (i.onchange = () => {
        const [k, f] = i.dataset.b.split('.');
        app.edit(st => {
          const b = st.build[k];
          b[f] = f === 'mix' ? i.value : Math.min(24, Math.max(2, Math.round(+i.value) || 2));
          if (b.min > b.max) f === 'min' ? (b.max = b.min) : (b.min = b.max);
        });
        scene();
      }),
  );
  $('sun').oninput = e => {
    st.sun = +e.target.value;
    view?.S && view.setSun(st.sun);
  };
  $('sun').onchange = () => {
    app.changed();
  };
  const metres = k => {
    const v = +$(k).value;
    $(k + 'v').textContent =
      ' ' +
      (v ? `${Math.abs(v)} m ${k === 'climb' ? (v > 0 ? 'up' : 'down') : v > 0 ? 'crest' : 'dip'}` : 'level');
  };
  for (const k of ['climb', 'crest']) {
    metres(k);
    $(k).oninput = () => metres(k);
    $(k).onchange = e =>
      app.edit(st => {
        st.hills = { ...st.hills, [k]: +e.target.value };
      });
  }
  if ($('hreal'))
    $('hreal').onchange = e =>
      app.edit(st => {
        st.hills = { ...st.hills, real: e.target.checked };
      });
  $('busy').onchange = e =>
    app.edit(st => {
      st.busy = +e.target.value;
    });
  $('seed').onclick = () =>
    app.edit(st => {
      st.seed = (1 + Math.random() * 9999) | 0;
    });
  s.querySelectorAll('[data-d]').forEach(
    b =>
      (b.onclick = () => {
        if (st.drive === b.dataset.d) return;
        app.edit(st => {
          st.drive = b.dataset.d;
          for (const v of ['before', 'after'])
            for (const q of st.ver[v]) {
              const l = q.strips.filter(x => TYPES[x.t].dir);
              if (new Set(l.map(x => x.d)).size > 1) for (const x of l) x.d = -x.d;
            }
        });
        scene();
      }),
  );
}

/* ---- 3D ---- */
/** build the scene; if that fails, say so over the empty view and hold back the Render button */
function make(R) {
  let ok = true;
  try {
    view.build(R);
  } catch (e) {
    console.error(e);
    view.S = null;
    ok = false;
  }
  $('fail').hidden = ok;
  $('go').disabled = !ok;
  flow?.built();
  return ok;
}
let fresh = true,
  direct = null; // a place named in the address: wait for it rather than build another street first
const visible = () => (flow ? flow.showing() : innerWidth >= 900 || document.body.dataset.tab === 'view');
/** the main junctions of a real street, the one nearest its middle first */
function junctions({ cross, L }) {
  const l = cross
    .filter(c => !c.minor && !c.ghost && c.s > L * 0.1 && c.s < L * 0.9)
    .map(c => c.s)
    .sort((a, b) => Math.abs(a - L / 2) - Math.abs(b - L / 2));
  return l.length ? l : [L / 2];
}
/** what a real place borrows from elsewhere, or '' */
const placeNote = () => (app.R.geo ? noteFor(regionAt(app.R.geo.lat, app.R.geo.lon)) : '');
/** build the street on show. The skyline of a new place is fetched first (under a second), as a landmark close by would otherwise mean building everything twice */
let waiting = '',
  asked = '';
function build3d() {
  if (!view) return;
  if (!visible()) {
    view.stale = true;
    return;
  }
  {
    const at = siteOf(app.st),
      k = at && at.lat + ',' + at.lon;
    if (app.st.real) fetchHorizon(at); // not waited for: with luck it is there when the street is, and the first view can face it
    if (at && !known(at) && asked !== k) {
      if (waiting === k) return;
      waiting = k;
      return Promise.all([fetchLandmarks(at), fetchSurvey(at)]).then(() => {
        asked = k;
        if (waiting === k) {
          waiting = '';
          build3d();
        }
      });
    }
    waiting = '';
  }
  view.stale = false;
  creditLink($('osm'), app.st, placeNote());
  if (view.rendering) return void (view.stale = true);
  view.resize();
  if (!make(app.R)) return;
  if (fresh) {
    fresh = false;
    view.look(
      app.R.where.nzKit && app.R.where.made ? 'road' : 'balcony',
      app.R.geo ? junctions(app.R) : (app.R.cross.find(c => c.name && !c.minor)?.s ?? app.R.L * 0.28),
    );
  }
  plan.draw();
}
/** a button in place of the loading bar */
function offerReload() {
  const b = document.createElement('button');
  b.className = 'go';
  b.id = 'lagain';
  b.textContent = 'Try again';
  b.style.marginTop = '8px';
  b.onclick = () => location.reload();
  $('lb').parentNode.replaceWith(b);
}
/** the first screen comes before anything the 3D street needs: resolves once it is on show with its pictures, or after 3 seconds */
async function shown() {
  if (flow.screen !== 'start') return;
  performance.mark('street: start screen');
  const frame = () => new Promise(r => setTimeout(r, 50));
  await frame(); // two turns, so that it is drawn. Not an animation frame, as a hidden tab has none
  await Promise.race([
    Promise.all([...document.querySelectorAll('#cards img')].map(i => i.decode().catch(() => {}))),
    new Promise(r => setTimeout(r, 3000)),
  ]);
  await frame();
}
async function start3d() {
  window.fetchStreet?.();
  startSkins();
  try {
    const { View, loadAssets } = await import('./view3d.js').catch(e => {
      window.partMissing?.();
      throw e;
    });
    const font = Promise.race([
      document.fonts.load('700 40px Overpass').catch(() => {}),
      new Promise(r => setTimeout(r, 2500)),
    ]);
    const as = await loadAssets(p => {
      $('lb').style.width = p * 92 + '%';
    });
    performance.mark('street: files here');
    await font;
    if (direct) {
      $('lt').textContent = 'Reading the map for this place';
      await direct;
    }
    $('lt').textContent = 'Building the street';
    await new Promise(r => setTimeout(r, 30));
    view = new View($('gl'), as);
    performance.mark('street: view made');
    view.onmove = () => plan.draw();
    view.onland = () => build3d();
    app.view = view;
    view.hidden = !visible();
    await build3d();
    performance.mark('street: ready');
    $('load').hidden = !flow?.waiting;
    window.appReady = app;
    sessionStorage.removeItem('parts-missing');
  } catch (e) {
    console.error(e);
    if (window.reloading) return;
    $('lt').textContent = /webgl/i.test(e.message)
      ? 'This browser has no 3D graphics (WebGL) available, so only the plan works here.'
      : 'Some of the files did not arrive, so the 3D view could not start. Your street is safe.';
    if (!/webgl/i.test(e.message)) offerReload();
  }
}
document.querySelectorAll('[data-c]').forEach(
  b =>
    (b.onclick = () => {
      if (view?.S) {
        view.look(b.dataset.c, sec.sec().u * app.R.L);
        plan.draw();
      }
    }),
);
$('mot').onclick = () => {
  if (!view) return;
  view.motion = !view.motion;
  $('mot').setAttribute('aria-pressed', view.motion);
};
$('opt').onclick = () => {
  const h = ($('set').hidden = !$('set').hidden);
  $('opt').setAttribute('aria-pressed', !h);
  if (!h) scene();
};

/* ---- saving: Claude's own download where the page runs inside Claude, an ordinary browser download anywhere else ---- */
const canSave = () => !!downloads || !window.claude,
  slug = () =>
    app.st.name
      .normalize('NFD')
      .replace(/[^\p{L}\p{N} -]/gu, '')
      .trim()
      .replace(/ +/g, '-')
      .toLowerCase() || 'street';
async function keep(filename, data) {
  try {
    if (downloads) return void (await downloads.save({ filename, data }));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data);
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } catch (e) {
    console.warn(e);
  }
}

/* ---- render step ---- */
let shots = {},
  able = null;
const LV = { draft: [24, 80], good: [72, 320], best: [320, 900] };
$('go').onclick = async () => {
  if (!view?.S || view.rendering) return;
  $('set').hidden = false;
  $('opt').setAttribute('aria-pressed', false);
  const s = $('set'),
    box = (id, on, l) =>
      `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--acc)">${l}</label>`;
  able ??= await import('./trace.js').then(
    m => m.able(),
    () => false,
  );
  s.innerHTML = `<b style="font-size:17px">Render this view</b><label>Image width<select id="rw"><option value="1600">1600 px</option><option value="2400" selected>2400 px</option><option value="3600">3600 px</option></select></label><label>Shape<select id="rshape"><option value="1.7778" selected>Wide, 16:9</option><option value="1.5">Photo, 3:2</option><option value="1">Square</option><option value="">Same as the view on screen</option></select></label><label>Quality<select id="rq"><option value="draft">Draft</option><option value="good" selected>Good</option><option value="best">Best, slowest</option></select></label>${able ? `<label>Time of day<select id="rd"><option value="day">Day</option><option value="golden">Golden hour</option><option value="dusk">Dusk</option><option value="night">Night</option></select></label>` + box('rt', 1, 'Realistic light (path traced)') : ''}${blurChoice(able)}${box('rb', 0, 'Render today and proposed, to compare')}<button class="go" id="rg">Start render</button><span class="mut">${able ? 'Realistic light follows sun and sky light as it bounces around the street.' : 'This browser cannot path trace, so the street is lit with many sun and sky samples.'} The time depends on your graphics card.</span>`;
  $('rg').onclick = () => {
    const o = {
        shape: +$('rshape').value || 0,
        width: Math.min(+$('rw').value, view.R.capabilities.maxTextureSize),
        traced: able && $('rt').checked,
        tod: able ? $('rd').value : 'day',
        ...blurOf($('rm').value),
      },
      both = $('rb').checked;
    [o.samples, o.plain] = LV[$('rq').value];
    s.hidden = true;
    run(o, both);
  };
  if (able)
    $('rt').onchange = () => {
      $('rd').disabled = !$('rt').checked;
    };
};
app.__run = (o, b) => run(o, b);
async function run(o, both) {
  const now = app.st.active,
    list = both ? ['before', 'after'] : [now];
  for (const k in shots) URL.revokeObjectURL(shots[k].url);
  shots = {};
  $('prog').hidden = false;
  $('go').disabled = true;
  let halted = false;
  $('pc').onclick = () => {
    view.stop = true;
    halted = true;
  };
  try {
    $('pt').textContent = 'Starting';
    await view.ready(app.st);
    for (const v of list) {
      if (both && !make(resolve(app.st, v))) throw Error('street did not build');
      const t = both ? (v === 'before' ? "Today's street: " : 'Proposed street: ') : '';
      $('pt').textContent = t + 'starting';
      const on = (p, s) => {
        if (s?.secs != null) {
          if (s.compiling)
            return void ($('pt').textContent = t + 'preparing the light, first time takes longer');
          s = s.secs;
        }
        $('pb').style.width = p * 100 + '%';
        const left = s / p - s;
        $('pt').textContent =
          `${t}${Math.round(p * 100)}%` +
          (s > 2 ? `, about ${left < 90 ? Math.ceil(left) + ' s' : Math.ceil(left / 60) + ' min'} left` : '');
      };
      let r;
      if (o.traced)
        try {
          r = await view.traced({ ...o, on });
          if (r.lite)
            say(`This computer is short of memory, so the render is simpler and ${r.W} pixels wide.`);
          o.exposure = r.exposure; // both pictures of a pair are exposed alike
        } catch (e) {
          console.error(e);
          o.traced = false;
          say('Realistic light did not work on this graphics card, so this render uses the standard light.');
        }
      r ||= await view.render({
        width: o.width,
        shape: o.shape,
        samples: o.plain || o.samples,
        people: o.people,
        on,
      });
      shots[v] = { ...r, url: URL.createObjectURL(r.blob) };
      if (halted && both && v === 'before') halted = false;
    }
    show(list, o);
  } catch (e) {
    console.error(e);
    view.rendering = false;
    say('The render stopped early. Try a smaller image.');
  }
  $('prog').hidden = true;
  $('go').disabled = !view.S;
  if (both || view.stale) {
    const c = view.cam.position.clone(),
      t = view.ctl.target.clone();
    build3d();
    if (view.S) view.cam.position.copy(c);
    view.ctl.target.copy(t);
  }
}
function show(list, o) {
  const p = $('pic'),
    a = shots[list.at(-1)];
  p.textContent = '';
  const f = document.createElement('div');
  f.className = 'f';
  p.append(f);
  $('ot').textContent = `${app.st.name}, ${a.W} × ${a.H} px`;
  const img = k => {
    const i = new Image();
    i.src = shots[k].url;
    i.alt = k === 'before' ? 'Render of the street today' : 'Render of the proposed street';
    f.append(i);
    return i;
  };
  $('out').hidden = false;
  const fit = () => {
    const k = Math.min(p.clientWidth / a.W, p.clientHeight / a.H);
    f.style.width = a.W * k + 'px';
    f.style.height = a.H * k + 'px';
  };
  fit();
  window.onresize = fit;
  if (list.length > 1) {
    img('after');
    const b = img('before'),
      c = document.createElement('div');
    c.id = 'cut';
    f.append(c);
    for (const [t, s] of [
      ['Today', 'left'],
      ['Proposed', 'right'],
    ]) {
      const g = document.createElement('div');
      g.className = 'tag';
      g.textContent = t;
      g.style[s] = '12px';
      f.append(g);
    }
    const set = x => {
      x = Math.min(1, Math.max(0, x));
      b.style.clipPath = `inset(0 ${100 - x * 100}% 0 0)`;
      c.style.left = x * 100 + '%';
    };
    set(0.5);
    const mv = e => {
      const r = f.getBoundingClientRect();
      set((e.clientX - r.left) / r.width);
    };
    p.onpointerdown = e => {
      p.setPointerCapture(e.pointerId);
      mv(e);
      p.onpointermove = mv;
    };
    p.onpointerup = () => {
      p.onpointermove = null;
    };
  } else {
    img(list[0]);
    p.onpointerdown = null;
  }
  const nm = slug(),
    credit = creditText(app.st),
    sv = (k, b) => {
      b.onclick = async () => {
        await keep(
          `${nm}-${k === 'before' ? 'today' : 'proposed'}${o.traced && o.tod !== 'day' ? '-' + o.tod : ''}.png`,
          await toSave(shots[k].blob, credit),
        );
      };
    };
  creditBar($('ocr'), credit);
  $('os').hidden = !canSave();
  sv(list.at(-1), $('os'));
  $('os2').hidden = !canSave() || list.length < 2;
  if (list.length > 1) sv('before', $('os2'));
  $('os').textContent = list.length > 1 ? 'Save proposed image' : 'Save image';
  view.paused = true;
  sharing(false);
  setTimeout(() => flow?.rendered());
  $('osh').hidden = list.length < 2;
  $('os').className = list.length > 1 ? '' : 'go';
  $('osh').onclick = () => {
    const on = $('share').hidden;
    sharing(on);
    if (on)
      panel($('share'), {
        ...shots,
        name: app.st.name,
        slug: nm,
        credit: [credit, placeNote()].filter(Boolean).join('. '),
        keep: canSave() ? keep : null,
      });
  };
}
const sharing = on => {
  $('share').hidden = !on;
  $('pic').hidden = on;
  $('ocr').hidden = on;
  $('osh').textContent = on ? 'Back to the slider' : 'Share';
  if (!on) onresize?.();
};
$('oc').onclick = () => {
  $('out').hidden = true;
  view.paused = false;
};

/* ---- header and files ---- */
document
  .querySelectorAll('[data-tool]')
  .forEach(b => (b.onclick = () => app.tool(plan.tool === b.dataset.tool ? 'move' : b.dataset.tool)));
$('fit').onclick = () => plan.fit();
document.querySelectorAll('[data-v]').forEach(
  b =>
    (b.onclick = () => {
      if (app.st.active === b.dataset.v) return;
      app.st.active = b.dataset.v;
      sec.i = null;
      app.sel = {};
      app.changed(true);
    }),
);
const tab = t => {
  document.body.dataset.tab = t;
  document.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t));
  if (view) {
    view.hidden = !visible();
    if (visible() && (view.stale || !view.S)) setTimeout(build3d);
  }
  setTimeout(() => app.st && app.refresh());
};
document.querySelectorAll('[data-t]').forEach(b => (b.onclick = () => tab(b.dataset.t)));
const hist = (a, b) => {
  if (!a.length) return;
  b.push(JSON.stringify(app.st));
  app.st = JSON.parse(a.pop());
  sec.i = null;
  app.changed(true);
  if (!$('set').hidden && $('sun')) scene();
};
$('undo').onclick = () => hist(undo, redo);
$('redo').onclick = () => hist(redo, undo);
addEventListener('keydown', e => {
  if (/INPUT|SELECT/.test(e.target.tagName) || (flow && flow.screen !== 'design' && e.key !== 'Escape'))
    return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    e.shiftKey ? hist(redo, undo) : hist(undo, redo);
  } else if (e.key === 'Escape') {
    app.tool('move');
    $('set').hidden = true;
  } else if (e.key === 'Enter' && plan.draft) plan.finish();
  else if ((e.key === 'Delete' || e.key === 'Backspace') && sec.i != null && sec.sec().strips.length > 1)
    app.edit(() => {
      sec.sec().strips.splice(sec.i, 1);
      sec.i = null;
    });
});
$('name').onchange = e =>
  app.edit(st => {
    st.name = e.target.value.trim() || 'Street';
  });
$('file').onchange = async e => {
  const v = e.target.value;
  e.target.value = '';
  if (v === 'save') {
    if (canSave())
      await keep(
        `${slug()}.json`,
        new Blob([JSON.stringify({ ...app.st, geo: placeOf(app.st) || undefined })], {
          type: 'application/json',
        }),
      );
    else say('Saving files is not available here.');
  } else if (v === 'open' || v === 'trace') {
    $('fi').accept = v === 'open' ? '.json' : 'image/*';
    $('fi').dataset.m = v;
    $('fi').value = '';
    $('fi').click();
  } else if (v === 'untrace') {
    app.under = null;
    plan.draw();
  } else if (v === 'dominion') {
    fresh = true;
    app.edit(() => {
      app.st = sample('dominion');
    });
    plan.fit();
  } else if (v === 'reset') {
    fresh = true;
    app.edit(() => {
      app.st = sample();
    });
    plan.fit();
  }
};
$('fi').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  if (e.target.dataset.m === 'open') {
    try {
      const s = JSON.parse(await f.text());
      if (s.real && good(s.geo)) addPlace((s.real = String(s.real)), s.geo);
      delete s.geo;
      if (!valid(s)) throw 0;
      if (flow) flow.open(s);
      else {
        app.edit(() => {
          app.st = s;
        });
        plan.fit();
      }
    } catch {
      say('That is not a street file.');
    }
  } else {
    const i = new Image();
    i.onload = () => {
      app.under = { img: i, m: 300, x: plan.c.x, z: plan.c.z };
      plan.draw();
      const h = $('hint');
      h.textContent = 'How wide is the image on the ground?';
      const n = document.createElement('input');
      n.type = 'number';
      n.value = 300;
      n.min = 20;
      n.style.cssText = 'width:84px;color:var(--ink)';
      n.oninput = () => {
        if (+n.value > 10) {
          app.under.m = +n.value;
          plan.draw();
        }
      };
      h.append(n, 'm');
      btn(h, 'Draw the street', () => app.tool('draw'));
    };
    i.onerror = () => say('That image could not be opened.');
    i.src = URL.createObjectURL(f);
  }
};
new ResizeObserver(() => app.st && sec.draw()).observe($('svg'));
new MutationObserver(() => app.st && plan.draw()).observe(document.documentElement, { attributes: true });
let wasWide = null;
addEventListener('resize', () => {
  const w = innerWidth >= 900;
  if (w !== wasWide) {
    wasWide = w;
    tab(document.body.dataset.tab);
  }
});

let picker;
async function realPlace(at, pack) {
  const { Picker } = await import('./real/picker.js');
  picker ||= new Picker((st, miss) => {
    fresh = true;
    sec.i = null;
    app.sel = {};
    app.edit(() => {
      app.st = st;
    });
    plan.fit();
    tab(document.body.dataset.tab);
    if (!$('set').hidden) scene();
    const motorway = st.ver.before.some(q => q.strips.some(t => t.t === 'shoul')),
      why = motorway
        ? 'This is a motorway, which only has room for bus lanes.'
        : 'This street is too narrow for everything.';
    if (miss.length) say(`${why} Left out: ${miss.join(', ')}.`, 9000);
  });
  if (at) {
    say('Reading the map for this place.', 20000);
    await picker.direct(...at, pack).catch(e => console.error(e));
  } else picker.open();
}
$('place').onclick = () => realPlace();
function boot(d) {
  if (flow) {
    app.st = sample('');
    app.R = resolve(app.st);
    app.tool('move');
    flow
      .start({ app, plan, scene, say, valid, build3d, busy: () => !!view?.rendering })
      .then(shown)
      .then(start3d);
    return;
  }
  let s = d?.st;
  if (!valid(s))
    try {
      s = JSON.parse(localStorage.getItem(KEY));
      recallPlace(s?.real);
    } catch {}
  app.st = valid(s) ? s : sample();
  app.changed();
  app.tool('move');
  tab('plan');
  {
    const q = new URLSearchParams(location.search),
      p = (q.get('place') || '').split(',').map(Number);
    if (p.length === 2 && Math.abs(p[0]) < 80 && Math.abs(p[1]) <= 180) direct = realPlace(p, q.get('pack'));
  }
  document.fonts?.ready.then(() => plan.draw());
  start3d();
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ st: app.st }));
hot?.ready ? hot.ready(boot) : boot(hot?.data);
window.claude
  ?.use?.('downloads')
  .then(d => {
    downloads = d;
  })
  .catch(() => {});
