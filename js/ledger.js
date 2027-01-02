// Says in the console what a render is doing and what the graphics card holds, for finding where memory goes.
// Off unless the address has `ledger=1`. Each line starts with the time of day, to match it to readings taken outside.
const opened = globalThis.performance?.getEntriesByType?.('navigation')[0]?.name || globalThis.location?.href || ''; // the app tidies its address
const on = /[?&]ledger=1/.test(opened),
  MB = n => Math.round(n / 2 ** 20),
  BIG = 8 * 2 ** 20,
  TEXEL = { rgba32float: 16, rgba16float: 8, rg32float: 8, r32float: 4, rg16float: 4, r8unorm: 1, rg8unorm: 2, r16float: 2 };
let held = 0,
  t0 = 0;
const say = s => console.log(`ledger ${new Date().toISOString().slice(11, 23)} +${((performance.now() - t0) / 1000).toFixed(1)}s ${s}`);

/** a new step of the work */
export function stage(name) {
  if (!on) return;
  if (!t0) t0 = performance.now();
  const heap = performance.memory ? `, page's own ${MB(performance.memory.usedJSHeapSize)} MB` : '';
  say(`== ${name}: card holds ${MB(held)} MB${heap}`);
}

/** watches everything made on this graphics device. Large things are named as they come and go */
export function watch(device) {
  if (!on) return;
  held = 0;
  const count = (make, size) => {
    const real = device[make].bind(device);
    device[make] = d => {
      const x = real(d),
        n = size(d),
        gone = x.destroy.bind(x),
        what = `${make.slice(6).toLowerCase()} ${d.label || '-'} ${MB(n)} MB`;
      let here = true;
      held += n;
      if (n > BIG) say(`+ ${what}, ${MB(held)} in all`);
      x.destroy = () => {
        if (here) held -= n;
        if (here && n > BIG) say(`- ${what}, ${MB(held)} in all`);
        here = false;
        gone();
      };
      return x;
    };
  };
  count('createBuffer', d => d.size);
  count('createTexture', d => {
    const [w, h = 1, deep = 1] = d.size.length ? d.size : [d.size.width, d.size.height, d.size.depthOrArrayLayers];
    return w * h * deep * (TEXEL[d.format] || 4) * (d.mipLevelCount > 1 ? 4 / 3 : 1) * (d.sampleCount || 1);
  });
  for (const make of ['createComputePipelineAsync', 'createRenderPipelineAsync']) {
    const real = device[make].bind(device);
    device[make] = async d => {
      say(`compiling ${d.label || make}`);
      const p = await real(d);
      say(`compiled ${d.label || make}`);
      return p;
    };
  }
}
