// How strong a colour may come out of a finished picture. The film curve makes colours richer, which suits walls and roads, but it took
// paint that is strong already (signs, green lanes, leaves, a blue sky) a quarter to a half past its real strength, and those shouted.
// Pale and plain colours keep what the curve gives them; the strong ones come out about as strong as the paint is.

const FROM = 0.3; // how colourful a pixel is before it is held back at all, 0 to 1
const OVER = 0.5;
const LEAST = 0.9;

/** what to multiply a pixel's colour by, in place of gain. r, g, b: 0 to 1 */
export function vivid(r, g, b, gain) {
  const top = Math.max(r, g, b);
  const strong = (top - Math.min(r, g, b)) / (top + 0.08);
  const t = Math.min(1, Math.max(0, (strong - FROM) / OVER));
  return gain - Math.max(0, gain - LEAST) * t * t * (3 - 2 * t);
}

/** the same for the live view, whose curve needs only the strongest colours held: a line of shader, where g is the colour and 0 to 1 */
export const HOLD = `{ float top=max(g.r,max(g.g,g.b)), k=smoothstep(.3,.8,(top-min(g.r,min(g.g,g.b)))/(top+.08)); g=mix(g,vec3(dot(g,vec3(.3,.6,.1))),.2*k); }`;
