// Golden hour: the last hour before sunset, when the sun is low, its light is warm and shadows run the length of a block.
// The sky changes with it. At midday a camera holds it a deep blue, a little paler low down; with the sun low it is paler, and warm down by the horizon.

/** where the time slider stands at golden hour; on Dominion Road in January that is about 7:40 pm */
export const GOLDEN = 0.98;

const NOON = [0.4, 0.53, 0.84];
const NOON_RIM = [0.54, 0.62, 0.84];
const HIGH = [0.5, 0.55, 0.74];
const RIM = [0.9, 0.72, 0.67];

/** how low the sun is: 0 until it is about 30 degrees up, 1 at 10 degrees. y is the height of the direction to it */
export const lowness = y => {
  const t = Math.min(1, Math.max(0, (0.5 - y) / 0.32));
  return t * t * (3 - 2 * t);
};

/** what the sky a camera looks at is multiplied by, overhead and at the horizon */
export const skyTint = y => {
  const k = lowness(y);
  const from = (a, b) => a.map((c, i) => c + (b[i] - c) * k);
  return [from(NOON, HIGH), from(NOON_RIM, RIM)];
};

/** sets the sun for a picture at golden hour. Gives back the time of day to draw, and how to put the sun back where it was */
export function timeFor(view, tod) {
  if (tod !== 'golden') return { tod, putBack() {} };
  const was = view.sunAt;
  view.setSun(GOLDEN);
  return { tod: 'day', putBack: () => view.setSun(was) };
}

/** a button beside the time slider that goes straight to golden hour */
export function goldenButton(slider) {
  const b = document.createElement('button');
  b.type = 'button';
  b.id = 'golden';
  b.textContent = 'Golden hour';
  b.onclick = e => {
    e.preventDefault();
    slider.value = GOLDEN;
    slider.oninput();
    slider.onchange();
  };
  return b;
}
