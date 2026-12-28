const {chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage()
 await p.addInitScript(()=>window.WebSocket=class{close(){}})
 await p.goto('http://127.0.0.1:8010/Simulator.html')
 for(const [width,height] of [[1366,768],[1920,1080],[950,780],[430,880]]){
 await p.setViewportSize({width,height})
 await p.waitForTimeout(250)
 console.log(width,await p.evaluate(()=>{
 const rect=e=>{let {x,y,width,height}=e.getBoundingClientRect();return [x,y,width,height]}
 const box=new T.Box3(),v=new V()
 for(const part of Object.values(parts)){
 if(!part)continue
 const attr=part.geometry.attributes.position
 for(let j=0;j<attr.count;j+=5)box.expandByPoint(v.fromBufferAttribute(attr,j).applyMatrix4(part.matrixWorld).project(cam))
 }
 return {stage:rect(stage),canvas:rect(cv),windowH:document.body.scrollHeight,center:box.getCenter(v).toArray().slice(0,2).map(n=>+n.toFixed(3)),size:box.getSize(v).toArray().slice(0,2).map(n=>+n.toFixed(2))}
 }))
 if(width===1366)await p.screenshot({path:'view-1366.jpg'})
 }
 }finally{await b.close()}
})()
