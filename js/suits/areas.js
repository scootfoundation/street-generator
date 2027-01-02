// The areas an asset can be right for, each inside the next larger one. The ids of places are the ones in js/real/regions.js.
// "nz" here is the whole country, Auckland included. Anything not inside another area is only inside "anywhere".
export const AREAS = {
  nyc: { name: 'New York City', in: 'us' },
  auckland: { name: 'Auckland', in: 'nz' },
  wellington: { name: 'Wellington', in: 'nz' },
  us: { name: 'the United States', in: 'anywhere' },
  nz: { name: 'New Zealand', in: 'anywhere' },
  britain: { name: 'Britain and Ireland', in: 'europe' },
  europe: { name: 'Europe', in: 'anywhere' },
  asia: { name: 'East Asia', in: 'anywhere' },
  anywhere: { name: 'anywhere' },
  nowhere: { name: 'nowhere' }, // a stand-in that is right in no real place
};
/** countries, by their two-letter code, whose area has another name. Others are only inside "anywhere" */
const COUNTRY = {
  gb: 'britain',
  ie: 'britain',
  ...Object.fromEntries('at be ch cz de dk es fi fr hu it lu nl no pl pt se sk'.split(' ').map(c => [c, 'europe'])),
  ...Object.fromEntries('cn hk jp kr mo tw'.split(' ').map(c => [c, 'asia'])),
};

/** every area a place is inside, smallest first: around('wellington') is ['wellington', 'nz', 'anywhere']. Takes an area or a country code */
export function around(place) {
  const list = [];
  for (let a = AREAS[place] ? place : COUNTRY[place] || 'anywhere'; a; a = AREAS[a].in) list.push(a);
  return list;
}
