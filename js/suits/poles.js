// Signals, street lights, poles and road signs. How to write a label: see js/suits.js.
export default {
  // NZ: signal displays are set by the Traffic Control Devices Rule 2004, clauses 6.4 and 6.6; black heads and boards by NZTA M28, section 14.
  // Below 70 km/h a pole may be any colour the rule permits (NZTA ITS-SPEC-TS-202505, section 5.13), so the colour is each council's own choice.
  signalnz: ['nz', 'signals', 'pole colour is up to each council'],
  signalnz0: ['nz', 'signals', 'the same without an arm'],
  signalpednz: ['nz', 'walk'],
  signal: ['nyc', 'signals', 'guyed arm with yellow heads'],
  signalped: ['us', 'walk', 'hand and walking figure'],
  lamp: ['nyc', 'lights', 'curved davit pole'],
  siglamp: ['nyc', 'lights', 'the same light on top of a signal pole'],
  powerpole: ['auckland nz?', 'wires', 'pole types differ between lines companies'],
  lampnz: ['nz', 'lights', 'straight column with a curved arm'],
  siglampnz: ['nz', 'lights', 'the same light on top of a signal pole'],
  signpost: ['nz', 'priority'],
  'surface:roadsign': [
    'auckland',
    'names',
    'blue, as in the old Auckland City; newer ones are green. Also bus lane, parking and give way signs, which are national',
  ],
  'signs:ny.street': ['nyc', 'names', 'only the sample street has names'],
  keepleft: ['nz', 'keep'],
  keepright: ['nz', 'keep'],
  post: 'anywhere',
};
