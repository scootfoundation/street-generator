// Sharing a finished before and after: one labelled picture, and one file that opens as a slider. Everything is made in the browser; nothing is uploaded.
import { linked, wrap } from './credits.js';
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), FONT = 'Overpass, "Highway Gothic", Arial, sans-serif';
const blobOf = (cv, type, q) => new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(Error('picture too large')), type, q));
const urlOf = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b) });
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; return [c, g] };

/** Both pictures on one canvas with the street's name, labels and map credit. Wide pictures are stacked (two at 16:9 make the 4:5 shape of social feeds), others sit side by side. */
export async function picture({ before, after, name, credit }) {
  const ims = await Promise.all([before, after].map(s => createImageBitmap(s.blob))), asp = after.W / after.H, stack = asp > 1.2, gap = 6, w = stack ? 1620 : 1000, h = Math.round(w / asp), W = stack ? w : w * 2 + gap, head = 130;
  try { await Promise.race([Promise.all([800, 700, 600].map(w => document.fonts.load(`${w} 40px Overpass`))), new Promise(r => setTimeout(r, 2500))]) } catch { }
  const small = `600 24px ${FONT}`, [, m] = canvas(1, 1); m.font = small; const told = credit ? wrap(m, credit, W - 72) : [], foot = told.length && told.length * 32 + 28;
  const [c, g] = canvas(W, head + (stack ? h * 2 + gap : h) + foot); g.fillStyle = '#17191a'; g.fillRect(0, 0, c.width, c.height); g.textBaseline = 'middle';
  const line = (t, x, y, weight, size, room) => { do g.font = `${weight} ${size}px ${FONT}`; while (g.measureText(t).width > room && --size > 12); g.fillText(t, x, y) };
  g.fillStyle = '#fff'; line(name, 36, head / 2 + 5, 800, 66, W - 72);
  ims.forEach((im, i) => {
    const x = stack ? 0 : i * (w + gap), y = head + (stack ? i * (h + gap) : 0), t = i ? 'Proposed' : 'Today'; g.drawImage(im, x, y, w, h); im.close();
    g.font = `700 54px ${FONT}`; const b = g.measureText(t).width; g.fillStyle = i ? '#b02a33' : 'rgba(0,0,0,.76)'; g.fillRect(x + 28, y + 28, b + 48, 84); g.fillStyle = '#fff'; g.fillText(t, x + 52, y + 74);
  });
  g.font = small; g.fillStyle = '#c9cecf'; told.forEach((t, i) => g.fillText(t, 36, c.height - foot + 32 + i * 32));
  return c;
}

/** One HTML file holding both pictures. Without scripts, as in some phone previews, it shows one above the other. */
export async function slider({ before, after, name, credit }) {
  const [a, b] = await Promise.all([before, after].map(async s => { const im = await createImageBitmap(s.blob), w = Math.min(2000, s.W), [c, g] = canvas(w, Math.round(w * s.H / s.W)); g.drawImage(im, 0, 0, c.width, c.height); im.close(); return urlOf(await blobOf(c, 'image/jpeg', .86)) })), n = esc(name), asp = after.W / after.H;
  return new Blob([`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${n}: today and proposed</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#17191a;color:#fff;font:600 16px/1.35 Overpass,"Highway Gothic",Arial,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center}
h1{font-size:24px;line-height:1.2;margin:0;padding:14px 16px;overflow-wrap:anywhere;text-align:center}#f{position:relative;width:min(100vw,calc((100vh - 110px)*${asp.toFixed(4)}))}figure{margin:0 0 4px;position:relative}img{display:block;width:100%;height:auto;aspect-ratio:${after.W}/${after.H}}
figcaption{position:absolute;left:12px;top:12px;background:rgba(0,0,0,.76);padding:5px 11px;font-weight:700}#a figcaption{background:#b02a33}p{margin:0;padding:10px 16px;font-size:13px;text-align:center;color:#c9cecf}a{color:inherit}
.on{cursor:ew-resize;touch-action:pan-y;user-select:none;-webkit-user-select:none}.on figure{margin:0}.on #b{position:absolute;inset:0;z-index:1;clip-path:inset(0 calc(100% - var(--x)) 0 0)}.on #a figcaption{left:auto;right:12px}
#c{display:none}.on #c{display:block;position:absolute;z-index:2;top:0;bottom:0;left:var(--x);width:4px;margin-left:-2px;background:#fff}#c::after{content:"\\2039\\00a0\\203a";position:absolute;top:50%;left:-20px;width:44px;height:44px;margin-top:-22px;border-radius:50%;background:#fff;color:#17191a;font:700 24px/40px Arial,sans-serif;text-align:center;box-shadow:0 1px 6px rgba(0,0,0,.5)}#c:focus-visible{outline:3px solid #ffd23e}
</style></head><body><h1>${n}</h1>
<div id="f"><figure id="b"><img src="${a}" alt="The street today" draggable="false"><figcaption>Today</figcaption></figure><figure id="a"><img src="${b}" alt="The proposed street" draggable="false"><figcaption>Proposed</figcaption></figure><div id="c" role="slider" tabindex="0" aria-label="How much of today's street to show" aria-valuemin="0" aria-valuemax="100"></div></div>
${credit ? `<p>${linked(credit)}</p>` : ''}
<script>
var f=document.getElementById('f'),c=document.getElementById('c'),x=50,down=false;
function set(v){x=Math.min(100,Math.max(0,v));f.style.setProperty('--x',x+'%');c.setAttribute('aria-valuenow',Math.round(x))}
function at(e){var r=f.getBoundingClientRect();set((e.clientX-r.left)/r.width*100)}
f.className='on';set(50);
f.onpointerdown=function(e){down=true;f.setPointerCapture(e.pointerId);at(e)};f.onpointermove=function(e){if(down)at(e)};f.onpointerup=f.onpointercancel=function(){down=false};
c.onkeydown=function(e){var k={ArrowLeft:x-5,ArrowDown:x-5,ArrowRight:x+5,ArrowUp:x+5,Home:0,End:100}[e.key];if(k!=null){e.preventDefault();set(k)}};
</script></body></html>`], { type: 'text/html' });
}

const can = f => { try { return !!navigator.canShare?.({ files: [f] }) } catch { return false } };
let old = null, turn = 0;
/** Fill the share panel. Files are made before the buttons work, because browsers only open the share menu straight after a click. keep = save a file, or null where saving is not possible. */
export async function panel(el, { slug, keep, ...d }) {
  const me = ++turn; if (old) URL.revokeObjectURL(old); old = null; el.innerHTML = '<p role="status">Preparing the files to share</p>'; let cv, jpg, htm;
  try { cv = await picture(d); jpg = new File([await blobOf(cv, 'image/jpeg', .9)], `${slug}-today-and-proposed.jpg`, { type: 'image/jpeg' }); htm = new File([await slider(d)], `${slug}-slider.html`, { type: 'text/html' }) } catch (e) { console.error(e); if (me === turn) el.innerHTML = '<p role="alert">The files could not be made. Try again with a smaller render.</p>'; return }
  if (me !== turn) return;
  el.innerHTML = '<img alt="Today and proposed in one picture"><div><h2>One picture</h2><p>For social media, group chats and email.</p><div class="row" data-k="jpg"></div><h2>Interactive slider</h2><p>One file that opens in a web browser, with no app needed. Best sent by email and opened on a computer. Some phones show the two pictures without the slider.</p><div class="row" data-k="htm"></div><p role="status"></p></div>';
  el.querySelector('img').src = old = URL.createObjectURL(jpg); const say = t => { el.querySelector('[role=status]').textContent = t };
  const add = (k, t, f) => { const r = el.querySelector(`[data-k=${k}]`), b = document.createElement('button'); b.textContent = t; if (!r.children.length) b.className = 'go'; b.onclick = f; r.append(b) };
  for (const [k, f, t] of [['jpg', jpg, 'picture'], ['htm', htm, 'slider']]) {
    if (can(f)) add(k, `Share ${t}`, async () => { say(''); try { await navigator.share({ files: [f] }) } catch (e) { if (e.name !== 'AbortError') { console.warn(e); say(keep ? 'The share menu did not open here. Save the file and send it instead.' : 'The share menu did not open here.') } } });
    if (keep) add(k, `Save ${t}`, () => keep(f.name, f));
  }
  if (navigator.clipboard?.write && window.ClipboardItem) add('jpg', 'Copy picture', async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobOf(cv, 'image/png') })]); say('Picture copied. Paste it into a message or document.') } catch (e) { console.warn(e); say('Copying is not allowed here.') } });
}
