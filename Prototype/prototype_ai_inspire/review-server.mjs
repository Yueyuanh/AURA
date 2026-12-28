import http from "node:http";
import {readFileSync, writeFileSync, renameSync, existsSync, statSync, createReadStream} from "node:fs";
import {fileURLToPath} from "node:url";
import {resolve,extname,sep} from "node:path";
import {spawn} from "node:child_process";
const root=fileURLToPath(new URL("./",import.meta.url)), db=resolve(root,"design-review.local.json");
const origin="http://127.0.0.1:48631", format="aura-design-review-v1";
const validBauds=new Set([9600,38400,57600,115200,230400,460800,921600,1000000,2000000]);
const activeStreams=new Map();
function listPorts(){
  return new Promise(done=>{
    const child=spawn("powershell.exe",["-NoProfile","-Command","[System.IO.Ports.SerialPort]::GetPortNames()"],{windowsHide:true});
    let out="",err="";
    child.stdout.on("data",d=>{out+=d.toString("utf8");});
    child.stderr.on("data",d=>{err+=d.toString("utf8");});
    child.on("close",code=>{
      if(code!==0){done({ports:[],error:err.trim()||"Unable to list serial ports"});return;}
      const ports=[...new Set(out.split(/\r?\n/).map(s=>s.trim()).filter(s=>/^[A-Za-z]+\d+$/.test(s)))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
      done({ports});
    });
    child.on("error",e=>done({ports:[],error:e.message}));
  });
}
function stopStream(port){
  const prev=activeStreams.get(port);
  if(!prev)return Promise.resolve();
  activeStreams.delete(port);
  return new Promise(done=>{
    let finished=false;
    const finish=()=>{if(!finished){finished=true;done();}};
    prev.once("exit",finish);
    prev.kill();
    setTimeout(finish,400);
  });
}
const read=()=>existsSync(db)?JSON.parse(readFileSync(db,"utf8")):{format,records:[]};
const mime={".js":"text/javascript",".html":"text/html; charset=utf-8",".css":"text/css",".png":"image/png",".jpg":"image/jpeg",".svg":"image/svg+xml"};
const server=http.createServer(async(req,res)=>{
  try{
    if(req.headers.host!=="127.0.0.1:48631"){res.writeHead(403).end();return;}
    const url=new URL(req.url,origin),path=decodeURIComponent(url.pathname);
    if(path==="/api/imu/ports"){
      if(req.method!=="GET"){res.writeHead(405).end();return;}
      const data=await listPorts();
      res.writeHead(200,{"Content-Type":"application/json","Cache-Control":"no-store"}).end(JSON.stringify(data));return;
    }
    if(path==="/api/imu/stream"){
      if(req.method!=="GET"){res.writeHead(405).end();return;}
      const port=(url.searchParams.get("port")||"").trim().toUpperCase();
      const baud=Number(url.searchParams.get("baud")||"115200");
      if(!/^[A-Za-z]+\d+$/.test(port) || !validBauds.has(baud)){
        res.writeHead(400,{"Content-Type":"application/json"}).end(JSON.stringify({error:"Invalid port or baud rate"}));return;
      }
      await stopStream(port);
      res.writeHead(200,{
        "Content-Type":"text/event-stream; charset=utf-8",
        "Cache-Control":"no-cache, no-store",
        "Connection":"keep-alive",
        "X-Accel-Buffering":"no"
      });
      res.write(": connected\n\n");
      const psScript=[
        "$ErrorActionPreference='Stop'",
        "$sp=$null",
        "try {",
        `  $sp=New-Object System.IO.Ports.SerialPort '${port}', ${baud}, 'None', 8, 'One'`,
        "  $sp.ReadTimeout=500",
        "  $sp.ReadBufferSize=65536",
        "  $sp.Open()",
        "  $buf=New-Object byte[] 2048",
        "  while($true) {",
        "    try {",
        "      $n=$sp.Read($buf,0,$buf.Length)",
        "      if($n -gt 0) {",
        "        [Console]::Out.WriteLine([Convert]::ToBase64String($buf,0,$n))",
        "        [Console]::Out.Flush()",
        "      }",
        "    } catch [System.TimeoutException] {}",
        "  }",
        "} catch {",
        "  [Console]::Error.WriteLine($_.Exception.Message)",
        "  exit 1",
        "} finally {",
        "  if($sp -and $sp.IsOpen) { try { $sp.Close() } catch {} }",
        "}"
      ].join("\n");
      const child=spawn("powershell.exe",["-NoProfile","-Command",psScript],{windowsHide:true});
      activeStreams.set(port,child);
      let stdoutBuf="",stderrBuf="",closed=false;
      const sendError=msg=>{if(!closed && !res.writableEnded)res.write(`event: error\ndata: ${JSON.stringify(String(msg||"Serial stream error"))}\n\n`);};
      child.stdout.on("data",chunk=>{
        if(closed || res.writableEnded)return;
        stdoutBuf+=chunk.toString("utf8");
        const lines=stdoutBuf.split(/\r?\n/);
        stdoutBuf=lines.pop()||"";
        for(const line of lines){
          const b64=line.trim();
          if(b64)res.write(`data: ${b64}\n\n`);
        }
      });
      child.stderr.on("data",chunk=>{stderrBuf+=chunk.toString("utf8");});
      child.on("error",e=>{sendError(e.message);if(!res.writableEnded)res.end();});
      child.on("close",code=>{
        if(activeStreams.get(port)===child)activeStreams.delete(port);
        if(!closed && !res.writableEnded){
          if(code && code!==0)sendError(stderrBuf.trim()||`Serial reader exited (${code})`);
          res.end();
        }
      });
      req.on("close",()=>{
        closed=true;
        if(activeStreams.get(port)===child)activeStreams.delete(port);
        child.kill();
      });
      return;
    }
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
