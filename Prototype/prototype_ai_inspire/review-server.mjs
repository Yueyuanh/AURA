import http from "node:http";
import {readFileSync, writeFileSync, renameSync, existsSync, statSync, createReadStream} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve,extname,sep} from "node:path";
import {spawn} from "node:child_process";
const root=fileURLToPath(new URL("./",import.meta.url)), db=resolve(root,"design-review.local.json");
const origin="http://127.0.0.1:48631", format="aura-design-review-v1";
const read=()=>existsSync(db)?JSON.parse(readFileSync(db,"utf8")):{format,records:[]};
const mime={".js":"text/javascript",".html":"text/html; charset=utf-8",".css":"text/css",".png":"image/png",".jpg":"image/jpeg",".svg":"image/svg+xml"};
const server=http.createServer(async(req,res)=>{
  try{
    if(req.headers.host!=="127.0.0.1:48631"){res.writeHead(403).end();return;}
    const path=decodeURIComponent(new URL(req.url,origin).pathname);
    if(path==="/api/review"){
      if(req.method==="GET"){res.writeHead(200,{"Content-Type":"application/json","Cache-Control":"no-store"}).end(JSON.stringify(read()));return;}
      if(req.method!=="POST" || req.headers.origin!==origin || req.headers["content-type"]!=="application/json"){res.writeHead(403).end();return;}
      let bytes=0, chunks=[];
      for await(const chunk of req){bytes+=chunk.length;if(bytes>4e6){res.writeHead(413).end();return;}chunks.push(chunk);}
      const {records}=JSON.parse(Buffer.concat(chunks));
      if(!Array.isArray(records)||!records.every(r=>r && ["note","review"].includes(r.type) && ["scope","id","text","date","label"].every(k=>typeof r[k]==="string") && Number.isFinite(Date.parse(r.date)) && (!r.noteIds || Array.isArray(r.noteIds)&&r.noteIds.every(x=>typeof x==="string")))){res.writeHead(400).end();return;}
      const data=read(),ids=new Set(data.records.map(r=>r.id));
      for(const r of records){if(!ids.has(r.id)){data.records.push(r);ids.add(r.id);}}
      writeFileSync(db+".tmp",JSON.stringify(data,null,2)+"\n");renameSync(db+".tmp",db);res.writeHead(204).end();return;
    }
    const assets=resolve(root,"../关节执行器");
    const file=path.startsWith("/关节执行器/")?resolve(assets,"."+path.slice("/关节执行器".length)):resolve(root,"."+(path==="/"?"/index.html":path));
    if(req.method!=="GET" || !(file.startsWith(resolve(root)+sep)||file.startsWith(assets+sep)) || !mime[extname(file)] || !existsSync(file) || !statSync(file).isFile()){res.writeHead(404).end();return;}
    res.writeHead(200,{"Content-Type":mime[extname(file)],"Cache-Control":"no-store"});createReadStream(file).pipe(res);
  }catch{if(!res.headersSent)res.writeHead(400);res.end();}
});
function open(){if(process.argv.includes("--open"))spawn("rundll32.exe",["url.dll,FileProtocolHandler",origin],{detached:true,stdio:"ignore"}).unref();}
server.on("error",e=>{if(e.code==="EADDRINUSE"){fetch(origin+"/api/review").then(r=>r.json()).then(d=>{if(d.format===format)open();else throw Error();}).catch(()=>console.error("端口已被占用"));}else console.error(e.message);});
server.listen(48631,"127.0.0.1",()=>{console.log(origin);open();});
