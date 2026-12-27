import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg',
  '.jpeg':'image/jpeg','.webp':'image/webp','.ttf':'font/ttf','.pdf':'application/pdf'};
export function server(directory='dist',mount='/Historia/') {
  const root=resolve(directory);
  return createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://localhost');
      if(url.pathname===mount.slice(0,-1)){res.writeHead(302,{location:mount});res.end();return;}
      if(!url.pathname.startsWith(mount))throw new Error();
      const relative=decodeURIComponent(url.pathname.slice(mount.length))||'index.html';
      const path=resolve(root,relative);
      if(!path.startsWith(root+sep)||!(await stat(path)).isFile())throw new Error();
      res.writeHead(200,{'content-type':types[extname(path)]??'application/octet-stream','cache-control':'no-cache','x-content-type-options':'nosniff'});
      if(req.method==='HEAD')res.end();else createReadStream(path).pipe(res);
    }catch{
      res.writeHead(404,{'content-type':'text/plain; charset=utf-8'});
      res.end('Not found');
    }
  });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const port=Number(process.env.PORT??3000);
  server().listen(port,'0.0.0.0',()=>console.log('http://localhost:'+port+'/Historia/'));
}
