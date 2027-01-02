// The "Real place" screen: a globe with a pin, a place search, and a choice of package. Hands back a finished street.
import { readPlace } from './osm.js';
import { PACKS, apply } from './packages.js';
import { mapData, search, whereIs, heights } from './fetch.js';
import { addPlace } from './store.js';
import { regionAt, noteFor } from './regions.js';
import { showRegions, placeButtons } from './open-places.js';
const $ = i => document.getElementById(i), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e };
const DEF = { transit: '', cars: 1, bike: 0, green: 1, dine: 0, park: 0 };
const TWEAKS = [['transit', 'Public transport', [['', 'None'], ['bus', 'Bus lanes'], ['busway', 'Busway'], ['tram', 'Light rail']]], ['cars', 'General traffic', [[1, 'One lane each way'], [0, 'None']]], ['bike', 'Bikes', [[0, 'No lanes'], [1, 'Lanes'], [2, 'Protected lanes']]], ['green', 'Trees and planting', [[0, 'None'], [1, 'Trees'], [2, 'Trees and beds']]], ['dine', 'Outdoor tables', [[0, 'No'], [1, 'Yes']]], ['park', 'Parking', [[0, 'No'], [1, 'Yes']]]];

export class Picker {
  /** done(street) is called with the new street once it is ready */
  constructor(done) { this.done = done; this.pack = 'tram'; this.o = { ...DEF, ...PACKS.tram.o }; this.len = 360; this.job = 0; this.build() }
  build() {
    const r = this.root = el('div'); r.id = 'real'; r.hidden = true; r.setAttribute('role', 'dialog'); r.setAttribute('aria-label', 'Choose a real place');
    r.innerHTML = `<div id="rmap"></div><form id="rs"><input type="text" id="rq0" placeholder="Search for a street or place" aria-label="Search for a street or place" maxlength="120" autocomplete="off"><button>Search</button><div id="rr"></div></form><aside id="rp"><div class="row"><h2>Choose a real street</h2><div class="sp"></div><button id="rx">Close</button></div><div id="ri" aria-live="polite"></div><div id="rk" hidden><b>What should it become?</b><div id="rc"></div><details><summary>Adjust the package</summary><div id="rt2"></div></details><button class="go" id="rgo">Generate street</button></div></aside>`; document.body.append(r);
    $('rx').onclick = () => this.close(); r.addEventListener('keydown', e => { if (e.key === 'Escape') this.close(); e.stopPropagation() }); $('rs').onsubmit = e => { e.preventDefault(); this.find($('rq0').value.trim()) }; $('rgo').onclick = () => this.make();
    for (const [k, p] of [['today', { name: 'As it is today', note: 'Only what the map shows' }], ...Object.entries(PACKS)]) { const b = el('button', 'pk'); b.type = 'button'; b.dataset.k = k; b.append(el('b', '', p.name), el('span', '', p.note)); b.onclick = () => { this.pack = k; if (PACKS[k]) this.o = { ...DEF, ...PACKS[k].o }; this.marks() }; $('rc').append(b) }
    for (const [k, n, l] of TWEAKS) { const a = el('label', '', n), s = el('select'); s.dataset.o = k; for (const [v, t] of l) { const q = el('option', '', t); q.value = v; s.append(q) } s.onchange = () => { this.o[k] = k === 'transit' ? s.value : +s.value; this.pack = 'own'; this.marks() }; a.append(s); $('rt2').append(a) }
    const a = el('label', '', 'Length of street'), s = el('select'); for (const v of [240, 360, 500]) { const q = el('option', '', v + ' m'); q.value = v; s.append(q) } s.value = this.len; s.onchange = () => { this.len = +s.value; if (this.els) this.read() }; a.append(s); $('rt2').append(a); this.marks(); this.welcome();
  }
  welcome() {
    this.tell('New York City, Auckland and the rest of New Zealand are ready so far. Choose one, or search for a street there.');
    $('ri').append(placeButtons(r => this.goTo(r)));
  }
  goTo(r) {
    const [lon, lat, zoom] = r.view;
    this.map?.flyTo({ center: [lon, lat], zoom });
    $('rk').hidden = true;
    this.tell(`Zoom in until you can see single streets, then click one. You can also search for a street by name.`);
  }
  /** a pin somewhere the app has no right buses, signs or houses for yet */
  notReady(lat, lon) {
    this.job++;
    this.stop?.abort();
    this.linked = this.got = this.els = null;
    this.at = [lat, lon];
    $('rk').hidden = true;
    this.draw();
    this.tell('This place is not ready yet. Its streets and buildings are on the map, but we do not have the right buses, signs and houses for it, so it would look wrong.');
    $('ri').append(el('p', '', 'These places are ready:'), placeButtons(r => this.goTo(r)));
  }
  marks() { document.querySelectorAll('#rc .pk').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === this.pack)); document.querySelectorAll('#rt2 [data-o]').forEach(s => { s.value = this.o[s.dataset.o]; s.disabled = this.pack === 'today' }) }
  tell(t, busy) { const i = $('ri'); i.textContent = ''; i.append(el('p', busy ? 'busy' : '', t)) }
  close(made) { this.root.hidden = true; this.back?.focus(); if (!made) this.onclose?.() }
  async open() {
    this.back = document.activeElement; this.root.hidden = false; $('rq0').focus(); if (this.map) return void this.map.resize();
    try {
      const l = el('link'); l.rel = 'stylesheet'; l.href = 'vendor/maplibre/maplibre-gl.css'; document.head.append(l); const G = this.G = await import('../../vendor/maplibre/maplibre-gl.mjs');
      const m = this.map = new G.Map({ container: 'rmap', style: 'https://tiles.openfreemap.org/styles/liberty', center: [150, -20], zoom: 1.4, maxPitch: 0, dragRotate: false, attributionControl: { compact: false } }); m.touchZoomRotate.disableRotation(); m.addControl(new G.NavigationControl({ showCompass: false }), 'bottom-left'); m.on('style.load', () => m.setProjection({ type: 'globe' }));
      m.on('load', () => { this.loaded = true; m.addSource('st', { type: 'geojson', data: this.shape() }); m.addLayer({ id: 'st2', type: 'line', source: 'st', filter: ['==', 'k', 'all'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#b02a33', 'line-width': 4, 'line-opacity': .35 } }); m.addLayer({ id: 'st1', type: 'line', source: 'st', filter: ['==', 'k', 'core'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#b02a33', 'line-width': 9, 'line-opacity': .75 } }) });
      m.on('load', () => showRegions(G, m, r => this.goTo(r)));
      m.on('click', e => { const p = e.lngLat.wrap(); if (!this.ready(p.lat, p.lng)) return this.notReady(p.lat, p.lng); if (m.getZoom() < 14) { m.flyTo({ center: p, zoom: m.getZoom() < 8 ? 11 : 16 }); this.tell('Keep zooming in until you can see single streets, then click one.') } else this.pick(p.lat, p.lng) });
    } catch (e) { console.error(e); this.tell('The map did not load. You can still search for a street by name.') }
  }
  shape() { const f = (k, l) => ({ type: 'Feature', properties: { k }, geometry: { type: 'LineString', coordinates: l.map(p => [this.at[1] + p.x / (111320 * Math.cos(this.at[0] * Math.PI / 180)), this.at[0] - p.z / 110540]) } }), i = this.got?.info; return { type: 'FeatureCollection', features: i ? [f('all', i.line), f('core', i.core)] : [] } }
  async find(q) {
    const r = $('rr'); r.textContent = ''; if (!q) return; r.append(el('p', 'busy', 'Searching'));
    try { const l = await search(q); r.textContent = ''; if (!l.length) return void r.append(el('p', '', 'Nothing found. Try adding the city.')); for (const p of l) { const b = el('button', '', p.display_name);
      if (!this.ready(+p.lat, +p.lon) && p.addresstype !== 'country') b.append(el('span', 'mut', ' (not ready yet)'));
      b.type = 'button'; b.onclick = () => { r.textContent = ''; const at = [+p.lat, +p.lon], road = p.category === 'highway' || p.addresstype === 'road'; this.map?.flyTo({ center: [at[1], at[0]], zoom: road ? 16.3 : p.addresstype === 'country' ? 4.5 : 14.5 }); if (road) this.pick(...at); else if (this.ready(...at) || p.addresstype === 'country') this.tell('Now click the street you want.'); else this.notReady(...at) }; r.append(b) } }
    catch { r.textContent = ''; r.append(el('p', '', 'The search service did not answer. Try again in a moment.')) }
  }
  ready(lat, lon) {
    return !!regionAt(lat, lon) || new URLSearchParams(location.search).has('anywhere'); // ?anywhere is for trying out a place before it is opened
  }
  async pick(lat, lon) {
    if (!this.ready(lat, lon)) return this.notReady(lat, lon);
    if (this.linked && !this.going) this.linked = null; // someone clicked the map instead
    const job = ++this.job; this.stop?.abort(); this.stop = new AbortController(); this.at = [lat, lon]; this.got = this.els = null; $('rk').hidden = true; this.draw(); if (this.G && this.map) { this.pin ||= new this.G.Marker({ color: '#b02a33' }); this.pin.setLngLat([lon, lat]).addTo(this.map) }
    this.tell('Reading the map around the pin. This usually takes 5 to 15 seconds.', true);
    this.high = heights(lat, lon).catch(() => null); const where = whereIs(lat, lon).catch(() => ({ cc: '', place: '' }));
    try { const [els, w] = await Promise.all([mapData(lat, lon, this.stop.signal), where]); if (job !== this.job) return; this.els = els; this.where = w; this.read() } catch (e) { if (job !== this.job) return; console.error(e); this.tell('The free map services are not answering just now. Nothing is wrong with your link or your street.');
      const b = el('button', 'go', 'Try again');
      b.type = 'button';
      b.onclick = () => (this.linked ? this.direct(lat, lon, this.linked) : this.pick(lat, lon));
      $('ri').append(b);
    }
  }
  read() {
    let g; try { g = readPlace(this.els, { lat: this.at[0], lon: this.at[1], ...this.where, length: this.len }) } catch (e) { console.error(e); g = { error: 'The map data here could not be turned into a street. Try another street nearby.' } } if (g.error) { this.got = null; $('rk').hidden = true; this.draw(); return void this.tell(g.error) }
    this.got = g; const n = g.info, i = $('ri'); i.textContent = ''; i.append(el('h3', '', n.name)); if (this.where.place) i.append(el('p', 'mut', this.where.place));
    const note = noteFor(regionAt(...this.at));
    if (note) i.append(el('p', '', note));
    const w = n.width.toFixed(1);
    i.append(el('p', '', `${w} m between building lines, ${n.length} m long, ${n.cross} side ${n.cross === 1 ? 'street' : 'streets'} and ${n.buildings.toLocaleString()} buildings nearby.`)); i.append(el('p', 'mut', (n.measured ? 'Width measured from building outlines.' : 'Width partly estimated, as buildings do not line both sides.') + ` Heights are mapped for ${n.frontKnown} of the ${n.front} buildings on the street; the rest are estimated. You can change all of it afterwards.`)); $('rk').hidden = false; this.draw();
  }
  draw() { if (this.loaded) this.map.getSource('st').setData(this.shape()) }
  async make() {
    const g = this.got, b = $('rgo'); if (!g) return; b.disabled = true; b.textContent = 'Building'; try {
      const h = await Promise.race([this.high, new Promise(r => setTimeout(() => r(null), 12000))]); g.geo.heights = h; const st = JSON.parse(JSON.stringify(g.st)); st.real = addPlace(`${this.at.map(v => v.toFixed(5)).join()},${this.len}`, g.geo); let miss = []; if (this.pack !== 'today') miss = apply(st, g.geo, this.o);
      this.close(true); this.done(st, miss);
    } finally { b.disabled = false; b.textContent = 'Generate street' }
  }
  /** open straight into a place: ?place=lat,lon&pack=tram */
  async direct(lat, lon, pack) {
    this.linked = pack || this.pack;
    this.going = true;
    if (pack === 'today' || PACKS[pack]) { this.pack = pack; if (PACKS[pack]) this.o = { ...DEF, ...PACKS[pack].o }; this.marks() } await this.pick(lat, lon);
    this.going = false;
    if (this.got) await this.make();
    else this.open();
  }
}
