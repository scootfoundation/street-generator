// When each part of Auckland was built, which decides what its houses look like. Each line is a suburb: where it is, and the
// styles of house seen there (styles.js), most common first, with how common each is out of ten.
// From the spread of the city and a look at 45 streets on Google Street View. An estimate: single streets will differ.
// A suburb that comes out wrong is one line to change; one that is missing takes the nearest.
import { hash } from '../../noise.js';

const PLACES = `
-36.853 174.744 villa7 town2 modern1            Ponsonby
-36.862 174.735 villa7 bungalow2 town1          Grey Lynn
-36.845 174.735 villa6 bungalow2 modern2        Herne Bay
-36.857 174.783 villa5 modern2 town3            Parnell
-36.829 174.797 villa7 bungalow2 modern1        Devonport
-36.822 174.748 villa6 bungalow2 modern2        Northcote Point
-36.812 174.727 villa2 bungalow2 sixties5 modern1  Birkenhead
-36.880 174.760 villa5 bungalow4 town1          Mount Eden
-36.873 174.742 villa6 bungalow3 town1          Kingsland
-36.857 174.722 bungalow7 villa1 modern2        Westmere
-36.867 174.707 bungalow6 state2 town2          Point Chevalier
-36.885 174.720 bungalow6 villa2 town2          Mount Albert
-36.890 174.737 bungalow8 villa1 units1         Sandringham
-36.890 174.770 bungalow6 villa2 modern2        Epsom
-36.878 174.800 bungalow5 villa2 modern3        Remuera
-36.900 174.812 bungalow5 villa2 units3         Ellerslie
-36.922 174.785 villa3 bungalow3 state3 units1  Onehunga
-36.912 174.800 state8 town2                    Oranga
-36.912 174.737 state7 town2 bungalow1          Mount Roskill
-36.907 174.755 bungalow4 state4 units2         Three Kings
-36.925 174.755 sixties6 units2 modern2         Hillsborough
-36.922 174.702 sixties6 units2 bungalow1 modern1  Blockhouse Bay
-36.932 174.720 sixties7 units2 modern1         Lynfield
-36.910 174.685 sixties4 bungalow2 units2 town2 New Lynn
-36.895 174.695 bungalow3 state4 town3          Avondale
-36.912 174.650 sixties7 units2 nineties1       Glen Eden
-36.938 174.657 sixties7 modern2 bungalow1      Titirangi
-36.878 174.632 sixties5 units2 town3           Henderson
-36.868 174.650 sixties7 units1 town2           Te Atatu South
-36.843 174.652 sixties6 town2 modern2          Te Atatu Peninsula
-36.866 174.603 nineties4 sixties3 town3        Ranui
-36.835 174.612 sixties5 nineties4 town1        Massey
-36.815 174.628 nineties7 modern3               West Harbour
-36.793 174.665 town8 modern2                   Hobsonville Point
-36.800 174.605 modern5 town5                   Whenuapai
-36.878 174.858 state7 town3                    Glen Innes
-36.885 174.868 state7 town3                    Point England
-36.855 174.858 sixties4 bungalow3 modern3      Saint Heliers
-36.852 174.832 bungalow4 modern3 sixties3      Mission Bay
-36.858 174.815 state6 modern3 sixties1         Orakei
-36.872 174.828 sixties6 modern3 units1         Meadowbank
-36.900 174.855 sixties5 state3 town2           Panmure
-36.912 174.843 state4 units3 town3             Mount Wellington
-36.888 174.845 town6 modern4                   Stonefields
-36.945 174.843 bungalow4 state3 units3         Otahuhu
-36.963 174.828 sixties6 state3 town1           Mangere East
-36.970 174.797 sixties8 state1 town1           Mangere
-36.938 174.785 bungalow4 sixties5 modern1      Mangere Bridge
-36.975 174.855 sixties5 units3 bungalow2       Papatoetoe
-36.957 174.873 sixties8 town2                  Otara
-36.985 174.893 sixties4 nineties5 modern1      Clover Park
-36.968 174.918 modern8 town2                   Flat Bush
-36.963 174.928 modern6 town4                   Ormiston
-36.945 174.925 modern6 nineties4               East Tamaki Heights
-36.905 174.880 sixties8 units1 town1           Pakuranga
-36.912 174.898 sixties7 units2 nineties1       Pakuranga Heights
-36.882 174.900 sixties5 nineties5              Half Moon Bay
-36.895 174.930 sixties5 nineties3 modern2      Howick
-36.910 174.925 nineties7 sixties3              Botany Downs
-36.935 174.918 nineties7 modern3               Dannemora
-37.022 174.895 sixties7 units2 nineties1       Manurewa
-37.045 174.865 sixties6 nineties3 modern1      Weymouth
-37.010 174.915 nineties8 modern2               The Gardens
-37.045 174.920 modern4 sixties4 town2          Takanini
-37.065 174.945 sixties6 state3 town1           Papakura
-37.048 174.935 town5 modern5                   Addison
-37.085 174.905 modern9 town1                   Karaka
-37.200 174.900 sixties5 modern4 bungalow1      Pukekohe
-36.788 174.772 bungalow4 modern4 sixties2      Takapuna
-36.772 174.765 sixties6 modern3 bungalow1      Milford
-36.780 174.722 sixties7 units2 town1           Glenfield
-36.795 174.735 sixties6 units3 town1           Hillcrest
-36.795 174.690 sixties8 town2                  Beach Haven
-36.757 174.712 nineties8 modern2               Unsworth Heights
-36.723 174.690 modern8 nineties2               Albany Heights
-36.715 174.745 sixties5 nineties2 modern3      Browns Bay
-36.685 174.745 modern7 town3                   Long Bay
-36.718 174.722 nineties6 modern3 town1         Northcross
-36.765 174.750 sixties7 units2 modern1         Forrest Hill
-36.605 174.675 modern9 town1                   Millwater
-36.587 174.693 sixties5 modern5                Orewa
-36.630 174.745 sixties5 nineties5              Whangaparaoa`
  .trim()
  .split('\n')
  .map(l => {
    const [lat, lon, ...rest] = l.trim().split(/\s+/);
    return { lat: +lat, lon: +lon, mix: rest.filter(w => /^[a-z]+\d+$/.test(w)).map(w => [w.replace(/\d+/, ''), +w.match(/\d+/)[0]]) };
  });
const ELSEWHERE = [['bungalow', 2], ['state', 2], ['sixties', 4], ['nineties', 1], ['modern', 1]]; // the rest of New Zealand

/**
 * the style of one house. lat, lon: where it is. area: of its outline, m². slim: in a row, or too narrow to stand alone.
 * Neighbours were often built together, so the choice drifts from one stretch of street to the next
 */
export function styleAt(lat, lon, x, z, { area, slim, lv }) {
  if (slim) return 'town';
  const u = hash(Math.round(x / 70) + 0.5, Math.round(z / 70)) * 0.55 + hash(x, z) * 0.45;
  let mix = ELSEWHERE;
  const near = PLACES.map(p => [Math.hypot(p.lat - lat, (p.lon - lon) * 0.8) * (0.92 + hash(x * 0.7, p.lon * 99) * 0.16), p]).sort((a, b) => a[0] - b[0])[0];
  if (near[0] < 0.05) mix = near[1].mix;
  // a house the map calls large was not built by the state, and nobody builds small ones on new estates
  const fits = ([k]) => (k === 'state' && (area > 190 || lv > 2) ? 0.15 : k === 'modern' && area < 95 ? 0.2 : k === 'units' && area < 110 ? 0.1 : k === 'town' && area > 190 ? 0.15 : 1);
  const all = mix.map(m => [m[0], m[1] * fits(m)]);
  let t = u * all.reduce((a, m) => a + m[1], 0);
  for (const [k, p] of all) if ((t -= p) < 0) return k;
  return all[0][0];
}
