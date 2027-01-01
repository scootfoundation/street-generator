import {createRequire} from 'module';const {chromium}=createRequire('/opt/node-tools/')('playwright');
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage();p.on('console',m=>console.log(m.text()));p.on('requestfailed',r=>console.log('FAIL',r.url()));p.on('response',r=>r.status()>399&&!/tga|png|favicon/i.test(r.url())&&(console.log('404',r.url()),process.exit(1)));p.on('pageerror',e=>{console.log('ERR',e.stack);process.exit(1)});
await p.goto('http://127.0.0.1:8123/bake/'+process.argv[2]);await p.waitForFunction('window.done',null,{timeout:+(process.argv[3]||90000)});await b.close();
