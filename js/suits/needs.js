// What a street needs before it looks like the place it is in, and where each thing is needed: [words, where, where not drawn].
// A need of some kinds of area only names them too, as in 'nz @suburb' (kinds.js). Where it is needed is one area.
// "Where not drawn": nothing stands in for it there, so it counts as missing and not as borrowed.
// A need that no asset meets yet still belongs here, as that is how it gets reported.
export const NEEDS = {
  signals: ['traffic signals', 'anywhere'],
  walk: ['signals for people crossing', 'anywhere'],
  lights: ['street lights', 'anywhere'],
  names: ['street name signs', 'anywhere'],
  wires: ['power poles', 'nz'],
  priority: ['give way and stop signs', 'anywhere'],
  parking: ['parking signs', 'anywhere'],
  keep: ['keep left signs on islands', 'nz'],

  centre: ['centre lines', 'anywhere'],
  median: ['painted medians and turning bays', 'nz'],
  nostop: ['no stopping lines', 'nz'],
  crossing: ['crossing markings at signals', 'anywhere'],
  zebra: ['zebra crossings', 'nz'],
  paving: ['the city centre\'s stone paving', 'auckland @centre'],
  tactile: ['tactile paving', 'anywhere'],
  buslane: ['bus lane colour', 'anywhere'],
  buswords: ['bus lane lettering', 'anywhere'],
  bikelane: ['bike lane colour', 'anywhere'],
  kerbs: ['kerbs and channels', 'anywhere'],

  buses: ['buses', 'anywhere'],
  stops: ['bus stop signs', 'anywhere'],
  shelters: ['bus shelters', 'anywhere'],
  trams: ['light rail vehicles and stops', 'anywhere'],
  cars: ['cars, utes and vans', 'anywhere'],
  freight: ['large trucks and trailers', 'anywhere', 'us'],
  plates: ['number plates', 'anywhere'],
  taxis: ['taxis', 'nyc'],

  trees: ['street trees', 'anywhere'],
  bins: ['litter bins', 'anywhere'],
  post: ['post boxes', 'anywhere', 'nz'],
  hydrants: ['fire hydrants', 'us'],
  hydrantmarks: ['hydrant covers and their yellow road marks', 'nz'],
  seats: ['benches, bike racks and planters', 'anywhere'],
  kiosks: ['information kiosks', 'nyc'],
  dining: ['dining sheds at the kerb', 'nyc'],
  guards: ['tree guards', 'nyc'],
  bags: ['rubbish bags at the kerb', 'nyc'],

  lots: ['car parks with their lights and trolley bays', 'anywhere'],
  shops: ['older shop buildings', 'anywhere'],
  signs: ['shop signs', 'anywhere'],
  sheds: ['warehouses, factories and workshops', 'nz @industrial'],
  houses: ['houses', 'anywhere'],
  blocks: ['tall and modern buildings', 'anywhere'],
  escapes: ['fire escapes and roof tanks', 'nyc'],
};
