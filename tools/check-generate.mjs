import * as M from '../js/model.js';import {generate} from '../js/generate.js';
for(const v of['before','after']){const s=M.sample();s.active=v;const t=Date.now(),r=M.resolve(s),o=generate(r);console.log(v,Date.now()-t,'ms',Object.entries(o.mesh).map(([k,m])=>k+':'+(m.i.length/3|0)).join(' '));console.log(Object.entries(o.inst).map(([k,m])=>k+':'+m.m.length/16).join(' '),'ppl',o.people.length);
for(const k in o.mesh)if(o.mesh[k].p.some(x=>!isFinite(x)))console.log('NaN',k);for(const k in o.inst)if(o.inst[k].m.some(x=>!isFinite(x))||o.inst[k].c.some(x=>!isFinite(x)))console.log('NaN i',k)}
