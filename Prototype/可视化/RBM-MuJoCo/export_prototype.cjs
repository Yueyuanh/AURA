// Export the actual, assembled prototype in its zero joint pose.
const fs=require("node:fs"), path=require("node:path");
const {chromium}=require("playwright");
(async()=>{
const src=path.resolve(__dirname,"../../设备原型/prototype");
const out=path.join(__dirname,"prototype_meshes");
fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||"C:/Program Files/Google/Chrome/Application/chrome.exe",args:["--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
try{
const p=await b.newPage();
await p.setContent(fs.readFileSync(path.join(src,"index.html"),"utf8").replace(/<script defer src[^>]*><\/script>/g,""));
await p.addStyleTag({path:path.join(src,"prototype.css")});
await p.addScriptTag({path:path.join(src,"vendor/three.min.js")});
const source=fs.readFileSync(path.join(src,"prototype.js"),"utf8");
const hook='  selectMode("elbow");';
if(!source.includes(hook))throw Error("Prototype entry point changed");
await p.addScriptTag({content:source.replace(hook,hook+
' screenSwitch.click(); values.fill(0); updatePose(); window.exportModel={scene,floor,grip,elbowPad,screenSurface,screenCanvas,frames:{rbm_yaw:yaw,rbm_pitch:pitch,rbm_slide:carriage,rbm_roll:rollHub,rbm_wrist_pitch:wristPitch,rbm_wrist_yaw:wristYaw}};')});
const result=await p.evaluate(()=>{
const {scene,floor,grip,elbowPad,screenSurface,screenCanvas,frames}=window.exportModel;
const T=window.THREE, conv=v=>[v.x,-v.z,v.y], items=[],bodies={};
const roots=new Map([[scene,"base"],...Object.entries(frames).map(([k,v])=>[v,k])]);
function root(o){while(!roots.has(o))o=o.parent;return o;}
for(const [name,node] of Object.entries(frames)){
const parent=root(node.parent);
bodies[name]={parent:roots.get(parent),pos:conv(parent.worldToLocal(node.getWorldPosition(new T.Vector3())))};
}
scene.traverseVisible(o=>{
if(!o.isMesh||o===floor)return;
const parent=root(o), mat=parent.matrixWorld.clone().invert().multiply(o.matrixWorld);
const normals=new T.Matrix3().getNormalMatrix(mat),g=o.geometry, verts=[],ns=[],uv=[],faces=[];
const count=g.attributes.position.count;
for(let i=0;i<count;i++){
const v=new T.Vector3().fromBufferAttribute(g.attributes.position,i).applyMatrix4(mat);
verts.push(conv(v));ns.push(conv(new T.Vector3().fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(normals)));
uv.push([g.attributes.uv.getX(i),g.attributes.uv.getY(i)]);
}
for(let i=0;i<(g.index?.count??count);i+=3)faces.push([0,1,2].map(j=>g.index?g.index.getX(i+j):i+j));
if(o===screenSurface){ // Give the display a 0.1 mm backing for MuJoCo's convex hull compiler.
for(let i=0;i<count;i++){verts.push(verts[i].map((x,j)=>x-.0001*ns[i][j]));ns.push(ns[i].map(x=>-x));uv.push(uv[i]);}
faces.push(...faces.map(f=>f.map(i=>i+count).reverse()));
}
const color=o.material.color.clone().convertLinearToSRGB();
items.push({parent:roots.get(parent),name:"part_"+items.length,verts,ns,uv,faces,color:color.toArray(),screen:o===screenSurface});
});
const site=(node,offset)=>{const parent=root(node);return {parent:roots.get(parent),pos:conv(parent.worldToLocal(node.localToWorld(new T.Vector3(...offset))))};};
return {items,bodies,sites:{rbm_grip:site(grip,[0,.008,0]),rbm_elbow_support:site(elbowPad,[-.01,.01,0])},texture:screenCanvas.toDataURL()};
});
for(const item of result.items){
 const lines=[];
 for(const [attr,vs] of [["v",item.verts],["vt",item.uv],["vn",item.ns]])for(const v of vs)lines.push(attr+" "+v.map(x=>x.toFixed(8)).join(" "));
 for(const face of item.faces)lines.push("f "+face.map(i=>[i+1,i+1,i+1].join("/")).join(" "));
 fs.writeFileSync(path.join(out,item.name+".obj"),lines.join("\n")+"\n");
 for(const key of ["verts","uv","ns","faces"])delete item[key];
}
fs.writeFileSync(path.join(out,"display.png"),Buffer.from(result.texture.split(",")[1],"base64"));delete result.texture;
fs.writeFileSync(path.join(out,"assembly.json"),JSON.stringify(result,null,2));
console.log(result.items.length+" source mesh instances exported");}finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
