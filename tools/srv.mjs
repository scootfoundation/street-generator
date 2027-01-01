import http from 'http';import fs from 'fs';import path from 'path';
const T={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp'};
http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);
if(q.method=='POST'){const b=[];q.on('data',d=>b.push(d)).on('end',()=>{fs.writeFileSync('/root/bake/out/'+path.basename(u),Buffer.concat(b));r.end('ok')});return}
const f='/root'+path.normalize(u);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.statusCode=404;return r.end()}
r.setHeader('content-type',T[path.extname(f)]||'application/octet-stream');r.setHeader('cache-control','no-store');fs.createReadStream(f).pipe(r)}).listen(8123,'127.0.0.1');
