import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {root} from './run.mjs';
import {endpoint} from './api.mjs';
import {recover} from './queue.mjs';
const files=new Map([
 ...['arc','run','home'].map(name=>['/hero-'+name+'.png',['public/hero-'+name+'.png','image/png']]),
 ['/',['public/index.html','text/html; charset=utf-8']],
 ['/app.js',['.state/dist/app.js','text/javascript']],
 ['/app.css',['.state/dist/app.css','text/css']],
 ['/inter.woff2',['node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2','font/woff2']],
 ['/catalog.png',['public/catalog.png','image/png']],
 ['/sample.json',['public/sample.json','application/json']]
]);
async function parse(req){
  if(req.method!=='POST')return;
  if(req.headers['content-type']?.split(';')[0]!=='application/json')throw Error('Expected JSON');
  const chunks=[];
  let size=0;
  for await (const chunk of req){
    size+=chunk.length;
    if(size>131072)throw Error('Upload too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}
async function serve(req,res){
  const send=(status,type,value)=>res.writeHead(status,{'Content-Type':type}).end(value);
  const json=(code,obj)=>send(code,'application/json',JSON.stringify(obj));
  const host='127.0.0.1:'+req.socket.localPort;
  if(req.headers.host!==host || (req.headers.origin && req.headers.origin!=='http://'+host))return json(403,{error:'Local requests only'});
  const path=new URL(req.url,'http://'+host).pathname;
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
  const asset=/^\/products\/\d{1,3}\.webp$/.test(path)?['public'+path,'image/webp']:files.get(path);
  if(req.method==='GET'&&asset)return send(200,asset[1],await readFile(join(root,asset[0])));
  const data=await endpoint(path,req.method,await parse(req));
  return data===null?json(404,{error:'Not found'}):json(200,data);
}
export function localServer(){
  return createServer((req,res)=>serve(req,res).catch(error=>{
    const invalid=['SyntaxError','ZodError'].includes(error.name)||req.url==='/api/import';
    const message=invalid?'Invalid input. Check the sample format, unique IDs and size limit of 128 KB.':'Request failed. Check the local server.';
    if(!invalid)console.error(error.name);
    res.writeHead(invalid?400:500,{'Content-Type':'application/json'}).end(JSON.stringify({error:message}));
  }));
}
if(import.meta.main){
  const port=Number(process.env.PORT||4387);
  localServer().listen(port,'127.0.0.1',()=>{
    console.log('Morrow + StreamCheck at http://127.0.0.1:'+port);
    recover().catch(error=>console.error('Recovery error',error.name));
  });
}
