// MS-Human-700 (Apache-2.0), seated RBM-MuJoCo scene. See export_assessment.py.
// Poses are baked by MuJoCo. The viewer interpolates rigid body frames, never sensor data.
async function createHumanViewer(T,canvas){
 const packed=document.getElementById('skeletonData').textContent.trim();
 const bytes=Uint8Array.from(atob(packed),ch=>ch.charCodeAt(0));
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
 const data=await new Response(stream).arrayBuffer();
 const offset=4+new DataView(data).getUint32(0,true);
 const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,offset-4)));
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,12);
 camera.up.set(0,0,1);
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));
 const V=T.Vector3,Q=T.Quaternion;
 const bone=color=>new T.MeshStandardMaterial({color,roughness:.72,side:T.DoubleSide});
 const base=bone(0xacbfcc),limb=bone(0xfbf4df),accent=bone(0x48dfc6),target=bone(0xffae47);
 const bodies={},meshes=[];
 let at=offset;
 for(const id of meta.ids){
  const obj=bodies[id]=new T.Group();
  scene.add(obj);
 }
 for(const [id,n,h] of meta.parts){
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(data,at,n*3),3));at+=12*n;
  geometry.setIndex(new T.Uint16BufferAttribute(new Uint16Array(data,at,h*3),1));at=(at+6*h+3)&~3;
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,base);bodies[id].add(mesh);meshes.push([id,mesh]);
 }
 const local=new Float32Array(data,at,meta.ids.length*7);
 meta.ids.forEach((id,j)=>{
  bodies[id].position.fromArray(local,7*j);bodies[id].quaternion.fromArray(local,7*j+3);
 });
 scene.add(new T.HemisphereLight(0xf2faff,0xa2c1dc,1.34));
 function light(point,color,intensity){
  const l=new T.DirectionalLight(color,intensity);l.position.set(...point);scene.add(l);
 }
 light([3,-4,5],0xfff7e6,2.05);light([-1,2,1],0xb9eaff,1.8);
 function prop(geometry,material){
  const obj=new T.Mesh(geometry,material);scene.add(obj);return obj;
 }
 const hammer=new T.Group();scene.add(hammer);
 const head=new T.Mesh(new T.CylinderGeometry(.012,.021,.06,24),target);
 const shaft=new T.Mesh(new T.CylinderGeometry(.004,.005,.145,16),bone(0x9abed0));
 shaft.rotation.z=-Math.PI/2;shaft.position.x=.075;hammer.add(head,shaft);
 const pin=prop(new T.SphereGeometry(.014,24,16),new T.MeshBasicMaterial({color:0xffac44}));
 const halo=prop(new T.RingGeometry(.022,.024,48),new T.MeshBasicMaterial({color:0xffcc7e,side:T.DoubleSide,transparent:true}));
 const glass=new T.MeshStandardMaterial({color:0xffae42,transparent:true,opacity:.57,depthWrite:false});
 const objects={26:prop(new T.BoxGeometry(.068,.001,.055),glass),27:prop(new T.CylinderGeometry(.004,.004,.146,16),target),
  28:prop(new T.CylinderGeometry(.027,.027,.113,36),glass),29:prop(new T.SphereGeometry(.034,32,20),glass)};
 const position=new V(),rotation=new Q();
 function pose(i,u){
  const f=Math.min(1,Math.max(0,u))*(meta.frames-1);
  const j=Math.min(meta.frames-2,Math.floor(f)),a=f-j,count=meta.moving.length*7;
  const frames=new Float32Array(data,offset+meta.clips[i]+j*count*4,count*2);
  meta.moving.forEach((id,k)=>{
   const b=bodies[id],p=k*7;
   b.position.fromArray(frames,p).lerp(position.fromArray(frames,p+count),a);
   b.quaternion.fromArray(frames,p+3).slerp(rotation.fromArray(frames,p+3+count),a);
  });
 }
 let last=-1,angle=0,zoom=1,full=false,drag,progress=0;
 function render(i,u){
  if(!canvas.clientWidth||!canvas.clientHeight)return;
  if(i!==last){angle=0;zoom=1;full=false}
  last=i;progress=u;
  const reflex=i<2||i===17,hand=i>=23&&i<=29,wrist=i>=18&&i<=22,turn=i===13||i===16;
  const cycle=i>=30&&u<1?(u*5)%1:u;
  pose(i,cycle);
  const point=id=>bodies[id].position.clone();
  const shoulder=point(40),elbow=point(41),palm=point(44);
  const region=i<2||i===17?1:[2,3,4,5,8,12,14,15].includes(i)?2:[6,9].includes(i)?3:
    [7,10,13,16].includes(i)?4:wrist?5:hand?6:7;
  for(const [id,obj] of meshes){
   const arm=id>=34&&id<=67;
   const active=region===1?id>=40&&id<=42:region===2?id>=34&&id<=40:region===3?id===40||id===41:
    region===4?id===41||id===42:region===5?id>=43&&id<=52:region===6?id>=45&&id<68:id===55;
   obj.material=active?accent:arm?limb:base;
  }
  pin.visible=halo.visible=hammer.visible=reflex;
  if(reflex){
   const back=i===1||(i===17&&u>.66),finger=(i===0&&u>.51)||(i===17&&u>.33&&u<=.66);
   const site=finger?point(57):elbow.clone().lerp(shoulder,.09);
   site.x+=finger?.012:back?-.031:.037;
   site.y-=.013;
   pin.position.copy(site);halo.position.copy(site);
   const wave=(1-Math.cos(u*Math.PI*2*(i===17?3:i===0?2:1)))/2;
   halo.scale.setScalar(1.5-.55*wave);halo.material.opacity=.5+wave*.5;
   hammer.position.copy(site).add(new V((back?-1:1)*(.045+.072*(1-wave)),-.03,.023));
   // Tilt the handle upward and outward so it stays visible in the oblique view.
   hammer.rotation.set(.1,-.82,back?-2.85:-.24);
   document.getElementById('pointName').textContent=finger?'指屈肌 · 观察部位':back?'肱三头肌 · 观察部位':'肱二头肌 · 观察部位';
  }else document.getElementById('pointName').textContent=hand?'手部特写':wrist?'腕部动作':turn?'前臂旋转':i>=30?'指鼻往返 '+Math.min(5,Math.floor(u*5)+1)+' / 5':'上肢动作';
  for(const [id,obj] of Object.entries(objects)){
   obj.visible=Number(id)===i;
   if(obj.visible){
    obj.position.copy(point(57)).add(new V(.023,.025,0));
    obj.rotation.x=Math.PI/2;
    if(i===26)obj.position.set(.328,-.151,.811);
    if(i===27){obj.position.set(.324,-.127,.809);obj.rotation.set(.15,.2,0)}
   }
  }
  const width=canvas.clientWidth,height=canvas.clientHeight,aspect=width/height;
  if(renderer.domElement.width!==Math.floor(width*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(height*renderer.getPixelRatio()))renderer.setSize(width,height,false);
  let center=new V(.078,-.085,.943),view=new V(1,-.75,.22),span=1.06;
  if(!full){
   if(reflex){center=new V(.085,-.14,.97);span=1.03;view.set(i===1?-.55:.60,-1,.28)}
   if(i===11)view.set(-1,-.75,.28);
   if(i===14||i===4){view.set(1,-.23,.16);center.y=-.23}
   if(i===15){span=1.31;center.z=1.20;view.set(.45,-1,.11)}
   if(i===12)view.set(.36,-1,.2);
   if(i>=30)view.set(.4,-1,.12);
   if(turn||wrist){
    center=elbow.clone().lerp(palm,.72);
    span=turn?.59:.52;
    view.set(.48,-1,.58);
   }
   if(hand){center=point(57).lerp(palm,.25);view.set(.58,-1,.47);span=.245}
  }
  span*=zoom/Math.min(1,aspect);
  view.applyAxisAngle(new V(0,0,1),angle);
  camera.position.copy(center).add(view.normalize().multiplyScalar(3));
  Object.assign(camera,{left:-span*aspect/2,right:span*aspect/2,top:span/2,bottom:-span/2});
  camera.lookAt(center);camera.updateProjectionMatrix();halo.quaternion.copy(camera.quaternion);
  renderer.render(scene,camera);
 }
 const redraw=()=>{if(last>=0)render(last,progress)};
 canvas.onpointerdown=e=>{drag=e.clientX;canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(drag!=null){angle+=(e.clientX-drag)*.012;drag=e.clientX;redraw()}};
 canvas.onlostpointercapture=()=>{drag=null};
 canvas.onwheel=e=>{e.preventDefault();zoom=Math.max(.55,Math.min(2.5,zoom*Math.exp(.001*e.deltaY)));redraw()};
 new ResizeObserver(redraw).observe(canvas);
 return {render,view(wide){full=wide;angle=0;zoom=1;redraw()}};
}
