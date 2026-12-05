"use strict";
window.createContactInspector=function(report){
  let worker=null,url=null,serial=0,last=0,timer,known=new Set();
  async function runKernel(){
    const api=await Module({locateFile:()=>"manifold.wasm",wasmBinary:Uint8Array.from(atob(binary),c=>c.charCodeAt(0))});
    api.setup();const cache=new Map();
    self.onmessage=({data})=>{
      const solids=[],pairs=[],invalid=[];
      try{
        for(const mesh of data.meshes){
          if(mesh.vertices && !cache.has(mesh.key)){
            const shape=new api.Mesh({numProp:3,vertProperties:mesh.vertices,triVerts:mesh.indices});
            shape.merge();let solid;
            try{solid=new api.Manifold(shape);if(solid.status()!=="NoError")throw Error();cache.set(mesh.key,solid);}
            catch{solid?.delete();cache.set(mesh.key,null);}
          }
          const source=cache.get(mesh.key);
          if(!source){invalid.push(mesh.name);continue;}
          const solid=source.transform(mesh.matrix);
          solids.push({...mesh,solid,box:solid.boundingBox()});
        }
        for(let i=0;i<solids.length;i++)for(let j=0;j<i;j++){
          const a=solids[i],b=solids[j];
          if(a.id===b.id || a.human && b.human)continue;
          if([0,1,2].some(k=>Math.min(a.box.max[k],b.box.max[k])-Math.max(a.box.min[k],b.box.min[k])<.002))continue;
          const cut=a.solid.intersect(b.solid);
          try{const volume=cut.volume();if(volume>.5)pairs.push({a:a.name,b:b.name,volume:Math.round(volume*10)/10,human:a.human||b.human});}finally{cut.delete();}
        }
        pairs.sort((a,b)=>b.volume-a.volume);postMessage({serial:data.serial,pairs,invalid});
      }catch(e){postMessage({serial:data.serial,error:String(e)});}
      finally{for(const s of solids)s.solid.delete();}
    };
    postMessage({ready:true});
  }
  let queue=null,busy=false,ready=false;
  function send(){if(!ready||busy||!queue)return;const job=queue;queue=null;busy=true;worker.postMessage(job);for(const m of job.meshes)known.add(m.key);}
  function start(){
    const k=window.AuraSolidKernel;
    url=URL.createObjectURL(new Blob([k.js.replace(/export default Module;\s*$/,'').replaceAll('import.meta.url','self.location.href'),"\nconst binary="+JSON.stringify(k.wasm)+";("+runKernel.toString()+")().catch(e=>postMessage({error:String(e)}));"],{type:"text/javascript"}));
    worker=new Worker(url);
    worker.onmessage=({data})=>{if(data.ready)ready=true;else{busy=false;if(data.serial===last||!data.serial)report(data);}send();};
    worker.onerror=e=>{report({error:e.message||"无法启动干涉检查"});};
  }
  return {
    cancel(){clearTimeout(timer);last=++serial;queue=null;},
    update(getMeshes,now=false){
      clearTimeout(timer);const id=++serial;last=id;
      // Build a payload only when the pose settles. Send geometry with each job until the worker has it.
      timer=setTimeout(()=>{
        if(!worker)start();
        const meshes=getMeshes().map(m=>{
          const geo=m.node.geometry,pos=geo.attributes.position,matrix=m.node.matrixWorld.toArray();
          for(const i of [12,13,14])matrix[i]*=1000;
          const key=geo.uuid,row={id:m.id,name:m.name,human:!!m.human,key,matrix};
          if(!known.has(key)){
            row.vertices=Float32Array.from(pos.array,v=>v*1000);
            row.indices=geo.index?Uint32Array.from(geo.index.array):Uint32Array.from({length:pos.count},(_,i)=>i);
          }
          return row;
        });
        // A superseded queued job must never leave geometry missing in the worker.
        queue={serial:id,meshes};
        send();
      },now?0:180);
    }
  };
};
