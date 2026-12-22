import http from 'http';import fs from 'fs';import path from 'path';
const T={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.glb':'model/gltf-binary','.woff2':'font/woff2'};
export const serve=(root,port)=>new Promise(r=>{const s=http.createServer((q,a)=>{const p=path.join(root,decodeURIComponent(q.url.split('?')[0]));fs.readFile(p,(e,b)=>{if(e){a.writeHead(404);a.end();return}a.writeHead(200,{'content-type':T[path.extname(p)]||'application/octet-stream','cache-control':'no-store'});a.end(b)})}).listen(port,()=>r(s))});
if(process.argv[1].endsWith('serve.mjs')&&process.argv[2])serve(process.argv[2],+process.argv[3]||8080);
