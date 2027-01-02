// Which place's rules a street follows. This is the one file that answers it: everything else reads R.where (on the view, view.S.where)
// and never looks at st.place, geo.cc or the side people drive on to work out the country. `node tools/check.mjs where` makes sure.
//
//   nz        it is in New Zealand: its laws, native planting, street name signs, bins and power poles
//   auckland  it is in Auckland: the buses, and anything else only the city has
//   newYork   it is in New York City: cast-iron tree guards, rubbish bags at the kerb
//   nzKit     it is drawn with New Zealand's signals, kerbs, markings and cars. Besides New Zealand, that is every real street outside
//             North America, as those pieces are the nearest we have. Use it for what a street is drawn with, and nz for what is only true there
//   made      it is made up, not taken from the map
//   country   two letters, such as 'nz' or 'us'
//
// To ask about a new place, add a line here and a street to tools/check-where.mjs.
import { regionAt } from './real/regions.js';

const COUNTRY = { nyc: 'us', auckland: 'nz', nz: 'nz' };
/** Auckland Transport runs buses over this whole area, which is wider than the outline a pin may be dropped in */
const greater = geo => Math.abs(geo.lat + 36.9) < 0.7 && Math.abs(geo.lon - 174.8) < 0.7;

/** st: the street. geo: the map data of a real street (see placeOf), or nothing for one that is made up */
export function whereIs(st, geo) {
  const nzKit = st.place === 'auckland';
  if (!geo) return { made: true, country: nzKit ? 'nz' : 'us', nzKit, nz: nzKit, auckland: nzKit, newYork: !nzKit };
  const region = regionAt(geo.lat, geo.lon)?.id;
  const country = geo.cc || COUNTRY[region] || '';
  const nz = country === 'nz';
  return { made: false, country, nzKit, nz, auckland: nz && greater(geo), newYork: region === 'nyc' };
}
