// The places that are ready, on the globe and as buttons beside it. The list itself is regions.js.
import { REGIONS, shade } from './regions.js';

/** a row of buttons, one for each place; go(region) is called when one is pressed */
export function placeButtons(go) {
  const d = document.createElement('div');
  d.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:10px';
  for (const r of REGIONS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = r.name;
    b.onclick = () => go(r);
    d.append(b);
  }
  return d;
}

/** greys out what is not ready, outlines what is, and names the cities while they are too small to see. G: maplibre */
export function showRegions(G, map, go) {
  map.addSource('regions', { type: 'geojson', data: shade() });
  map.addLayer({
    id: 'shut',
    type: 'fill',
    source: 'regions',
    filter: ['==', 'k', 'shut'],
    paint: { 'fill-color': '#2b3140', 'fill-opacity': 0.45, 'fill-antialias': false },
  });
  map.addLayer({
    id: 'open',
    type: 'line',
    source: 'regions',
    filter: ['==', 'k', 'open'],
    paint: { 'line-color': '#1d7a4f', 'line-width': 2.5 },
  });
  const tags = REGIONS.filter(r => !r.borrows).map(r => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = r.name;
    b.style.cssText = 'background:#1d7a4f;color:#fff;height:30px;padding:0 10px;border-radius:15px';
    b.onclick = e => {
      if (b.style.opacity === '0') return; // on the far side of the globe
      e.stopPropagation();
      go(r);
    };
    return new G.Marker({ element: b, opacityWhenCovered: '0' }).setLngLat(r.view.slice(0, 2)).addTo(map);
  });
  const far = () => tags.forEach(t => (t.getElement().style.display = map.getZoom() < 8.5 ? '' : 'none'));
  map.on('zoom', far);
  far();
}
