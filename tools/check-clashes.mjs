// Runs clashes.mjs on every version of both samples. KNOWN holds faults already being fixed, so that only new ones fail: lower a number when a fix lands.
import * as M from '../js/model.js'; import { generate } from '../js/generate.js'; import { clashes } from './clashes.mjs'; import { crowded } from '../js/tables.js';
const KNOWN = {}; let bad = 0;
for (const n of ['', 'dominion']) for (const v of ['before', 'after']) { const st = M.sample(n); st.active = v; const R = M.resolve(st), l = [], o = generate(R), T = { ...clashes(R, o, l), ...crowded(o, R, l) }, name = (n || 'new york') + ' ' + v; for (const k in T) { const ok = T[k] <= (KNOWN[name]?.[k] || 0); if (!ok) bad++; console.log(name.padEnd(18), k, T[k], ok ? '(known)' : ''); if (process.argv[2]) for (const q of l) if (q[0] === k) console.log('   ', q[1].toFixed(1), 'm along,', q[2].toFixed(2), 'm across') } if (!Object.keys(T).length) console.log(name.padEnd(18), 'ok') }
if (bad) process.exit(1);
