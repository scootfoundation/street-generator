// The strips a motorway is made of. On their own, as js/model.js needs them before anything else is there.
export const MWAY_TYPES = {
  shoul: { name: 'Motorway shoulder', w: 3, min: 0.5, h: 0, c: '#7b7f82' },
  mbar: { name: 'Concrete median barrier', w: 0.9, min: 0.7, h: 0.15, c: '#b4b3ae' },
  mverge: { name: 'Motorway verge', w: 5, min: 1.5, h: 0.15, c: '#8aa860' },
};
export const MWAY_SURF = { shoul: 'asphalt', mbar: 'conc', mverge: 'lawn' };
/** is this street a motorway? */
export const isMotorway = R => (R.mway ??= R.layout(R.L / 2).some(q => q.t === 'shoul'));
